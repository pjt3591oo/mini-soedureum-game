// 공격의 시작과 끊김(01의 8.6·9.2절, 06의 10.4·10.5절).

import type { AttackDef } from '../../data/enemies.ts'
import { AI, ATTACKS, attackOf, enemyOf, TOKENS } from '../../data/enemies.ts'
import { angleDelta, angleTo, toRadians } from '../../shared/math.ts'
import { nextFloat } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { SimState } from '../state.ts'
import { canGo, castWalls } from '../world/collide.ts'
import type { SimWorld } from '../world/world.ts'
import type { EnemyMode, EnemyState } from './enemyState.ts'
import { cancelHazard, startHazard } from './hazards.ts'
import { releaseToken } from './spawn.ts'

export function enterMode(enemy: EnemyState, mode: EnemyMode): void {
  enemy.mode = mode
  enemy.modeTicks = 0
}

/** 이 틱이 첫 틱(1)인 동작을 시작한다 */
export function startEnemyMotion(enemy: EnemyState, motion: string, ticks: number): void {
  enemy.motion = motion
  enemy.motionTick = 1
  enemy.motionTicks = ticks
}

/** 공격 판정과 돌진의 길을 재는 원의 반경(m). 몸보다 작아 벽에 붙어 선 적도 앞이 막히지 않는다 */
const SIGHT = { near: 0.05, travel: 0.3 } as const

/** 이 종류의 공격 토큰이 모두 몇 개인가. 도편수가 싸우는 동안 근접 하나를 비워 둔다(06의 10.4절) */
export const tokenLimit = ({ boss }: SimState, kind: keyof typeof TOKENS): number =>
  TOKENS[kind] - (kind === 'melee' && boss?.fighting ? 1 : 0)

/** 두 자리 사이를 벽이 막는가. 적의 공격은 벽을 넘지 못한다 */
export const wallBetween = (
  world: SimWorld,
  from: Readonly<Vec2>,
  to: Readonly<Vec2>,
  radius: number = SIGHT.near,
): boolean => castWalls(world, from.x, from.z, to.x - from.x, to.z - from.z, radius) < 1

/** 플레이어를 원점으로 한 직사각형(m) */
interface FrameBox {
  readonly side: number
  readonly up: number
  readonly down: number
}
/** 기본 카메라(20 m)로 보이는 자리. 여기서만 공격을 시작한다 */
const SEEN: FrameBox = { side: 10, up: 11, down: 6.5 }
/** 카메라를 멀리 두면(28 m) 보이는 자리. 여기서는 적을 치우거나 옮기지 않는다 */
const WIDE: FrameBox = { side: 13, up: 12, down: 8 }

function insideBox(
  player: Readonly<Vec2>,
  at: Readonly<Vec2>,
  { side, up, down }: FrameBox,
): boolean {
  const dx = at.x - player.x
  const dz = at.z - player.z
  const across = (dx + dz) * Math.SQRT1_2
  const ahead = (dx - dz) * Math.SQRT1_2
  return Math.abs(across) <= side && ahead >= -down && ahead <= up
}
/** 화면 안쪽(01의 4.6절). 카메라를 보지 않는다 */
export const insideFrame = (player: Readonly<Vec2>, at: Readonly<Vec2>): boolean =>
  insideBox(player, at, SEEN)
/** 넓은 화면 안쪽. 무리를 재우고 막힌 적을 옮기는 일과 지점의 발견이 쓴다 */
export const insideWideFrame = (player: Readonly<Vec2>, at: Readonly<Vec2>): boolean =>
  insideBox(player, at, WIDE)

const options: AttackDef[] = []

/** 원형의 공격과, 끄는 정예의 사슬 */
const withChain = new Map<string, readonly AttackDef[]>()
function attacksOf({ id, elite, elite2 }: EnemyState): readonly AttackDef[] {
  const { attacks } = enemyOf(id)
  if (elite !== 'elite.pulling' && elite2 !== 'elite.pulling') return attacks
  const found = withChain.get(id) ?? [...attacks, ATTACKS['attack.chainPull']]
  withChain.set(id, found)
  return found
}

