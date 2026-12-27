// 바인딩 표(06의 14.2절, 01의 7.1절). 키는 물리 위치(KeyboardEvent.code)이고 마우스는 Mouse0, Mouse2다.
import type { Command, MoveDir } from '../shared/types.ts'

export type ActionId =
  | 'moveUp'
  | 'moveLeft'
  | 'moveDown'
  | 'moveRight'
  | 'light'
  | 'heavy'
  | 'roll'
  | 'use'
  | 'skill0'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'flask'
  | 'bag'
  | 'quick0'
  | 'quick1'
  | 'quick2'
  | 'quick3'
  | 'tabGear'
  | 'tabAttributes'
  | 'tabSkills'
  | 'tabEngravings'
  | 'tabRecords'
  | 'tabFeats'
  | 'quests'
  | 'map'
  | 'miniMap'
  | 'lootFilter'
  | 'autoSalvage'
  | 'previousTab'
  | 'nextTab'
  | 'pause'

export type Bindings = Readonly<Record<ActionId, string>>

export const DEFAULT_BINDINGS: Bindings = {
  moveUp: 'KeyW',
  moveLeft: 'KeyA',
  moveDown: 'KeyS',
  moveRight: 'KeyD',
  light: 'Mouse0',
  heavy: 'Mouse2',
  roll: 'Space',
  use: 'KeyF',
  skill0: 'KeyQ',
  skill1: 'KeyE',
  skill2: 'KeyR',
  skill3: 'KeyT',
  flask: 'KeyC',
  bag: 'Tab',
  quick0: 'Digit1',
  quick1: 'Digit2',
  quick2: 'Digit3',
  quick3: 'Digit4',
  tabGear: 'KeyI',
  tabAttributes: 'KeyU',
  tabSkills: 'KeyK',
  tabEngravings: 'KeyJ',
  tabRecords: 'KeyL',
  tabFeats: 'KeyO',
  quests: 'KeyG',
  map: 'KeyM',
  miniMap: 'KeyN',
  lootFilter: 'KeyV',
  autoSalvage: 'KeyB',
  previousTab: 'KeyQ',
  nextTab: 'KeyE',
  pause: 'KeyP',
}

/** 일시 정지에 늘 배정된 키. 바꿀 수 없다 */
export const FIXED_PAUSE = 'Escape'

/** 정비 화면의 탭을 바로 여는 키. `bag`은 마지막에 본 탭이라 null이다 */
export const OPENS = {
  bag: null,
  tabGear: 'gear',
  tabAttributes: 'attributes',
  tabSkills: 'skills',
  tabEngravings: 'engravings',
  map: 'map',
  tabRecords: 'records',
  tabFeats: 'feats',
} as const satisfies Partial<Record<ActionId, string | null>>
export type OpenedTab = (typeof OPENS)[keyof typeof OPENS]

/** 정비 화면과 설정 안에서만 듣는 동작. 싸우는 동안의 키와 같아도 된다(spec/growth.md의 7.2절) */
const SCREEN_ONLY: readonly ActionId[] = ['previousTab', 'nextTab']
export const isScreenOnly = (action: string): boolean =>
  (SCREEN_ONLY as readonly string[]).includes(action)
/** 정비 화면을 연 동안에도 듣는 것. 위의 것과 같은 키를 쓸 수 없다 */
const inScreens = (action: ActionId) =>
  isScreenOnly(action) || action === 'pause' || Object.hasOwn(OPENS, action)
/** 두 동작이 같은 키를 쓰면 안 되는가 */
export const clashes = (a: ActionId, b: ActionId): boolean =>
  a !== b && (isScreenOnly(a) ? inScreens(b) : !isScreenOnly(b) || inScreens(a))

/** 누른 순간과 뗀 순간에 보내는 명령. 이동과 화면을 여는 키, 권할 때만 듣는 `autoSalvage`는 여기에 없다 */
export const PRESS: Partial<Record<ActionId, Command>> = {
  light: { type: 'light', down: true },
  heavy: { type: 'heavy', phase: 'press' },
  roll: { type: 'roll' },
  use: { type: 'use' },
  skill0: { type: 'skill', slot: 0 },
  skill1: { type: 'skill', slot: 1 },
  skill2: { type: 'skill', slot: 2 },
  skill3: { type: 'skill', slot: 3 },
  quick0: { type: 'useQuick', slot: 0 },
  quick1: { type: 'useQuick', slot: 1 },
  quick2: { type: 'useQuick', slot: 2 },
  quick3: { type: 'useQuick', slot: 3 },
  flask: { type: 'flask' },
  lootFilter: { type: 'setLootFilter', show: 'next' },
}
export const RELEASE: Partial<Record<ActionId, Command>> = {
  light: { type: 'light', down: false },
  heavy: { type: 'heavy', phase: 'release' },
}

/** [세로 + 1][가로 + 1]. 위가 −1이다 */
const DIRS: readonly (readonly MoveDir[])[] = [
  [8, 1, 2],
  [7, 0, 3],
  [6, 5, 4],
]

/** 누른 방향키의 합. 반대 방향을 함께 누르면 그 축은 0이다 */
export function moveDirOf(held: ReadonlySet<ActionId>): MoveDir {
  const across = Number(held.has('moveRight')) - Number(held.has('moveLeft'))
  const down = Number(held.has('moveDown')) - Number(held.has('moveUp'))
  return DIRS[down + 1][across + 1]
}
