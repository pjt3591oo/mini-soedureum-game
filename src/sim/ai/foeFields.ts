// 적이 땅에 남기는 것(02의 9.9절): 쥐의 불씨, 깨진 등의 불, 그을음, 기름거머리의 기름. 태우고 식히는 일은 ai/streetFoes.ts와 combat/cold.ts가 한다.
// 피해를 주는 곳(combat/damage.ts)이 등을 깨므로 여기서는 피해를 부르지 않는다.
import type { FoeId } from '../../data/enemies.ts'
import { FOE_FIELDS, LAMP } from '../../data/streetFoes.ts'
import { distance } from '../../shared/math.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { FoeFieldState } from '../entities.ts'
import { Pool } from '../pools.ts'
import type { SimState } from '../state.ts'
import type { EnemyState } from './enemyState.ts'
import { strengthOf } from './hazards.ts'

type Kind = keyof typeof FOE_FIELDS
const SIZE = Object.values(FOE_FIELDS).reduce((sum, { most }) => sum + most, 0)

/** 하나를 남긴다. 그 종류가 `most`개면 가장 오래된 것이 자리를 내준다 */
export function layFoeField(
  { state }: SimContext,
  kind: Kind,
  { x, z }: Readonly<Vec2>,
  level: number,
  damage = 0,
): void {
  const { radius, ticks, most } = FOE_FIELDS[kind]
  state.foeFields ??= new Pool(SIZE, () => new FoeFieldState())
  const pool = state.foeFields
  let count = 0
  let oldest = -1
  pool.items.forEach((each, index) => {
    if (!each.alive || each.kind !== kind) return
    count += 1
    if (oldest < 0 || each.left < pool.items[oldest].left) oldest = index
  })
  if (count >= most) pool.release(oldest)
  const index = pool.acquire()
  if (index < 0) return
  Object.assign(pool.items[index], { kind, x, z, radius, left: ticks, total: ticks, level, damage })
}

/** 플레이어가 그을음 속에 서 있다 */
export const inSoot = ({ foeFields, player }: SimState): boolean =>
  !!foeFields?.items.some(
    (each) => each.alive && each.kind === 'soot' && distance(each, player) <= each.radius,
  )

/** 플레이어가 기름을 밟고 있다 */
export const onSlick = ({ foeFields, player }: DeepReadonly<SimState>): boolean =>
  !!foeFields?.items.some(
    (each) => each.alive && each.kind === 'oilSlick' && distance(each, player) <= each.radius,
  )

/** 기름거머리가 쓰러진 자리에 기름을 남긴다. 다른 적이면 아무 일도 없다 */
export function leaveSlick(
  ctx: SimContext,
  id: FoeId,
  at: Readonly<Vec2 & { level: number }>,
): void {
  if (id === 'enemy.oilLeech') layFoeField(ctx, 'oilSlick', at, at.level)
}

/** 켜진 등을 깨고 그 자리에 불을 쏟는다. 다른 적이거나 이미 깨졌으면 아무 일도 없다 */
export function breakLamp(ctx: SimContext, index: number): void {
  const enemy: EnemyState = ctx.state.enemies.items[index]
  if (enemy.lamp !== 'lit') return
  enemy.lamp = 'broken'
  const { radius, ticks, damageMul } = FOE_FIELDS.lampFire
  const { x, z, gen, level } = enemy
  layFoeField(ctx, 'lampFire', enemy, level, strengthOf(enemy) * damageMul)
  ctx.emit({ type: 'lampBroken', target: { index, gen }, radius, ticks, x, z })
}

/** 등불의 몫. 받는 피해에 곱한다 */
export const lampShade = ({ lamplit }: EnemyState): number => (lamplit ? LAMP.taken : 1)
