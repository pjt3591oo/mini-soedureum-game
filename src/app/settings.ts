// 설정 전체의 형식(06의 12.6절). 항목과 기본값의 정본은 01의 17.5절이다.
// M1의 화면은 같은 키에 sound만 적었다. 그 기록을 그대로 읽는다.
import {
  type ActionId,
  clashes,
  DEFAULT_BINDINGS,
  FIXED_PAUSE,
  isScreenOnly,
} from '../input/bindings.ts'
import { CAMERA_DISTANCE, CAMERA_DISTANCES, type CameraDistance } from '../shared/camera.ts'
import { isQuotaError, type Store, type WriteResult } from './storage.ts'

export const SETTINGS_KEY = 'soedureum.settings'
/** 2부터 카메라의 기본 거리가 28 m가 아니라 20 m다. 1의 28은 고른 값인지 알 수 없어 새 기본으로 옮긴다 */
const SETTINGS_VERSION = 2
const OLD_DISTANCE = 28

export interface Settings {
  version: typeof SETTINGS_VERSION
  display: {
    gamma: number
    readable: boolean
    quality: 'low' | 'medium' | 'high'
    /** 제목 화면의 제안에만 쓴다 */
    fullscreen: boolean
    cameraDistance: CameraDistance
    /** 색각 보정 */
    colorAid: 'off' | 'redGreen' | 'blueYellow'
  }
  motion: { shake: number; cursorLead: boolean; hitFlash: number; slowmoLook: boolean }
  controls: { bindings: Record<ActionId, string>; chargeToggle: boolean; assist: boolean }
  view: {
    uiScale: number
    cursorSize: 1 | 2 | 3
    cursorContrast: boolean
    hudDetail: boolean
    miniMap: 'off' | 'small' | 'large'
    /** 화면 가장자리의 길잡이 빛 */
    guideLights: boolean
  }
  /** 처음 한 번만 보이는 화면을 보았는가. 기본값으로 되돌려도 남는다 */
  seen: { light: boolean; brightness: boolean }
  sound: {
    master: number
    sfx: number
    ambience: number
    music: number
    ui: number
    muted: boolean
  }
}

type Raw = Readonly<Record<string, unknown>>
const EMPTY: Raw = {}
const asObject = (value: unknown): Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Raw) : EMPTY

/** 없거나 깨졌거나 범위를 벗어난 항목은 하나씩 기본값이 된다. 던지지 않는다 */
export function parseSettings(text: string | null): Settings {
  const root = parseObject(text)
  const read = (group: string, key: string): unknown => {
    const from = asObject(Object.hasOwn(root, group) ? root[group] : undefined)
    return Object.hasOwn(from, key) ? from[key] : undefined
  }
  const flag = (group: string, key: string, base: boolean) => {
    const value = read(group, key)
    return typeof value === 'boolean' ? value : base
  }
  const level = (group: string, key: string, base: number, low = 0, high = 1) => {
    const value = read(group, key)
    return typeof value === 'number' && value >= low && value <= high ? value : base
  }
  const choice = <T>(group: string, key: string, base: T, all: readonly T[]) =>
    all.find((each) => each === read(group, key)) ?? base

  const distance = choice('display', 'cameraDistance', CAMERA_DISTANCE, CAMERA_DISTANCES)
  const isOld = !(typeof root.version === 'number' && root.version >= 2)

  return {
    version: SETTINGS_VERSION,
    display: {
      gamma: level('display', 'gamma', 1, 0.8, 1.4),
      readable: flag('display', 'readable', false),
      quality: choice('display', 'quality', 'medium', ['low', 'medium', 'high']),
      fullscreen: flag('display', 'fullscreen', false),
      cameraDistance: isOld && distance === OLD_DISTANCE ? CAMERA_DISTANCE : distance,
      colorAid: choice('display', 'colorAid', 'off', ['off', 'redGreen', 'blueYellow']),
    },
    motion: {
      shake: level('motion', 'shake', 1),
      cursorLead: flag('motion', 'cursorLead', true),
      hitFlash: level('motion', 'hitFlash', 1),
      slowmoLook: flag('motion', 'slowmoLook', true),
    },
    controls: {
      bindings: readBindings(asObject(read('controls', 'bindings'))),
      chargeToggle: flag('controls', 'chargeToggle', false),
      assist: flag('controls', 'assist', false),
    },
    view: {
      uiScale: level('view', 'uiScale', 1, 0.8, 1.5),
      cursorSize: choice('view', 'cursorSize', 1, [1, 2, 3]),
      cursorContrast: flag('view', 'cursorContrast', false),
      hudDetail: flag('view', 'hudDetail', false),
      miniMap: choice('view', 'miniMap', 'small', ['off', 'small', 'large']),
      guideLights: flag('view', 'guideLights', true),
    },
    seen: {
      light: flag('seen', 'light', false),
      brightness: flag('seen', 'brightness', false),
    },
    sound: {
      master: level('sound', 'master', 0.7),
      // 버스가 생기기 전과 같은 크기로 들리도록 1이다
      sfx: level('sound', 'sfx', 1),
      ambience: level('sound', 'ambience', 1),
      music: level('sound', 'music', 1),
      ui: level('sound', 'ui', 1),
      muted: flag('sound', 'muted', false),
    },
  }
}

