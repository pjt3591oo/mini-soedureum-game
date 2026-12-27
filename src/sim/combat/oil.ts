// 솥지기의 기름과 불(02의 10.2절). 기름 자리는 `owner`가 'enemy'인 장판이다. 시간은 모두 세계 틱이고 남은 시간은
// 장판과 함께 준다(combat/fields.ts). 달군 타격만 불을 붙이고, 담금 폭발과 담금이 만든 불웅덩이는 붙이지 않는다.
import { enemyDamage } from '../../data/balance.ts'
import { OIL } from '../../data/bosses.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import type { EntityRef, Shape, Vec2 } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import type { FieldState } from '../entities.ts'
import { burnPlayer } from '../player/hurt.ts'
import { overlapsShape } from '../world/shapes.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'

const PATCH = { kind: 'circle', radius: OIL.radius } as const

const isOil = ({ alive, kind }: FieldState): boolean => alive && kind === 'oilPatch'
const isBlaze = ({ alive, kind, owner }: FieldState): boolean =>
  alive && kind === 'firePool' && owner === 'enemy'

function place(
  ctx: SimContext,
  kind: 'oilPatch' | 'firePool',
  { x, z }: Readonly<Vec2>,
  shape: Readonly<Shape> = PATCH,
  total: number = kind === 'oilPatch' ? OIL.ticks : OIL.burnTicks,
): void {
  const { fields, tick } = ctx.state
  const index = fields.acquire()
  if (index < 0) return
  const field = fields.items[index]
  Object.assign(field, { kind, owner: 'enemy', x, z, facing: 0, shape, startedAt: tick })
  // 피해는 밟은 쪽마다 달라 여기 적지 않는다(tickOil)
  Object.assign(field, { left: total, total, damage: 0, everyTicks: 0 })
  delete field.litLeft
  ctx.emit({
    ...{ type: 'fieldStarted', field: { index, gen: field.gen }, kind, owner: 'enemy' },
    ...{ shape, x, z, facing: 0 },
  })
}

function clear(ctx: SimContext, index: number): void {
  const { fields } = ctx.state
  const field = fields.items[index]
  const { kind, owner, x, z, gen } = field
  delete field.litLeft
  fields.release(index)
  ctx.emit({ type: 'fieldEnded', field: { index, gen }, kind, owner, x, z })
}

/** 기름 자리를 남긴다. `most`를 넘으면 가장 오래된 것이 마른다 */
export function spillOil(ctx: SimContext, at: Readonly<Vec2>, most: number): void {
  const { items } = ctx.state.fields
  let count = 0
  let oldest = -1
  for (let index = 0; index < items.length; index++) {
    if (!isOil(items[index])) continue
    count += 1
    if (oldest < 0 || items[index].left < items[oldest].left) oldest = index
  }
  if (count >= most) clear(ctx, oldest)
  place(ctx, 'oilPatch', at)
}

/** 달군 타격의 도형이 닿은 기름 자리에 불을 붙인다. 붙은 수를 돌려준다. 기름이 없으면 아무 일도 없다 */
export function lightOil(
  ctx: SimContext,
  shape: Readonly<Shape>,
  x: number,
  z: number,
  facing: number,
): number {
  let lit = 0
  const { items } = ctx.state.fields
  for (let index = 0; index < items.length; index++) {
    const oil = items[index]
    if (!isOil(oil) || !overlapsShape(shape, x, z, facing, oil.x, oil.z, OIL.radius)) continue
    if (light(ctx, oil, { index, gen: oil.gen }, OIL.lightTicks)) lit += 1
  }
  return lit
}

/** 이미 더 일찍 붙을 자리면 그대로다 */
function light(ctx: SimContext, oil: FieldState, field: EntityRef, ticks: number): boolean {
  if (oil.litLeft !== undefined && oil.litLeft <= ticks) return false
  oil.litLeft = ticks
  // 불이 붙기 전에 마르지 않는다
  oil.left = Math.max(oil.left, ticks + 1)
  ctx.emit({ type: 'oilLit', field, radius: OIL.radius, ticks, x: oil.x, z: oil.z })
  return true
}

/** 10단계(세계 틱). 불이 붙고 옮고, 그 위에 선 솥지기와 플레이어를 태운다 */
export function tickOil(ctx: SimContext, target: Readonly<EntityRef>, enemy: EnemyState): void {
  const { fields, player, tick } = ctx.state
  const { items } = fields
  for (let index = 0; index < items.length; index++) {
    const oil = items[index]
    if (!isOil(oil)) continue
    if (oil.litLeft !== undefined) {
      oil.litLeft -= 1
      if (oil.litLeft > 0) continue
      const { x, z } = oil
      clear(ctx, index)
      place(ctx, 'firePool', { x, z })
      continue
    }
    const field = { index, gen: oil.gen }
    // 이미 타고 있는 내 불고랑 위에 쏟은 기름도 붙는다
    for (const each of items) {
      if (!each.alive || each.startedAt === tick) continue
      const { kind, shape, x, z, facing } = each
      const mine = kind === 'fireFurrow'
      if (!(mine || isBlaze(each))) continue
      if (!overlapsShape(shape, x, z, facing, oil.x, oil.z, OIL.radius)) continue
      light(ctx, oil, field, mine ? OIL.lightTicks : OIL.spreadTicks)
    }
  }
  const under = blazeUnder(items, tick, enemy, enemy.radius)
  if (under) {
    const amount = OIL.bossPower * playerPower(player) * takenFactor(player, enemy)
    const { facing } = enemy.lastHit
    const hit = { amount, source: 'field', step: 0, critical: false, facing } as const
    damageEnemy(ctx, target.index, hit)
  }
  tickBlaze(ctx, enemy.level)
}

/** 모루등이 남긴 불 웅덩이. 솥지기의 불과 같은 규칙으로 플레이어만 태운다 */
export const layBlaze = (
  ctx: SimContext,
  at: Readonly<Vec2>,
  radius: number,
  ticks: number,
): void => place(ctx, 'firePool', at, { kind: 'circle', radius }, ticks)

/** 10단계(세계 틱). 적의 불을 밟고 선 플레이어를 태운다 */
export function tickBlaze(ctx: SimContext, level: number): void {
  const { fields, player, tick } = ctx.state
  if (!blazeUnder(fields.items, tick, player, PLAYER_RADIUS)) return
  burnPlayer(ctx, enemyDamage(level) * OIL.playerDamage, level)
}

/** 이 틱에 태우는 불. 겹치면 먼저 꺼질 것 하나만 듣는다. 내 장판과 같은 규칙이다 */
function blazeUnder(
  items: readonly FieldState[],
  tick: number,
  { x, z }: Readonly<Vec2>,
  radius: number,
): boolean {
  let found: FieldState | null = null
  for (const each of items) {
    if (!isBlaze(each) || each.startedAt === tick || (found && found.left <= each.left)) continue
    if (overlapsShape(each.shape, each.x, each.z, 0, x, z, radius)) found = each
  }
  if (!found) return false
  const age = found.total - found.left
  return age > 0 && age % OIL.everyTicks === 0
}

/** 솥지기가 쓰러지거나 싸움이 풀리면 기름과 불을 모두 거둔다 */
export function dryOil(ctx: SimContext): void {
  ctx.state.fields.items.forEach((field, index) => {
    if (field.alive && field.owner === 'enemy') clear(ctx, index)
  })
}
