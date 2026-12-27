// 그을음나방 떼(02의 9.3절, 06의 10.3절). 떼 하나는 적의 칸 하나이고 한 마리 한 마리는 `state.moths`의 칸이다.
// 떼의 칸은 `isTarget`이 거짓이라 몸싸움, 담금, 끓음, 자석, 안전 상태에서 빠진다. 생명은 산 마리 수다.
import { AI } from '../../data/enemies.ts'
import { MOTH_PULL, MOTHS } from '../../data/moths.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { distance } from '../../shared/math.ts'
import type { HitSource, Shape, Vec2 } from '../../shared/types.ts'
import { loseHeat } from '../combat/heat.ts'
import type { SimContext } from '../context.ts'
import { MothState } from '../entities.ts'
import { Pool } from '../pools.ts'
import { overlapsShape } from '../world/shapes.ts'
import { brushPlate, swarmGoal } from './bellPlates.ts'
import type { EnemyState } from './enemyState.ts'

export const isSwarm = ({ id }: Pick<EnemyState, 'id'>): boolean => id === 'enemy.sootMoths'

const STEP = MOTHS.speed / TICKS_PER_SEC
/** 황금각. 순번마다 고르게 흩어지고 난수를 쓰지 않는다 */
const SPREAD = Math.PI * (3 - Math.sqrt(5))
/** 끌린 떼가 놓치기까지 더 벌어지는 거리(m). 경계에서 오락가락하지 않는다 */
const SLACK = 4

/** 떼의 칸을 받은 뒤 마리를 깨운다. 풀은 처음 쓸 때 만들어 나방이 없는 방의 해시가 그대로다 */
export function hatchMoths({ state, world }: SimContext, swarm: number, count: number): void {
  state.moths ??= new Pool(MOTHS.pool, () => new MothState())
  const enemy = state.enemies.items[swarm]
  let hatched = 0
  for (let i = 0; i < count; i++) {
    const index = state.moths.acquire()
    if (index < 0) break
    const moth = state.moths.items[index]
    moth.swarm = swarm
    moth.turn = i * SPREAD
    moth.weave = i * SPREAD * 2
    const { x, z } = orbitOf(moth, enemy)
    moth.x = x
    moth.z = z
    moth.y = (world.land?.heightAt(x, z) ?? 0) + flightOf(moth)
    moth.facing = moth.turn + Math.PI / 2
    moth.px = moth.x
    moth.py = moth.y
    moth.pz = moth.z
    moth.pfacing = moth.facing
    hatched += 1
  }
  enemy.health = hatched
  enemy.healthMax = Math.max(hatched, 1)
  enemy.slain = 0
}

/** 칸을 비운 떼의 남은 마리를 거둔다 */
export function releaseMoths({ state: { moths } }: SimContext, swarm: number): void {
  moths?.items.forEach((moth, index) => {
    if (moth.alive && moth.swarm === swarm) moths.release(index)
  })
}

const spot: Vec2 = { x: 0, z: 0 }

function orbitOf({ turn, weave }: MothState, around: Readonly<Vec2>): Vec2 {
  const away = MOTHS.swarmRadius * (0.2 + 0.8 * Math.abs(Math.sin(weave)))
  spot.x = around.x + away * Math.cos(turn)
  spot.z = around.z + away * Math.sin(turn)
  return spot
}

function flightOf({ turn, weave }: MothState): number {
  const { min, max } = MOTHS.height
  return min + (max - min) * (0.5 + 0.5 * Math.sin(weave * 1.7 + turn))
}

/** `most`까지만 다가간다 */
function stepTo(body: Vec2, x: number, z: number, most: number): void {
  const dx = x - body.x
  const dz = z - body.z
  const away = Math.hypot(dx, dz)
  const share = away > most ? most / away : 1
  body.x += dx * share
  body.z += dz * share
}

