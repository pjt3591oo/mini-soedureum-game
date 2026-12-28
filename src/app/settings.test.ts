import { expect, test } from 'vitest'
import { type ActionId, clashes, DEFAULT_BINDINGS } from '../input/bindings.ts'
import { createRng, nextInt } from '../shared/rng.ts'
import { loadSettings, parseSettings, rebind, SETTINGS_KEY, saveSettings } from './settings.ts'
import { createMemoryStore } from './storage.ts'

const DEFAULTS = parseSettings(null)
const storeOf = (text: string) => createMemoryStore({ [SETTINGS_KEY]: text })

test('기본값은 01의 17.5절과 같다', () => {
  expect(DEFAULTS).toMatchObject({
    display: { gamma: 1, quality: 'medium', cameraDistance: 20, readable: false },
    motion: { shake: 1, cursorLead: true, hitFlash: 1, slowmoLook: true },
    controls: { bindings: DEFAULT_BINDINGS, chargeToggle: false, assist: false },
    view: { uiScale: 1, cursorContrast: false, hudDetail: false, guideLights: true },
    sound: { master: 0.7, muted: false },
  })
})

test('바꾼 설정이 모두 왕복한다', () => {
  const changed: typeof DEFAULTS = {
    version: 2,
    display: {
      gamma: 1.3,
      readable: true,
      quality: 'low',
      fullscreen: true,
      cameraDistance: 32,
      colorAid: 'redGreen',
    },
    motion: { shake: 0, cursorLead: false, hitFlash: 0.25, slowmoLook: false },
    controls: {
      bindings: { ...DEFAULT_BINDINGS, roll: 'ShiftLeft', use: 'KeyC', flask: 'KeyF' },
      chargeToggle: true,
      assist: true,
    },
    view: {
      ...{ uiScale: 1.5, cursorSize: 3, cursorContrast: true, hudDetail: true },
      ...{ miniMap: 'large', guideLights: false },
    },
    seen: { light: true, brightness: true },
    sound: { master: 0.1, sfx: 0.2, ambience: 0.3, music: 0.4, ui: 0.5, muted: true },
  }
  const store = createMemoryStore()
  expect(saveSettings(store, changed)).toEqual({ status: 'saved', repairs: [] })
  expect(loadSettings(store)).toStrictEqual(changed)
})

test('옛 기본 거리 28 m는 새 기본으로 옮기고, 그 뒤에 고른 28 m와 옛 판에서 고른 다른 거리는 지킨다', () => {
  const read = (version: number | undefined, cameraDistance: number) =>
    parseSettings(JSON.stringify({ version, display: { cameraDistance } })).display.cameraDistance
  expect(read(1, 28)).toBe(20)
  expect(read(undefined, 28)).toBe(20)
  expect(read(1, 24)).toBe(24)
  expect(read(1, 32)).toBe(32)
  const store = storeOf(JSON.stringify({ version: 1, display: { cameraDistance: 28 } }))
  const settings = loadSettings(store)
  settings.display.cameraDistance = 28
  saveSettings(store, settings)
  expect(loadSettings(store).display.cameraDistance).toBe(28)
})

test('sound만 적힌 옛 기록을 그대로 읽고, 없거나 틀린 칸은 기본값이다', () => {
  const read = (sound: unknown) => loadSettings(storeOf(JSON.stringify({ version: 1, sound })))
  expect(read({ master: 0.3, muted: true })).toEqual({
    ...DEFAULTS,
    sound: { ...DEFAULTS.sound, master: 0.3, muted: true },
  })
  for (const sound of [undefined, null, 3, { master: 9, muted: 'x' }]) {
    expect(read(sound).sound).toMatchObject({ sfx: 1, ambience: 1, music: 1, ui: 1, muted: false })
  }
})

test('깨진 설정에서도 던지지 않고, 읽은 것을 다시 읽으면 같다', () => {
  const values = [null, true, -1, 0, 0.4, 1, 9, '1', '', [], {}, { master: 0.2, muted: true }]
  for (let seed = 0; seed < 2000; seed++) {
    const rng = createRng(seed)
    const pick = () => values[nextInt(rng, values.length)]
    const text = JSON.stringify({
      version: pick(),
      display: pick(),
      motion: { shake: pick(), hitFlash: pick() },
      controls: { bindings: { light: pick(), toString: pick() }, assist: pick() },
      view: { cursorSize: pick(), uiScale: pick() },
      sound: nextInt(rng, 3) === 0 ? pick() : { master: pick(), muted: pick(), sfx: pick() },
    })
    const broken = nextInt(rng, 4) === 0 ? text.slice(0, nextInt(rng, text.length)) : text
    const store = storeOf(broken)
    const settings = loadSettings(store)
    expect(parseSettings(JSON.stringify(settings))).toEqual(settings)
  }
})

