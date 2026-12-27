// 쇳조각 도둑. 맞서지 않고 플레이어에게서 멀고 길게 트인 쪽으로 달아난다. 맞을 때마다 쇳조각을 흘린다.
import { enemyOf } from '../../data/enemies.ts'
import { THIEF } from '../../data/fieldEvents.ts'
import { scrapOf } from '../../data/levels.ts'
import { angleDelta, angleTo, distance, TAU } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { spawnEnemy } from '../ai/spawn.ts'
import type { SimContext } from '../context.ts'
import { earnScrap } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import type { FieldEventState } from './state.ts'

export function startThief(ctx: SimContext, event: FieldEventState): boolean {
  const { x, z, level } = event
  const slot = spawnEnemy(ctx, {
    ...{ id: 'enemy.scrapThief', x, z, medium: 'ash', level },
    ...{ aware: true, passive: false },
  })
  if (slot < 0) return false
  const enemy = ctx.state.enemies.items[slot]
  event.members = [{ index: slot, gen: enemy.gen }]
  event.flee = { angle: angleTo(ctx.state.player, enemy), health: enemy.health, wait: 0 }
  return true
}

/** 그 쪽으로 막히지 않고 가는 거리(m) */
function roomTo({ world }: SimContext, from: Readonly<Vec2>, angle: number): number {
  for (let step = 1; step <= THIEF.look; step++) {
    const x = from.x + step * Math.cos(angle)
    const z = from.z + step * Math.sin(angle)
    if (world.walk.clearanceAt(x, z) < 1) return step - 1
  }
  return THIEF.look
}

/** 달아날 쪽. 트인 거리와 플레이어의 반대쪽인 정도를 더하고, 크게 꺾는 것을 꺼린다 */
export function fleeAngle(ctx: SimContext, from: Readonly<Vec2>, now: number): number {
  const { player } = ctx.state
  const away = angleTo(player, from)
  const near = Math.max(1 - distance(player, from) / 16, 0)
  let best = now
  let most = Number.NEGATIVE_INFINITY
  for (let i = 0; i < THIEF.ways; i++) {
    const angle = (i / THIEF.ways) * TAU
    const room = roomTo(ctx, from, angle)
    // 바로 앞이 막힌 쪽으로는 가지 않는다
    if (room === 0) continue
    const score =
      room +
      (3 + 6 * near) * Math.cos(angleDelta(away, angle)) +
      1.5 * Math.cos(angleDelta(now, angle)) -
      (room < 3 ? 6 : 0)
    if (score <= most) continue
    most = score
    best = angle
  }
  return best
}

/** 잡았으면 true다 */
export function tickThief(ctx: SimContext, run: RunState, event: FieldEventState): boolean {
  const { state } = ctx
  const { flee, members, level } = event
  const enemy = members[0] && state.enemies.get(members[0])
  if (!flee) return false
  if (!enemy) return true
  // 사건의 자리는 도둑을 따라간다
  event.x = enemy.x
  event.z = enemy.z
  if (flee.wait > 0) flee.wait -= 1
  if (enemy.health < flee.health && flee.wait === 0) {
    flee.wait = THIEF.spill.every
    const scrap = Math.max(scrapOf(level, THIEF.spill.grade), 1)
    ctx.emit({ type: 'thiefSpilled', scrap, x: enemy.x, z: enemy.z })
    earnScrap(ctx, run, scrap)
  }
  flee.health = Math.min(enemy.health, flee.health)
  if (enemy.mode !== 'chase') return false
  if (event.left % THIEF.turnEvery === 0 || roomTo(ctx, enemy, flee.angle) === 0) {
    flee.angle = fleeAngle(ctx, enemy, flee.angle)
  }
  const { speed } = enemyOf(enemy.id)
  const pace = speed * (distance(enemy, state.player) > THIEF.ahead ? THIEF.slow : 1)
  enemy.moveX = pace * Math.cos(flee.angle)
  enemy.moveZ = pace * Math.sin(flee.angle)
  enemy.facing = flee.angle
  return false
}