/** 7단계(세계 틱). 떼의 중심과 마리를 옮기고 몸에 닿은 것을 흩는다. 날아서 벽과 물을 넘는다 */
export function moveMoths(ctx: SimContext): void {
  const { state, world } = ctx
  const { moths, enemies, player } = state
  if (!moths) return
  for (let swarm = 0; swarm < enemies.items.length; swarm++) {
    const enemy = enemies.items[swarm]
    if (!enemy.alive || enemy.health <= 0 || !isSwarm(enemy)) continue
    const home = { x: enemy.homeX, z: enemy.homeZ }
    const pull = MOTH_PULL[player.band]
    const reach = pull.distance + (enemy.aware ? SLACK : 0)
    // 땔감 떼는 열색과 무관하게 곧장 온다(02의 10.1절)
    enemy.aware =
      player.health > 0 &&
      (enemy.fuel === true ||
        (distance(enemy, player) <= reach && distance(home, player) <= AI.returnDistance))
    // 종을 식히러 온 떼는 종판으로 간다(02의 10.4절)
    const goal = enemy.fuel ? swarmGoal(ctx, swarm) : null
    const to = goal?.at ?? (enemy.aware ? player : home)
    if (distance(enemy, to) > 0.1) enemy.facing = Math.atan2(to.z - enemy.z, to.x - enemy.x)
    stepTo(enemy, to.x, to.z, STEP)

    const following = enemy.fuel ? enemy.health : Math.ceil(enemy.health * pull.share)
    let rank = 0
    for (let index = 0; index < moths.items.length; index++) {
      const moth = moths.items[index]
      if (!moth.alive || moth.swarm !== swarm) continue
      const follows = goal !== null || !enemy.aware || rank < following
      rank += 1
      moth.turn += MOTHS.orbit
      moth.weave += MOTHS.weave
      const { x, z } = orbitOf(moth, follows ? enemy : home)
      const [fromX, fromZ] = [moth.x, moth.z]
      stepTo(moth, x, z, STEP)
      if (moth.x !== fromX || moth.z !== fromZ) {
        moth.facing = Math.atan2(moth.z - fromZ, moth.x - fromX)
      }
      moth.y = (world.land?.heightAt(moth.x, moth.z) ?? 0) + flightOf(moth)
      if (goal && brushPlate(ctx, goal, moth)) {
        enemy.health -= 1
        moths.release(index)
        continue
      }
      touch(ctx, enemy, index, moth)
    }
  }
}

/** 한 마리에 한 번이다. 구르기와 담금은 지나치고, 끓음 창이 흐르면 흩어지기만 한다 */
function touch(ctx: SimContext, enemy: EnemyState, index: number, moth: MothState): void {
  const { player, moths } = ctx.state
  if (player.health <= 0 || player.invulnerable) return
  if (distance(moth, player) > PLAYER_RADIUS + MOTHS.radius) return
  loseHeat(ctx, MOTHS.touchHeat)
  enemy.health -= 1
  moths?.release(index)
  ctx.emit({ type: 'mothTouched', moth: { index, gen: moth.gen }, x: moth.x, z: moth.z })
}

/** 도형에 닿은 나방을 모두 죽이고 그 수를 돌려준다. 열기는 부르는 쪽이 준다 */
export function strikeMoths(
  ctx: SimContext,
  shape: Readonly<Shape>,
  x: number,
  z: number,
  facing: number,
  source: HitSource,
): number {
  const { moths, enemies } = ctx.state
  if (!moths) return 0
  let killed = 0
  for (let index = 0; index < moths.items.length; index++) {
    const moth = moths.items[index]
    if (!moth.alive) continue
    if (!overlapsShape(shape, x, z, facing, moth.x, moth.z, MOTHS.radius)) continue
    const enemy = enemies.items[moth.swarm]
    enemy.health -= 1
    enemy.slain = (enemy.slain ?? 0) + 1
    moths.release(index)
    killed += 1
    ctx.emit({
      ...{ type: 'mothKilled', moth: { index, gen: moth.gen }, source },
      ...{ facing: Math.atan2(moth.z - z, moth.x - x), x: moth.x, z: moth.z },
    })
  }
  return killed
}