/**
 * 조건이 맞으면 토큰을 얻고 예고를 시작한다. 시작했으면 true다.
 * `at`은 플레이어 대신 노리는 자리(미끼)다. 조건을 모두 본 뒤에 공격을 뽑으므로, 기다린다고 비율이 한쪽으로 쏠리지 않는다.
 */
export function tryAttack(ctx: SimContext, index: number, at?: Readonly<Vec2>): boolean {
  const { state, world } = ctx
  const { player, tokens, hazards, rng } = state
  const enemy = state.enemies.items[index]
  if (enemy.restLeft > 0 || player.health <= 0 || !insideFrame(player, enemy)) return false

  const aim = at ?? player
  const gap = Math.hypot(aim.x - enemy.x, aim.z - enemy.z) - enemy.radius
  options.length = 0
  let total = 0
  let travels = false
  for (const attack of attacksOf(enemy)) {
    const { min, max, weight } = attack.pick
    if (gap < min || gap > max) continue
    if (attack.token !== 'none' && tokens[attack.token] >= tokenLimit(state, attack.token)) continue
    options.push(attack)
    total += weight
    if (attack.travel) travels = true
  }
  if (options.length === 0) return false

  const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, aim)))
  if (off > toRadians(travels ? AI.aimDegrees.travel : AI.aimDegrees.near)) return false
  for (const hazard of hazards.items) {
    if (!hazard.alive) continue
    const left = hazard.total - hazard.elapsed
    for (const { windupTicks } of options) {
      if (Math.abs(left - windupTicks) < AI.strikeGapTicks) return false
    }
  }
  // 휘두름은 물과 낮은 절벽을 넘지만 돌진하는 몸은 넘지 못한다
  const blocked = travels
    ? !canGo(world, enemy.x, enemy.z, aim.x - enemy.x, aim.z - enemy.z, SIGHT.travel, true)
    : wallBetween(world, enemy, aim)
  if (blocked) return false

  let draw = nextFloat(rng.ai) * total
  let chosen = options[options.length - 1]
  for (const attack of options) {
    draw -= attack.pick.weight
    if (draw < 0) {
      chosen = attack
      break
    }
  }
  return beginAttack(ctx, index, chosen, aim)
}

/** 예고를 놓고 자세를 시작한다. 토큰이 남았는지는 부르는 쪽이 본다. 이어지는 공격은 쥔 토큰을 그대로 쓴다 */
export function beginAttack(
  ctx: SimContext,
  index: number,
  chosen: AttackDef,
  aim: Readonly<Vec2>,
): boolean {
  const { tokens } = ctx.state
  const enemy = ctx.state.enemies.items[index]
  const hazard = startHazard(ctx, index, chosen.id, aim)
  if (!hazard) return false
  if (chosen.token !== 'none' && !enemy.token) {
    tokens[chosen.token] += 1
    enemy.token = chosen.token
  }
  enemy.hazard = hazard
  enemy.attack = chosen.id
  enemy.missed = true
  enemy.moveX = 0
  enemy.moveZ = 0
  enterMode(enemy, 'windup')
  startEnemyMotion(enemy, `${chosen.id}.windup`, chosen.windupTicks)
  if (chosen.projectile) {
    const { gen, x, z } = enemy
    const { id, windupTicks } = chosen
    ctx.emit({ type: 'shotReady', target: { index, gen }, attack: id, ticks: windupTicks, x, z })
  }
  return true
}

/** 하던 공격을 끊는다. 예고를 지우고 토큰을 돌려준다. 공격하고 있지 않았으면 아무 일도 없다 */
export function interruptAttack(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  if (!enemy.attack) return
  const rest = enemy.mode === 'windup' ? AI.interruptedRestTicks : attackOf(enemy.attack).restTicks
  enemy.restLeft = Math.max(enemy.restLeft, rest)
  endAttack(ctx, index)
}

export function endAttack(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  cancelHazard(ctx, enemy.hazard)
  enemy.hazard = null
  enemy.attack = null
  releaseToken(ctx, index)
}
