// 솥지기의 싸움(02의 10.2절). 터를 드나드는 것과 처치는 ai/foreman.ts, 기름과 불은 combat/oil.ts가 한다.
import { bossAttackOf, CAULDRON_KEEPER } from '../../data/bosses.ts'
import { angleDelta, angleTo, distance, toRadians } from '../../shared/math.ts'
import { nextFloat } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import { dryOil, spillOil, tickOil } from '../combat/oil.ts'
import type { SimContext } from '../context.ts'
import { insideFrame } from './attacks.ts'
import { begin, passStage, placeHazard, stayGroggy, tickBody, turnPhase } from './bossMoves.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState } from './foremanState.ts'
import { approach, stand } from './steer.ts'

const { ladle: LADLE, pour: POUR, pourAhead: AHEAD, charge: CHARGE } = CAULDRON_KEEPER
const { reach: REACH, aimDegrees: AIM } = CAULDRON_KEEPER
const CHARGE_WINDUP = bossAttackOf('attack.potCharge').windupTicks

const mostOil = ({ phase }: ForemanState): number => POUR.most[phase]

/** 5단계(세계 틱) */
export function thinkKeeper(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  if (stayGroggy(ctx, foreman, enemy)) {
    // 들이받던 힘은 거기서 멎고 기름도 남기지 않는다
    if (foreman.dash) enemy.push.left = 0
    foreman.dash = null
    return
  }
  if (enemy.frozen) return
  tickBody(enemy)
  if (foreman.attack && !advance(ctx, foreman, enemy)) return

  turnPhase(ctx, foreman, enemy)
  if (ctx.state.player.health <= 0) {
    stand(enemy)
    return
  }
  if (enemy.restLeft === 0 && startAttack(ctx, foreman, enemy)) return
  approach(ctx, foreman.target.index, CAULDRON_KEEPER.stopGap)
}

function advance(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): boolean {
  if (foreman.attack !== 'attack.potCharge') return passStage(foreman, enemy)
  if (enemy.mode === 'windup' && enemy.motionTick === CHARGE_WINDUP - CHARGE.leadTicks + 1) {
    leap(foreman, enemy)
  } else followDash(ctx, foreman, enemy)
  const { dash } = foreman
  return passStage(foreman, enemy, { recover: dash?.crashed ? CHARGE.crashTicks : undefined })
}

/** 터의 가장자리에서는 벽에 닿은 것처럼 멈춘다. 담에 난 틈이나 열린 어귀로 뛰쳐나가지 않는다 */
function leap(foreman: ForemanState, enemy: EnemyState): void {
  const { x, z, facing } = enemy
  const step = CHARGE.distance / CHARGE.ticks
  const dx = Math.cos(facing)
  const dz = Math.sin(facing)
  let ticks = 0
  while (ticks < CHARGE.ticks) {
    const to = { x: x + dx * step * (ticks + 1), z: z + dz * step * (ticks + 1) }
    const away = distance(to, foreman)
    if (away > CAULDRON_KEEPER.yardRadius && away > distance(enemy, foreman)) break
    ticks += 1
  }
  enemy.push.x = step * dx
  enemy.push.z = step * dz
  enemy.push.left = ticks
  foreman.dash = { x, z, left: ticks, crashed: ticks < CHARGE.ticks }
}

/** 몸이 나간 만큼 센다. 벽이 먼저 세웠으면 부딪힌 것이다(moveAll이 `push.left`를 0으로 만든다). 멈추면 기름을 남긴다 */
function followDash(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { dash } = foreman
  if (!dash || dash.left === 0) return
  dash.left -= 1
  if (enemy.push.left < dash.left) {
    dash.crashed = true
    dash.left = 0
  }
  if (dash.left > 0) return
  for (const share of CHARGE.spill) {
    const at = {
      x: dash.x + (enemy.x - dash.x) * share,
      z: dash.z + (enemy.z - dash.z) * share,
    }
    spillOil(ctx, at, mostOil(foreman))
  }
}

/** 할 수 있는 공격 가운데 하나를 고르게 뽑는다. 하나도 없으면 다가간다 */
function startAttack(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): boolean {
  const { player, rng } = ctx.state
  if (!insideFrame(player, enemy)) return false
  const gap = distance(enemy, player) - enemy.radius
  const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
  if (off > toRadians(AIM.near)) return false
  const ladle = gap <= REACH.ladle
  const pour = foreman.clock >= (foreman.pourAt ?? 0) && gap <= REACH.pour
  const charge = foreman.phase === 1 && gap <= REACH.charge
  const count = Number(ladle) + Number(pour) + Number(charge)
  if (count === 0) return false
  // 들이받기는 곧게 겨눈 뒤에만 시작한다. 뽑기 전에 기다려야 비율이 쏠리지 않는다
  if (charge && off > toRadians(AIM.charge)) return false

  let draw = Math.floor(nextFloat(rng.ai) * count)
  if (ladle && draw-- === 0) {
    begin(foreman, enemy, 'attack.ladleSlam')
    placeHazard(ctx, foreman, 'attack.ladleSlam', ahead(enemy, 0, LADLE.forward), enemy.facing)
  } else if (pour && draw-- === 0) {
    begin(foreman, enemy, 'attack.oilPour')
    foreman.pourAt = foreman.clock + POUR.everyTicks
    placeHazard(ctx, foreman, 'attack.oilPour', player, 0)
    let front = ahead(enemy, 0, AHEAD.forward)
    if (distance(front, player) < AHEAD.apart) {
      const side = nextFloat(rng.ai) < 0.5 ? AHEAD.aside : -AHEAD.aside
      front = ahead(enemy, toRadians(side), AHEAD.forward)
    }
    placeHazard(ctx, foreman, 'attack.oilPour', front, 0)
  } else {
    begin(foreman, enemy, 'attack.potCharge')
    foreman.dash = null
    placeHazard(ctx, foreman, 'attack.potCharge', enemy, enemy.facing)
  }
  return true
}

const ahead = ({ x, z, facing }: EnemyState, turn: number, away: number): Vec2 => ({
  x: x + away * Math.cos(facing + turn),
  z: z + away * Math.sin(facing + turn),
})

/** 기름 쏟기의 예고 하나가 다 찼다. 맞았는지와 무관하게 자리가 남는다 */
export function pourOil(ctx: SimContext, at: Readonly<Vec2>): void {
  const { boss } = ctx.state
  if (boss) spillOil(ctx, at, mostOil(boss))
}

/** 10단계(세계 틱) */
export function tickKeeper(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  // 쓰러진 플레이어를 두고 시계를 돌리지 않는다. 일어나면 처음부터다
  if (ctx.state.player.health > 0) foreman.clock += 1
  tickOil(ctx, foreman.target, enemy)
}

export function leaveKeeper(ctx: SimContext): void {
  dryOil(ctx)
}
