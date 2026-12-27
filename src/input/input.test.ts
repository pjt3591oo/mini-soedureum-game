import { beforeEach, expect, test } from 'vitest'
import type { Command } from '../shared/types.ts'
import { DEFAULT_BINDINGS } from './bindings.ts'
import { createInput, type Input } from './input.ts'

/** 테스트는 Node에서 돌아 DOM 이벤트가 없다. 쓰는 속성만 붙인 Event로 대신한다 */
let listeners: EventTarget
let canvas: EventTarget & { focus(): void }
let input: Input
let paused = 0
let imeBlocked = 0
let charging = true

/** 기본 동작이 막혔는지 돌려준다 */
function send(type: string, fields: object, target?: EventTarget): boolean {
  const event = Object.assign(new Event(type, { cancelable: true }), fields)
  if (target) Object.defineProperty(event, 'target', { value: target })
  listeners.dispatchEvent(event)
  return event.defaultPrevented
}
const NO_MODIFIERS = { ctrlKey: false, altKey: false, metaKey: false }
const key = (type: 'keydown' | 'keyup', code: string, extra: object = {}) =>
  send(type, { code, key: code, repeat: false, ...NO_MODIFIERS, ...extra })
const pointer = (type: string, buttons: number, extra: object = {}, target?: EventTarget) =>
  send(type, { clientX: 10, clientY: 20, buttons, ...NO_MODIFIERS, ...extra }, target ?? canvas)

/** 조준을 뺀 다음 틱의 명령 */
const take = (): Command[] => input.takeForTick().filter(({ type }) => type !== 'aim')

beforeEach(() => {
  listeners = new EventTarget()
  canvas = Object.assign(new EventTarget(), { focus() {} })
  paused = 0
  imeBlocked = 0
  charging = true
  input = createInput({
    window: listeners as unknown as Window,
    canvas: canvas as unknown as HTMLElement,
    pickGround: (x, z) => ({ x, z: z + 0.01 }),
    onPause: () => {
      paused += 1
    },
    onImeBlocked: () => {
      imeBlocked += 1
    },
    isCharging: () => charging,
  })
  input.setActive(true)
  input.takeForTick()
})

test('이동은 화면 기준 8방향이고, 바뀔 때만 보낸다', () => {
  key('keydown', 'KeyW')
  expect(take()).toEqual([{ type: 'move', dir: 1 }])
  expect(take()).toEqual([])
  key('keydown', 'KeyD')
  expect(take()).toEqual([{ type: 'move', dir: 2 }])
  key('keydown', 'KeyS')
  expect(take()).toEqual([{ type: 'move', dir: 3 }])
  for (const code of ['KeyW', 'KeyS', 'KeyD']) key('keyup', code)
  expect(take()).toEqual([{ type: 'move', dir: 0 }])
})

test('글자가 아니라 물리 위치로 읽는다', () => {
  key('keydown', 'KeyW', { key: 'ㅈ' })
  key('keydown', 'KeyF', { key: 'Process' })
  expect(take()).toEqual([{ type: 'move', dir: 1 }, { type: 'use' }])
  expect(imeBlocked).toBe(0)
  key('keydown', '', { key: 'Process' })
  expect(imeBlocked).toBe(1)
})

test('순간 입력은 누른 순서대로 한 번만 나가고, 누르고 있는 키의 반복은 무시한다', () => {
  key('keydown', 'Space')
  key('keydown', 'Space', { repeat: true })
  key('keydown', 'KeyE')
  key('keydown', 'KeyC')
  expect(take()).toEqual([{ type: 'roll' }, { type: 'skill', slot: 1 }, { type: 'flask' }])
  expect(take()).toEqual([])
})

test('Ctrl·Alt·Cmd와 함께 누른 키는 브라우저에 맡긴다', () => {
  expect(key('keydown', 'KeyR', { metaKey: true })).toBe(false)
  expect(key('keydown', 'KeyF', { ctrlKey: true })).toBe(false)
  expect(take()).toEqual([])
  expect(key('keydown', 'Tab')).toBe(true)
  expect(key('keydown', 'F5')).toBe(false)
})

test('Cmd를 떼면 뗌이 오지 않은 키도 놓은 것으로 친다', () => {
  key('keydown', 'KeyW')
  take()
  key('keyup', 'MetaLeft', { key: 'Meta' })
  expect(take()).toEqual([{ type: 'move', dir: 0 }])
})