test('배정할 수 없는 키는 버리고, 같은 키는 두 동작에 남지 않는다', () => {
  const read = (bindings: object) =>
    parseSettings(JSON.stringify({ controls: { bindings } })).controls.bindings
  expect(read({ roll: 'ControlLeft', use: 'Escape', light: 'Mouse9', flask: 3 })).toEqual(
    DEFAULT_BINDINGS,
  )
  // 나머지 배정이 없는 기록에서 F를 못물병에 주면 담금은 못물병의 C를 받는다
  expect(read({ flask: 'KeyF' })).toEqual({ ...DEFAULT_BINDINGS, flask: 'KeyF', use: 'KeyC' })
  const same = Object.fromEntries(Object.keys(DEFAULT_BINDINGS).map((action) => [action, 'KeyX']))
  // 화면 안의 동작과 밖의 동작은 한 키를 함께 써도 된다
  const all = Object.entries(read(same)) as [ActionId, string][]
  const doubled = all.filter(([a, key]) => all.some(([b, other]) => clashes(a, b) && key === other))
  expect(doubled).toEqual([])
})

test('키를 바꾸면 쓰던 동작과 맞바꾸고, 줄 수 없는 키는 거절한다', () => {
  const first = rebind(DEFAULT_BINDINGS, 'roll', 'KeyF')
  expect(first?.swapped).toBe('use')
  expect(first?.bindings).toMatchObject({ roll: 'KeyF', use: 'Space' })
  expect(rebind(DEFAULT_BINDINGS, 'roll', 'Space')).toEqual({
    bindings: DEFAULT_BINDINGS,
    swapped: null,
  })
  expect(rebind(DEFAULT_BINDINGS, 'roll', 'KeyX')?.swapped).toBeNull()
  for (const code of ['Escape', 'ControlLeft', 'AltRight', 'MetaLeft', '']) {
    expect(rebind(DEFAULT_BINDINGS, 'roll', code)).toBeNull()
  }
})

test('탭을 넘기는 키는 싸움의 키와 같아도 되고, 화면 안에서 쓰는 키는 받지 않는다', () => {
  const { bindings, swapped } = rebind(DEFAULT_BINDINGS, 'nextTab', 'KeyR') ?? {}
  expect(bindings).toEqual({ ...DEFAULT_BINDINGS, nextTab: 'KeyR' })
  expect(swapped).toBeNull()
  expect(parseSettings(JSON.stringify({ controls: { bindings } })).controls.bindings).toEqual(
    bindings,
  )
  // 정비 화면에서도 듣는 키와는 맞바꾼다. 지도가 받은 E는 둘째 스킬과 겹쳐 그것까지 돌려 바꾼다
  const map = rebind(DEFAULT_BINDINGS, 'nextTab', 'KeyM')
  expect(map?.bindings).toMatchObject({ nextTab: 'KeyM', map: 'KeyE' })
  const all = Object.entries(map?.bindings ?? {}) as [ActionId, string][]
  for (const [a, code] of all) {
    expect(all.filter(([b, other]) => other === code && clashes(a, b))).toEqual([])
  }
  for (const code of ['KeyW', 'ArrowLeft', 'Enter', 'Digit1', 'Mouse0', 'KeyX']) {
    expect(rebind(DEFAULT_BINDINGS, 'nextTab', code)).toBeNull()
  }
  // 옛 설정에는 이 둘이 없다
  expect(
    parseSettings(JSON.stringify({ controls: { bindings: { use: 'KeyG' } } })).controls.bindings,
  ).toMatchObject({ use: 'KeyG', previousTab: 'KeyQ', nextTab: 'KeyE' })
})

test('새 판의 설정은 덮어쓰지 않고, 막힌 저장소는 알린다', () => {
  const text = '{"version":3,"sound":{"master":0.2}}'
  const store = storeOf(text)
  expect(loadSettings(store).sound.master).toBe(0.2)
  expect(saveSettings(store, DEFAULTS)).toEqual({ status: 'newer' })
  expect(store.getItem(SETTINGS_KEY)).toBe(text)

  expect(saveSettings(createMemoryStore({}, 10), DEFAULTS)).toEqual({
    status: 'failed',
    reason: 'quota',
  })
  const refuse = () => {
    throw new Error('막혔다')
  }
  expect(loadSettings({ getItem: refuse, setItem: refuse })).toEqual(DEFAULTS)
})
