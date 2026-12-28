// 날아가는 몸(01의 8.10절). 칸은 죽은 틱에 비우고 보상도 그때 한 번 준다. 나는 것은 `state.flights`의 자리뿐이라 산 적의 셈에 들지 않는다.
// 부싯돌이의 터짐, 찌끼게의 웅덩이, 재항아리의 조각은 떨어진 자리에서 난다.
import { enemyOf, isElite } from '../../data/enemies.ts'
import { FLING } from '../../data/fling.ts'
import { PACK } from '../../data/packs.ts'
import { hash } from '../../shared/hash.ts'
import { distance } from '../../shared/math.ts'
import type { DeepReadonly, EntityRef } from '../../shared/types.ts'
import { breakUrn, popAt, type Remains } from '../ai/deepFoes.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { leaveSlick } from '../ai/foeFields.ts'
import { layPuddle } from '../ai/regionFoes.ts'
import type { SimContext } from '../context.ts'
import type { SimState } from '../state.ts'
import { castWalls } from '../world/collide.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { addStatus, shove } from './status.ts'

export interface Flight extends Remains {
  /** 죽은 적의 자리표. 사건을 잇는 이름표로만 쓴다 */
  target: EntityRef
  facing: number
  radius: number
  /** 한 틱에 나는 거리(m) */
  step: number
  left: number
  /** 벽에 부딪혀 끝난다 */
  wall: boolean
  /** 1은 플레이어가, 2는 날아온 몸이 날렸다 */
  chain: number
  met: EntityRef[]
  /** 부싯돌이가 몇 번째로 이어진 터짐에 맞았는가 */
  lit: number
  /** 찌끼게가 남길 웅덩이의 피해 */
  puddle: number
}

/** 13단계. 날아갈 몸이면 길을 정한다. 벽까지의 거리를 미리 재므로 떨어질 자리가 이때 정해진다 */
export function flightOf(
  ctx: SimContext,
  index: number,
  remains: Remains,
  puddle: number,
): Flight | null {
  const { state, world } = ctx
  const enemy = state.enemies.items[index]
  const { flung, gen, radius, lastHit } = enemy
  if (!flung || enemy.spent || (state.flights?.length ?? 0) >= FLING.most) return null
  const { facing } = lastHit
  const spread = ((hash(index, gen, 'fling') % 201) / 100 - 1) * FLING.spread
  const wanted = FLING.away[enemyOf(enemy.id).weight ?? 'normal'] + spread
  const [dx, dz] = [wanted * Math.cos(facing), wanted * Math.sin(facing)]
  // 벽에 붙어 죽은 몸도 걸리지 않게 조금 작은 원으로 잰다
  const share = castWalls(world, enemy.x, enemy.z, dx, dz, 0.6 * radius)
  const away = wanted * share
  const ticks = Math.max(Math.ceil(away / FLING.step), 1)
  return {
    ...remains,
    ...{ target: { index, gen }, facing, radius, step: away / ticks, left: ticks },
    ...{ wall: share < 1, chain: flung, met: [], lit: enemy.lit ?? 0, puddle },
  }
}

/** `enemyDied`를 낸 뒤에 부른다 */
export function launchBody(ctx: SimContext, flight: Flight): void {
  const { id, target, x, z, facing, step, left, wall, chain } = flight
  const { state } = ctx
  state.flights ??= []
  state.flights.push(flight)
  const away = step * left
  ctx.emit({
    ...{ type: 'bodyFlung', target: { ...target }, id, facing, ticks: left, wall, chain, x, z },
    ...{ toX: x + away * Math.cos(facing), toZ: z + away * Math.sin(facing) },
  })
}

/** 10단계(세계 틱). 나는 몸을 옮기고 지나는 길의 적을 친다 */
export function flyBodies(ctx: SimContext): void {
  const { state } = ctx
  if (!state.flights || state.flights.length === 0) return
  const landed: Flight[] = []
  for (const flight of state.flights) {
    flight.x += flight.step * Math.cos(flight.facing)
    flight.z += flight.step * Math.sin(flight.facing)
    flight.left -= 1
    bump(ctx, flight)
    if (flight.left <= 0) landed.push(flight)
  }
  state.flights = state.flights.filter(({ left }) => left > 0)
  for (const flight of landed) land(ctx, flight)
}

function bump(ctx: SimContext, flight: Flight): void {
  if (flight.met.length >= FLING.hits) return
  const { player, enemies } = ctx.state
  const { facing, chain, met } = flight
  ctx.bodies.queryCircle(flight.x, flight.z, flight.radius + FLING.reach, near)
  for (const index of near) {
    if (met.length >= FLING.hits) return
    const enemy = enemies.items[index]
    if (!enemy.isTarget || met.some((each) => each.index === index && each.gen === enemy.gen)) {
      continue
    }
    met.push({ index, gen: enemy.gen })
    const amount = FLING.power * playerPower(player) * takenFactor(player, enemy)
    const fling = chain < FLING.chain ? chain + 1 : 0
    const hit = {
      amount,
      source: 'field',
      step: 0,
      critical: false,
      facing,
      fling,
      byBody: true,
    } as const
    if (damageEnemy(ctx, index, hit)) continue
    stumble(enemy, facing)
  }
}
const near: number[] = []

/** 정예와 도편수, 강공격에도 버티는 몸은 비틀거리지 않는다 */
function stumble(enemy: EnemyState, facing: number): void {
  const { staggerTicks, boss } = enemyOf(enemy.id)
  if (boss || isElite(enemy) || staggerTicks.heavy === 0) return
  if (!addStatus(enemy, 'status.stagger', FLING.stagger)) return
  shove(enemy, facing, FLING.push.away, FLING.push.ticks)
}

function land(ctx: SimContext, flight: Flight): void {
  const { id, target, x, z, facing, wall, met, level, lit, puddle } = flight
  ctx.emit({
    ...{ type: 'bodyLanded', target: { ...target }, id, facing, wall, hits: met.length, x, z },
  })
  // 그사이 멀리 옮겨 간 플레이어의 뒤에 남기지 않는다
  if (distance(flight, ctx.state.player) > PACK.sleepDistance) return
  if (id === 'enemy.sparker') popAt(ctx.state, { x, z, level, lit })
  if (puddle > 0) layPuddle(ctx, { x, z, level }, puddle)
  leaveSlick(ctx, id, { x, z, level })
  breakUrn(ctx, flight)
}

/** 아직 떨어지지 않은 재항아리. 조각이 나올 것이라 방을 치운 셈에 넣는다 */
export const urnsAloft = ({ flights }: DeepReadonly<Pick<SimState, 'flights'>>): number =>
  flights?.filter(({ id }) => id === 'enemy.ashUrn').length ?? 0
