// 어려운 조건의 예고. 주인이 없는 땅 예고이고 플레이어만 다친다. 되울림 정예의 터짐(pond/echo.ts)과 같은 길을 쓴다.
import { enemyDamage } from '../../data/balance.ts'
import { DELVE_HARD } from '../../data/delve.ts'
import type { DelveRoom } from '../../data/world/delvePieces.ts'
import type { DelveHazardId } from '../../shared/ids.ts'
import type { DeepReadonly, Shape } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import type { DelveState } from './state.ts'

interface Mark {
  x: number
  z: number
  facing: number
}

function leave(
  ctx: SimContext,
  attack: DelveHazardId,
  shape: Shape,
  { x, z, facing }: Mark,
  { ticks, damage, level }: { ticks: number; damage: number; level: number },
): void {
  const { hazards } = ctx.state
  const index = hazards.acquire()
  if (index < 0) return
  const hazard = hazards.items[index]
  Object.assign(hazard, { attack, shape, x, z, facing, ground: true, elapsed: 0 })
  Object.assign(hazard, { total: ticks, owner: null, level, damage: enemyDamage(level) * damage })
  const ref = { index, gen: hazard.gen }
  ctx.emit({
    ...{ type: 'telegraphStarted', hazard: ref, attack, shape },
    ...{ x, z, facing, ground: true, ticks },
  })
}

/** 플레이어를 지나 방을 가로지르는 쇳물 줄. 방의 짧은 쪽으로 흐른다 */
export function leaveMeltLine(
  ctx: SimContext,
  { level }: DeepReadonly<DelveState>,
  room: DeepReadonly<DelveRoom>,
): void {
  const { ticks, width, damageMul } = DELVE_HARD.meltLines
  const { player } = ctx.state
  const { halfX, halfZ } = room.floor
  const across = halfX <= halfZ
  const shape = { kind: 'lane', length: 2 * (across ? halfX : halfZ), width } as const
  const at = across
    ? { x: room.x - halfX, z: player.z, facing: 0 }
    : { x: player.x, z: room.z - halfZ, facing: Math.PI / 2 }
  leave(ctx, 'delve.meltLine', shape, at, { ticks, damage: damageMul, level })
}

/** 죽은 자리에 남은 불씨 */
export function leaveEmber(ctx: SimContext, { x, z, level }: EnemyState): void {
  const { ticks, radius, damageMul, most } = DELVE_HARD.lastEmbers
  let count = 0
  for (const { alive, attack } of ctx.state.hazards.items) {
    if (alive && attack === 'delve.ember') count += 1
  }
  if (count >= most) return
  const shape = { kind: 'circle', radius } as const
  leave(ctx, 'delve.ember', shape, { x, z, facing: 0 }, { ticks, damage: damageMul, level })
}

export const isDelveHazard = (attack: string): attack is DelveHazardId =>
  attack === 'delve.meltLine' || attack === 'delve.ember'
export const delveHazardTicks = (attack: DelveHazardId): number =>
  attack === 'delve.ember' ? DELVE_HARD.lastEmbers.ticks : DELVE_HARD.meltLines.ticks