test('한 단추를 누른 채 다른 단추를 눌러도 둘 다 듣는다', () => {
  pointer('pointerdown', 2)
  pointer('pointermove', 3)
  pointer('pointermove', 1)
  pointer('pointerup', 0)
  expect(take()).toEqual([
    { type: 'heavy', phase: 'press' },
    { type: 'light', down: true },
    { type: 'heavy', phase: 'release' },
    { type: 'light', down: false },
  ])
})

test('캔버스가 아닌 곳에서 누른 것은 공격이 아니다', () => {
  pointer('pointerdown', 1, {}, new EventTarget())
  pointer('pointermove', 1)
  expect(take()).toEqual([])
})

test('조준은 1/32 m로 양자화하고, 바뀔 때만 보낸다', () => {
  pointer('pointermove', 0, { clientX: 1.5, clientY: 2 })
  input.collect()
  expect(input.takeForTick()).toEqual([{ type: 'aim', x: 48, z: 64 }])
  input.collect()
  expect(input.takeForTick()).toEqual([])
})

test('끄면 누르고 있던 것을 모두 지우고, 다시 켜도 새로 눌러야 듣는다', () => {
  key('keydown', 'KeyW')
  pointer('pointerdown', 2)
  take()
  input.setActive(false)
  key('keydown', 'KeyD')
  expect(key('keydown', 'Tab')).toBe(false)
  input.setActive(true)
  expect(take()).toEqual([{ type: 'move', dir: 0 }, { type: 'heavyCancel' }])
  // 눌린 채 돌아온 단추와 키의 반복은 새 누름이 아니다
  pointer('pointermove', 2)
  key('keydown', 'KeyW', { repeat: true })
  expect(take()).toEqual([])
  pointer('pointerup', 0)
  pointer('pointerdown', 2)
  expect(take()).toEqual([{ type: 'heavy', phase: 'press' }])
})

test('Esc와 P는 일시 정지다', () => {
  key('keydown', 'Escape')
  key('keydown', 'KeyP')
  expect(paused).toBe(2)
  input.setActive(false)
  key('keydown', 'Escape')
  expect(paused).toBe(2)
  expect(take().some(({ type }) => type !== 'heavyCancel')).toBe(false)
})

test('정비 화면을 여는 키는 누르고 있어도 한 번만 열고, 정비가 없는 전투장에서는 아무것도 하지 않는다', () => {
  const opened: unknown[] = []
  const world = createInput({
    window: listeners as unknown as Window,
    canvas: canvas as unknown as HTMLElement,
    pickGround: (x, z) => ({ x, z }),
    onPause: () => {},
    onImeBlocked: () => {},
    onTidy: (tab) => opened.push(tab),
  })
  world.setActive(true)
  // 포커스가 화면 밖으로 넘어가지 않게 기본 동작을 막는다
  expect(key('keydown', 'Tab')).toBe(true)
  key('keydown', 'Tab', { repeat: true })
  key('keyup', 'Tab')
  key('keydown', 'KeyU')
  expect(opened).toEqual([null, 'attributes'])
  world.setActive(false)
  key('keydown', 'Tab')
  expect(opened).toHaveLength(2)
  expect(take()).toEqual([])
})

test('바꾼 키를 듣고, 옛 키는 듣지 않는다', () => {
  input.configure({ bindings: { ...DEFAULT_BINDINGS, roll: 'KeyF', use: 'Mouse3' } })
  take()
  key('keydown', 'KeyF')
  key('keydown', 'Space')
  pointer('pointerdown', 8)
  expect(take()).toEqual([{ type: 'roll' }, { type: 'use' }])
})

test('모으기를 눌러 두면 두 번째 누름에 친다. 끊긴 모으기는 새로 모은다', () => {
  input.configure({ chargeToggle: true })
  take()
  const tap = () => {
    pointer('pointerdown', 2)
    pointer('pointerup', 0)
    return take()
  }
  expect(tap()).toEqual([{ type: 'heavy', phase: 'press' }])
  expect(tap()).toEqual([{ type: 'heavy', phase: 'release' }])
  tap()
  charging = false
  expect(tap()).toEqual([{ type: 'heavy', phase: 'press' }])
})
