// 전투 방의 파도(06의 17.3절).

import { MEDIUM_IDS } from '../../data/mediums.ts'
import { waveMembers } from '../../data/waves.ts'
import { TAU } from '../../shared/math.ts'
import { nextFloat, nextInt } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import { spawnEnemy } from '../ai/spawn.ts'
import type { SimContext } from '../context.ts'

const TRIES = 40
/** 함께 나오는 적 사이의 거리(m) */
const SPACING = 1.6

/** 적이 모두 죽으면 쉬고, 다 쉬면 다음 무리를 부른다 */
export function tickWaves(ctx: SimContext): void {
  const { state, world } = ctx
  const { wave, enemies, player } = state
  if (!wave || !world.arena || player.health <= 0) return
  wave.left = 0
  for (const enemy of enemies.items) if (enemy.alive) wave.left += 1
  if (wave.held) return

  if (wave.phase === 'fight') {
    if (wave.left > 0) return
    ctx.emit({ type: 'waveCleared', wave: wave.number })
    wave.number += 1
    const { sizes } = world.arena
    wave.size = sizes[wave.number % sizes.length].id
    wave.phase = 'rest'
    wave.restLeft = world.arena.restTicks
    return
  }
  wave.restLeft -= 1
  if (wave.restLeft <= 0) startWave(ctx)
}

function startWave(ctx: SimContext): void {
  const { state, world } = ctx
  const { wave } = state
  if (!wave || !world.arena) return
  const { ai } = state.rng
  const { sizes, fixedCount } = world.arena
  const { min, max } = sizes[wave.number % sizes.length]
  const count = fixedCount ?? min + nextInt(ai, max - min + 1)
  const spots: Vec2[] = []
  for (const id of waveMembers(count)) {
    const at = pickSpot(ctx, spots)
    spots.push(at)
    const medium = MEDIUM_IDS[nextInt(ai, MEDIUM_IDS.length)]
    spawnEnemy(ctx, { id, ...at, medium, level: 1, aware: true, passive: false })
  }
  wave.phase = 'fight'
  wave.restLeft = 0
  wave.left = spots.length
  wave.total = spots.length
  ctx.emit({ type: 'waveStarted', wave: wave.number, size: wave.size, count: spots.length })
}

/** 플레이어에게서 떨어지고 벽과 서로에게 겹치지 않는 자리. 끝내 없으면 플레이어에게서 가장 먼 후보를 쓴다 */
function pickSpot({ state, world }: SimContext, taken: readonly Vec2[]): Vec2 {
  const { arena } = world
  if (!arena) throw new Error('전투 방이 아니다')
  const { player, rng } = state
  const { min, max } = arena.spawnDistance
  const reach = arena.size / 2 - 1
  let far = { x: arena.center.x, z: arena.center.z }
  let farthest = -1
  for (let i = 0; i < TRIES; i++) {
    const angle = nextFloat(rng.ai) * TAU
    const away = min + nextFloat(rng.ai) * (max - min)
    const at = { x: player.x + away * Math.cos(angle), z: player.z + away * Math.sin(angle) }
    const inside =
      Math.abs(at.x - arena.center.x) <= reach && Math.abs(at.z - arena.center.z) <= reach
    if (inside && world.walk.clearanceAt(at.x, at.z) > 0) {
      if (taken.every((each) => Math.hypot(each.x - at.x, each.z - at.z) >= SPACING)) return at
      if (away > farthest) {
        far = at
        farthest = away
      }
    }
  }
  return far
}
