// 키보드와 마우스를 명령으로 바꾼다(06의 14절).
// DOM 이벤트 → 바인딩 표 → 누름 상태와 순간 입력 큐 → 틱마다 Command[]
import { AIM_STEPS_PER_METER } from '../shared/constants.ts'
import type { Command, MoveDir, Vec2 } from '../shared/types.ts'
import {
  type ActionId,
  type Bindings,
  DEFAULT_BINDINGS,
  FIXED_PAUSE,
  isScreenOnly,
  moveDirOf,
  OPENS,
  type OpenedTab,
  PRESS,
  RELEASE,
} from './bindings.ts'

export interface InputParts {
  /** 이벤트를 듣는 창 */
  window: Pick<Window, 'addEventListener'>
  canvas: HTMLElement
  /** 화면의 점을 플레이어 발 높이의 땅으로 옮긴다. app이 넣어 준다 */
  pickGround(clientX: number, clientY: number): Vec2 | null
  onPause(): void
  /** 정비 화면을 여는 키. null은 마지막에 본 탭이다. 정비가 없는 방에서는 주지 않는다 */
  onTidy?(tab: OpenedTab): void
  /** 맡은 일을 연다. 바닥 없는 거푸집에서 덕을 고를 때면 그것을 연다 */
  onQuests?(): void
  /** 작은 지도의 크기를 바꾼다 */
  onMiniMap?(): void
  /** 가방이 막혀 권할 때 줍자마자 분해를 켠다 */
  onAutoSalvage?(): void
  /** 한글 입력 상태의 브라우저가 물리 키를 알려 주지 않았다 */
  onImeBlocked(): void
  /** 지금 강공격을 모으고 있는가. 모으기 토글이 읽는다. 구르기로 끊긴 모으기를 두 번 눌러 다시 시작하지 않게 한다 */
  isCharging?(): boolean
  bindings?: Bindings
}

export interface Input {
  /** 게임이 도는 동안에만 켠다. 끄면 누르고 있던 것을 모두 지운다 */
  setActive(active: boolean): void
  /** 키를 바꾸거나 모으기를 누를 때마다 켜고 끄게 한다. 멈춘 화면에서 부른다 */
  configure(next: { bindings?: Bindings; chargeToggle?: boolean }): void
  collect(): void
  takeForTick(): readonly Command[]
}

