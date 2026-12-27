// 선입력 칸(06의 11.7절). 가장 최근에 누른 것 하나만 기억한다.
import { BUFFER_TICKS } from '../../data/player.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { PlayerIntent } from '../../shared/types.ts'
import { canStart } from './motion.ts'
import type { PlayerState } from './playerState.ts'

export function pressIntent(
  player: PlayerState,
  intent: PlayerIntent,
  slot: SkillSlotIndex = 0,
): void {
  // 누른 틱에도 듣고, 그 뒤 9틱까지 기다린다
  player.buffer = { intent, slot, left: BUFFER_TICKS + 1 }
}

/** 지금 할 수 있으면 칸에서 꺼낸다. 꺼낸 것은 실패해도 되돌리지 않는다 */
export function takeIntent(
  player: PlayerState,
): { intent: PlayerIntent; slot: SkillSlotIndex } | null {
  const { buffer } = player
  if (buffer && canStart(player, buffer.intent)) {
    player.buffer = null
    return buffer
  }
  if (buffer) return null
  // 누르고 있는 버튼은 할 수 있게 되는 틱에 이어진다. 기다리는 다른 입력이 먼저고, 강공격이 연타보다 먼저다
  if (player.heavyHeld && canStart(player, 'heavy')) return { intent: 'heavy', slot: 0 }
  if (player.lightHeld && canStart(player, 'light')) return { intent: 'light', slot: 0 }
  return null
}

/** 내가 시작한 공격 동작. 끝나는 때가 정해져 있어 그동안 누른 것을 잊지 않는다 */
const KEEPS: ReadonlySet<string> = new Set(['light1', 'light2', 'light3', 'heavy', 'skill'])

/**
 * 틱마다 한 번. 히트스톱 중에도 센다. 휘두르거나 스킬을 쓰는 동안 누른 것은 그 동작이 받아 줄 때까지 늙지 않는다.
 * 약공격만은 9틱을 지킨다. 연타를 멈춘 뒤에 한 번 더 휘두르지 않게 한다.
 */
export function ageBuffer(player: PlayerState): void {
  if (!player.buffer) return
  if (KEEPS.has(player.motion) && player.buffer.intent !== 'light') return
  player.buffer.left -= 1
  if (player.buffer.left <= 0) player.buffer = null
}

/** 누르고 있던 것과 기억한 것을 모두 지운다 */
export function clearInput(player: PlayerState): void {
  player.lightHeld = false
  player.heavyHeld = false
  player.buffer = null
}
