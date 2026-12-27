// 끌어 놓기(spec/growth.md의 3절). 무엇을 어디에 놓을 수 있는지는 순수 함수로 정하고, 훅은 포인터만 따라간다.
// 끌기는 지름길이다. 같은 일을 단추와 키로도 모두 한다.
import { useEffect, useRef, useState } from 'preact/hooks'
import type { QuickIndex, SkillSlotIndex } from '../../shared/growth.ts'
import { EXTRA_SLOT_IDS, type GearSlotId, type UsableGoodId } from '../../shared/growthIds.ts'
import type { SkillId } from '../../shared/ids.ts'
import type { MenuCommand } from '../../shared/types.ts'
import type { RunView } from '../../sim/view.ts'

export type Spot =
  | { in: 'bag' | 'stash'; index: number }
  | { in: 'worn'; slot: GearSlotId }
  | { in: 'good'; good: UsableGoodId }
  | { in: 'quick'; index: QuickIndex }
  | { in: 'skill'; skill: SkillId }
  | { in: 'skillSlot'; index: SkillSlotIndex }

/** `data-spot`에 적는 꼴 */
export const spotText = (spot: Spot) => JSON.stringify(spot)
const readSpot = (text: string | undefined): Spot | null => (text ? JSON.parse(text) : null)

const isExtra = (slot: GearSlotId) => (EXTRA_SLOT_IDS as readonly GearSlotId[]).includes(slot)

/** 놓으면 보낼 명령. 놓을 수 없으면 null이다 */
export function dropCommands(from: Spot, to: Spot, run: RunView): MenuCommand[] | null {
  const { growth, bag, threatened, skillLock } = run
  const itemAt = (spot: Spot) =>
    spot.in === 'bag' ? bag[spot.index] : spot.in === 'stash' ? growth?.stash[spot.index] : null
  if (from.in === 'good') {
    return to.in === 'quick' ? [{ type: 'setQuick', slot: to.index, good: from.good }] : null
  }
  if (from.in === 'quick') {
    if (to.in !== 'quick' || to.index === from.index) return null
    const good = growth?.quick[from.index] ?? null
    const other = growth?.quick[to.index] ?? null
    return [
      { type: 'setQuick', slot: from.index, good: null },
      { type: 'setQuick', slot: to.index, good },
      { type: 'setQuick', slot: from.index, good: other },
    ]
  }
  if (threatened) return null
  if (from.in === 'skill') {
    return to.in === 'skillSlot' && !skillLock
      ? [{ type: 'equipSkill', slot: to.index, skill: from.skill }]
      : null
  }
  if (from.in === 'worn') {
    if (to.in !== 'bag') return null
    const there = bag[to.index]
    if (there) return there.slot === from.slot ? [{ type: 'equip', index: to.index }] : null
    return isExtra(from.slot) ? [{ type: 'unequip', slot: from.slot }] : null
  }
  if (from.in === 'skillSlot') return null
  const item = itemAt(from)
  if (!item) return null
  if (to.in === 'worn') {
    return from.in === 'bag' && item.slot === to.slot
      ? [{ type: 'equip', index: from.index }]
      : null
  }
  if (to.in !== 'bag' && to.in !== 'stash') return null
  if (to.in === from.in && to.index === from.index) return null
  if ((to.in === 'stash' || from.in === 'stash') && !growth?.atStash) return null
  return [{ type: 'moveItem', from, to }]
}

/** 이만큼 움직여야 끄는 것이다(px). 누르기와 가른다 */
const SLOP = 6

export interface Dragging {
  from: Spot
  x: number
  y: number
  /** 지금 가리키는 자리. 놓을 수 없는 자리면 null이다 */
  over: Spot | null
}

/**
 * `data-spot`을 단 칸에서 끌기 시작한다. 놓은 뒤에 오는 click은 삼킨다.
 * 좌표는 창의 CSS px이다
 */
export function useDrag(run: RunView, send: (command: MenuCommand) => void) {
  const [dragging, drag] = useState<Dragging | null>(null)
  const latest = useRef({ run, send })
  latest.current = { run, send }

  useEffect(() => {
    let start: { from: Spot; x: number; y: number; id: number } | null = null
    let now: Dragging | null = null
    const spotAt = (target: Element | null) =>
      readSpot(target?.closest<HTMLElement>('[data-spot]')?.dataset.spot)
    const move = (next: Dragging | null) => {
      now = next
      drag(next)
    }
    const onDown = (event: PointerEvent) => {
      const source = (event.target as Element).closest?.<HTMLElement>('[data-grab]')
      const from = source && readSpot(source.dataset.spot)
      start =
        from && event.button === 0
          ? { from, x: event.clientX, y: event.clientY, id: event.pointerId }
          : null
    }
    const onMove = (event: PointerEvent) => {
      if (!start || event.pointerId !== start.id) return
      const { clientX: x, clientY: y } = event
      if (!now && Math.hypot(x - start.x, y - start.y) < SLOP) return
      const to = spotAt(document.elementFromPoint(x, y))
      const over = to && dropCommands(start.from, to, latest.current.run) ? to : null
      move({ from: start.from, x, y, over })
    }
    const onUp = () => {
      const done = now
      start = null
      if (!done) return
      move(null)
      // 끌고 난 뒤의 click이 칸을 고르지 않게 한 번 삼킨다. 오지 않으면 바로 거둔다
      const swallow = (event: Event) => {
        event.stopPropagation()
        event.preventDefault()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, true))
      if (!done.over) return
      for (const command of dropCommands(done.from, done.over, latest.current.run) ?? []) {
        latest.current.send(command)
      }
    }
    const onCancel = () => {
      start = null
      move(null)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('blur', onCancel)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('blur', onCancel)
    }
  }, [])

  return dragging
}

/** 끄는 동안 그 칸에 붙일 이름. 놓을 수 있는 칸만 선이 켜진다 */
export function dropClass(dragging: Dragging | null, to: Spot, run: RunView): string {
  if (!dragging || !dropCommands(dragging.from, to, run)) return ''
  const { over } = dragging
  return over && spotText(over) === spotText(to) ? ' can-drop over' : ' can-drop'
}