/** PointerEvent.buttons의 비트. 기본 배정은 앞의 둘만 쓰고, 나머지는 설정에서 줄 수 있다 */
const BUTTONS = [
  { bit: 1, code: 'Mouse0' },
  { bit: 2, code: 'Mouse2' },
  { bit: 4, code: 'Mouse1' },
  { bit: 8, code: 'Mouse3' },
  { bit: 16, code: 'Mouse4' },
] as const
/** 바인딩에 없어도 브라우저의 기본 동작을 막는 키: 포커스 이동, 스크롤, 빠른 찾기, 뒤로 가기 */
const BLOCKED = new Set([
  'Space',
  'Tab',
  'Backspace',
  'Quote',
  'Slash',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

export function createInput({
  window,
  canvas,
  pickGround,
  onPause,
  onTidy,
  onQuests,
  onMiniMap,
  onAutoSalvage,
  onImeBlocked,
  isCharging,
  bindings: firstBindings = DEFAULT_BINDINGS,
}: InputParts): Input {
  let bindings = firstBindings
  const tableOf = () =>
    new Map(
      Object.entries(bindings)
        .filter(([id]) => !isScreenOnly(id))
        .map(([id, code]) => [code, id as ActionId]),
    )
  let actions = tableOf()
  let chargeToggle = false
  /** 토글로 모으기를 켜 두었다 */
  let charging = false
  const held = new Set<ActionId>()
  let active = false
  let queue: Command[] = []
  /** 실제로 눌려 있는 마우스 단추. 꺼져 있을 때도 따라가서, 메뉴를 닫을 때 눌려 있던 단추를 새 누름으로 보지 않는다 */
  let buttons = 0
  let pointer: { x: number; y: number } | null = null
  let aim: { x: number; z: number } | null = null
  let sentAim: { x: number; z: number } | null = null
  let sentDir: MoveDir = 0

  const press = (code: string) => {
    const action = actions.get(code)
    if (!active || !action || held.has(action)) return
    if (action === 'pause') return onPause()
    if (action === 'quests') return onQuests?.()
    if (action === 'miniMap') return onMiniMap?.()
    if (action === 'autoSalvage') return onAutoSalvage?.()
    if (Object.hasOwn(OPENS, action)) return onTidy?.(OPENS[action as keyof typeof OPENS])
    held.add(action)
    if (action === 'heavy' && chargeToggle) {
      const isEnd = charging && (isCharging?.() ?? true)
      charging = !isEnd
      queue.push({ type: 'heavy', phase: isEnd ? 'release' : 'press' })
      return
    }
    const command = PRESS[action]
    if (command) queue.push(command)
  }
  const release = (code: string) => {
    const action = actions.get(code)
    if (!action || !held.delete(action)) return
    if (action === 'heavy' && chargeToggle) return
    const command = RELEASE[action]
    if (command) queue.push(command)
  }
  /** 모으던 강공격과 선입력은 `heavyCancel`이, 이동은 다음 틱의 `move`가 지운다 */
  const clear = () => {
    held.clear()
    charging = false
    queue = [{ type: 'heavyCancel' }]
  }

  window.addEventListener('keydown', (event) => {
    if (!active) return
    // 브라우저와 운영체제의 단축키는 그대로 둔다
    if (event.ctrlKey || event.altKey || event.metaKey) return
    const { code } = event
    if (event.key === 'Process' && (code === '' || code === 'Unidentified')) onImeBlocked()
    if (actions.has(code) || BLOCKED.has(code)) event.preventDefault()
    if (event.repeat) return
    if (code === FIXED_PAUSE) onPause()
    else press(code)
  })
  window.addEventListener('keyup', (event) => {
    // macOS는 Cmd를 누른 동안 뗀 키를 알리지 않는다. 눌린 채 남지 않게 모두 놓은 것으로 친다
    if (event.key === 'Meta') for (const action of [...held]) release(bindings[action])
    else release(event.code)
  })

  // 한 단추를 누른 채 다른 단추를 누르면 pointerdown이 아니라 pointermove로 온다. 그래서 buttons를 견준다
  const onPointer = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY }
    const blocked = event.ctrlKey || event.altKey || event.metaKey
    for (const { bit, code } of BUTTONS) {
      const down = (event.buttons & bit) !== 0
      if (down === ((buttons & bit) !== 0)) continue
      if (!down) release(code)
      else if (!blocked && event.target === canvas) press(code)
    }
    buttons = event.buttons
  }
  window.addEventListener('pointerdown', (event) => {
    if (event.target === canvas) {
      // 캔버스 밖에서 떼도 뗌이 온다. 만들어 낸 포인터에는 걸 수 없지만 없어도 조작은 된다
      if (event.isTrusted) canvas.setPointerCapture(event.pointerId)
      // 드래그 선택과 마우스의 뒤로 가기 단추를 막는다
      event.preventDefault()
      canvas.focus()
    }
    onPointer(event)
  })
  window.addEventListener('pointermove', onPointer)
  window.addEventListener('pointerup', onPointer)
  window.addEventListener('pointercancel', () => {
    buttons = 0
    for (const { code } of BUTTONS) release(code)
  })
  for (const type of ['mousedown', 'mouseup', 'auxclick'] as const) {
    window.addEventListener(type, (event) => {
      if (event.target === canvas) event.preventDefault()
    })
  }
  canvas.addEventListener('contextmenu', (event) => event.preventDefault())
  canvas.addEventListener('dragstart', (event) => event.preventDefault())
  canvas.addEventListener('wheel', (event) => event.preventDefault(), { passive: false })

  return {
    setActive(next) {
      if (active === next) return
      active = next
      clear()
    },
    configure(next) {
      clear()
      if (next.bindings) {
        bindings = next.bindings
        actions = tableOf()
      }
      chargeToggle = next.chargeToggle ?? chargeToggle
    },
    collect() {
      if (!active || !pointer) return
      const at = pickGround(pointer.x, pointer.y)
      if (!at) return
      aim = {
        x: Math.round(at.x * AIM_STEPS_PER_METER),
        z: Math.round(at.z * AIM_STEPS_PER_METER),
      }
    },
    // 이동과 조준은 sim이 다음 명령까지 이어 가므로 바뀔 때만 보낸다. 명령 기록이 짧아진다
    takeForTick() {
      const commands: Command[] = []
      const dir = moveDirOf(held)
      if (dir !== sentDir) commands.push({ type: 'move', dir })
      sentDir = dir
      if (aim && (aim.x !== sentAim?.x || aim.z !== sentAim.z)) {
        commands.push({ type: 'aim', ...aim })
        sentAim = aim
      }
      commands.push(...queue)
      queue = []
      return commands
    },
  }
}