function parseObject(text: string | null): Raw {
  try {
    return asObject(JSON.parse(text ?? '{}'))
  } catch {
    return EMPTY
  }
}

/** 물리 키나 마우스 버튼. Ctrl·Alt·Meta와 일시 정지에 고정된 키는 배정할 수 없다(01의 17.5절) */
export const canBind = (code: unknown): code is string =>
  typeof code === 'string' &&
  /^(Mouse[0-4]|(?!Mouse)[A-Z][A-Za-z0-9]{0,31})$/.test(code) &&
  !/^(Control|Alt|Meta|Unidentified)/.test(code) &&
  code !== FIXED_PAUSE

/** 화면 안에서 고르고 정하는 데 이미 쓰는 키. 탭을 넘기는 동작에는 줄 수 없다 */
const SCREEN_KEYS =
  /^(Mouse\d|Arrow\w+|Key[WASDHGXBC]|Digit[1-4]|(Numpad)?Enter|Space|Equal|Minus|Numpad(Add|Subtract)|Page(Up|Down))$/
const canGive = (action: ActionId, code: unknown): code is string =>
  canBind(code) && !(isScreenOnly(action) && SCREEN_KEYS.test(code))

/** 저장된 배정을 기본 배정에 얹는다. 겹치는 키가 있으면 하나씩 맞바꾸며 넣어 겹침을 없앤다 */
function readBindings(saved: Raw): Record<ActionId, string> {
  const base: Record<ActionId, string> = { ...DEFAULT_BINDINGS }
  const actions = Object.keys(base) as ActionId[]
  const wanted = actions.flatMap((action): [ActionId, string][] => {
    const code = Object.hasOwn(saved, action) ? saved[action] : undefined
    return canGive(action, code) ? [[action, code]] : []
  })
  const all = { ...base, ...Object.fromEntries(wanted) }
  if (!actions.some((a) => actions.some((b) => clashes(a, b) && all[a] === all[b]))) return all
  return wanted.reduce((now, [action, code]) => rebind(now, action, code)?.bindings ?? now, base)
}

/** 한 동작에 키를 준다. 이미 쓰는 키면 두 동작을 맞바꾼다. `swapped`는 키를 내준 동작이다 */
export function rebind(
  bindings: Readonly<Record<ActionId, string>>,
  action: ActionId,
  code: string,
): { bindings: Record<ActionId, string>; swapped: ActionId | null } | null {
  if (!canGive(action, code)) return null
  const old = bindings[action]
  if (old === code) return { bindings: { ...bindings }, swapped: null }
  const actions = Object.keys(bindings) as ActionId[]
  // 싸울 때의 키와 화면 안의 키는 겹쳐도 되므로 한 키를 둘이 쓸 수 있다. 바뀐 것과 새로 겹치는 것도 따라 바꾼다
  const next = { ...bindings, [action]: code }
  const moved: ActionId[] = [action]
  for (const from of moved) {
    for (const each of actions) {
      if (moved.includes(each) || next[each] !== next[from] || !clashes(each, from)) continue
      next[each] = next[each] === code ? old : code
      moved.push(each)
    }
  }
  // 화면 안의 동작이 쓸 수 없는 키를 받게 되는 맞바꾸기는 하지 않는다
  if (moved.some((each) => !canGive(each, next[each]))) return null
  return { bindings: next, swapped: moved[1] ?? null }
}

export function loadSettings(store: Store): Settings {
  try {
    return parseSettings(store.getItem(SETTINGS_KEY))
  } catch {
    return parseSettings(null)
  }
}

/** 새 판이 쓴 설정은 읽을 수 있는 만큼 읽지만 덮어쓰지 않는다 */
export function saveSettings(store: Store, settings: Settings): WriteResult {
  try {
    const { version } = parseObject(store.getItem(SETTINGS_KEY))
    if (typeof version === 'number' && version > SETTINGS_VERSION) return { status: 'newer' }
    const text = JSON.stringify(settings)
    store.setItem(SETTINGS_KEY, text)
    return store.getItem(SETTINGS_KEY) === text
      ? { status: 'saved', repairs: [] }
      : { status: 'failed', reason: 'denied' }
  } catch (error) {
    return { status: 'failed', reason: isQuotaError(error) ? 'quota' : 'denied' }
  }
}
