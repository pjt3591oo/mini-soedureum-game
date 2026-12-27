// 장판(02의 7.2절)과 불붙음. 11단계가 부르고 시간은 모두 세계 틱이다.
import { BURNING, FIELDS, SLOW, WET } from '../../data/mediums.ts'
import type { FieldKind } from '../../shared/ids.ts'
import type { Shape } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import type { FieldState } from '../entities.ts'
import { overlapsShape } from '../world/shapes.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { addStatus, statusLeft, statusPower } from './status.ts'

/** 장판 안에서만 이어지는 상태의 길이. 이 틱에 1이 줄고 다음 세계 틱의 이동과 타격까지 남는다 */
const INSIDE_TICKS = 2

type OwnKind = Exclude<FieldKind, 'oilPatch'>
const OWN_KINDS = Object.keys(FIELDS) as OwnKind[]

/** 플레이어의 장판을 놓는다. `shape`는 표와 다른 크기다. 띠는 (x, z)에서 `facing`으로 뻗는다. `over`는 표와 다른 시간과 세기다. 효력은 다음 틱부터다 */
export function startField(
  ctx: SimContext,
  kind: OwnKind,
  x: number,
  z: number,
  facing: number,
  shape: Readonly<Shape> = FIELDS[kind].shape,
  over: { ticks?: number; power?: number } = {},
): void {
  const { state } = ctx
  const { fields, player } = state
  let index = fields.acquire()
  if (index < 0) {
    const oldest = oldestField(ctx)
    if (oldest < 0) return
    endField(ctx, oldest)
    index = fields.acquire()
  }
  const def = FIELDS[kind]
  // 지속 시간의 보정은 매질 장판에만 붙는다
  const longer = kind === 'fireFurrow' ? 1 : player.rules.mediumFieldMul
  const field = fields.items[index]
  field.kind = kind
  field.owner = 'player'
  field.x = x
  field.z = z
  field.facing = facing
  field.shape = shape
  field.startedAt = state.tick
  field.total = over.ticks ?? Math.round(def.ticks * longer)
  field.left = field.total
  field.damage = (over.power ?? def.power) * playerPower(player)
  field.everyTicks = def.everyTicks
  const { gen } = field
  ctx.emit({
    type: 'fieldStarted',
    ...{ field: { index, gen }, kind, owner: 'player', shape, x, z, facing },
  })
}

/** 칸이 모자랄 때 비울 것. 불고랑부터, 없으면 내 장판 가운데 가장 오래된 것이다 */
function oldestField({ state: { fields } }: SimContext): number {
  let found = -1
  for (let index = 0; index < fields.items.length; index++) {
    const each = fields.items[index]
    if (!each.alive || each.owner !== 'player') continue
    if (found < 0) {
      found = index
      continue
    }
    const best = fields.items[found]
    const isFurrow = each.kind === 'fireFurrow'
    const wasFurrow = best.kind === 'fireFurrow'
    if (isFurrow === wasFurrow ? each.startedAt < best.startedAt : isFurrow) found = index
  }
  return found
}

function endField(ctx: SimContext, index: number): void {
  const { fields } = ctx.state
  const { kind, owner, x, z, gen } = fields.items[index]
  fields.release(index)
  ctx.emit({ type: 'fieldEnded', field: { index, gen }, kind, owner, x, z })
}

/** 11단계(세계 틱). 장판의 시간과 효과, 불붙음의 피해. 상태의 남은 시간은 이 함수 뒤에 줄인다 */
export function tickFields(ctx: SimContext): void {
  const { state } = ctx
  const { fields, enemies } = state
  for (const field of fields.items) {
    if (field.alive && field.startedAt < state.tick) field.left -= 1
  }
  if (state.moths) burnMoths(ctx)
  for (let index = 0; index < enemies.items.length; index++) {
    const enemy = enemies.items[index]
    if (!enemy.isTarget) continue
    burn(ctx, index, enemy)
    for (const kind of OWN_KINDS) {
      const field = fieldUnder(ctx, kind, enemy)
      if (field) affect(ctx, index, field)
    }
  }
  for (let index = 0; index < fields.items.length; index++) {
    const field = fields.items[index]
    if (field.alive && field.left <= 0) endField(ctx, index)
  }
}

/** 피해를 주는 장판은 나방도 태운다. 열기는 주지 않는다 */
function burnMoths(ctx: SimContext): void {
  const { fields, tick } = ctx.state
  for (const { alive, owner, startedAt, everyTicks, total, left, ...at } of fields.items) {
    if (!alive || owner !== 'player' || startedAt === tick || everyTicks === 0) continue
    if ((total - left) % everyTicks === 0)
      strikeMoths(ctx, at.shape, at.x, at.z, at.facing, 'field')
  }
}

/** 적이 밟은 이 종류의 장판. 겹치면 먼저 끝날 것 하나만 듣는다 */
function fieldUnder(
  { state: { fields, tick } }: SimContext,
  kind: OwnKind,
  enemy: EnemyState,
): FieldState | null {
  let found: FieldState | null = null
  for (const each of fields.items) {
    if (!each.alive || each.kind !== kind || each.owner !== 'player') continue
    if (each.startedAt === tick || (found && found.left <= each.left)) continue
    const { shape, x, z, facing } = each
    if (overlapsShape(shape, x, z, facing, enemy.x, enemy.z, enemy.radius)) found = each
  }
  return found
}

function affect(ctx: SimContext, index: number, field: FieldState): void {
  const enemy = ctx.state.enemies.items[index]
  if (field.kind === 'ashCloud') addStatus(enemy, 'status.slow', INSIDE_TICKS, SLOW)
  if (field.kind === 'wetPatch') addStatus(enemy, 'status.wet', INSIDE_TICKS, WET)
  if (field.everyTicks === 0 || (field.total - field.left) % field.everyTicks !== 0) return
  hurt(ctx, index, field.damage, 'field')
}

/** 30틱마다 한 번. 걸 때의 `power`가 한 번의 피해(W를 곱한 값)다 */
function burn(ctx: SimContext, index: number, enemy: EnemyState): void {
  if (statusLeft(enemy, 'status.burning') % BURNING.everyTicks !== 1) return
  hurt(ctx, index, statusPower(enemy, 'status.burning'), 'burning')
}

/** 치명타가 없고, 감쇠 유예와 처치 열기를 주지 않는다 */
function hurt(ctx: SimContext, index: number, damage: number, source: 'field' | 'burning'): void {
  const enemy = ctx.state.enemies.items[index]
  const amount = damage * takenFactor(ctx.state.player, enemy)
  const { facing } = enemy.lastHit
  damageEnemy(ctx, index, { amount, source, step: 0, critical: false, facing })
}
