// 숯어미의 싸움(02의 10.1절). 터를 드나드는 것과 처치는 ai/foreman.ts가 한다.
import { bossAttackOf, CHAR_MOTHER } from '../../data/bosses.ts'
import { MOTHS } from '../../data/moths.ts'
import type { BossAttackId } from '../../shared/ids.ts'
import { angleDelta, angleTo, distance, TAU, toRadians } from '../../shared/math.ts'
import { nextFloat } from '../../shared/rng.ts'
import { endBoil } from '../combat/boil.ts'
import { isHeld, setHeat } from '../combat/heat.ts'
import type { SimContext } from '../context.ts'
import { insideFrame } from './attacks.ts'
import { begin, passStage, placeHazard, stayGroggy, tickBody, turnPhase } from './bossMoves.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState } from './foremanState.ts'
import { spawnEnemy } from './spawn.ts'
import { approach, stand } from './steer.ts'

const { wind: WIND, secondSweep: SECOND, coals: COALS, fuel: FUEL } = CHAR_MOTHER
const INHALE = bossAttackOf('attack.ashWind').windupTicks
/** 첫 들이쉼이 시작되는 시계 */
const FIRST_RISE = WIND.first - INHALE

/** 이 시계에서 다음 들이쉼까지 */
const untilRise = (clock: number): number =>
  clock < FIRST_RISE ? FIRST_RISE - clock : WIND.every - ((clock - FIRST_RISE) % WIND.every)

/** 5단계(세계 틱). 싸우는 동안의 한 틱 */
export function thinkCharMother(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { player } = ctx.state
  const { index } = foreman.target
  if (stayGroggy(ctx, foreman, enemy) || enemy.frozen) return
  tickBody(enemy)
  if (foreman.attack && !advance(ctx, foreman, enemy)) return

  turnPhase(ctx, foreman, enemy)
  const wind = foreman.wind && ctx.state.hazards.get(foreman.wind)
  if (wind) {
    begin(foreman, enemy, 'attack.ashWind')
    enemy.motionTick = wind.elapsed + 1
    return
  }
  if (player.health <= 0) {
    stand(enemy)
    return
  }
  if (enemy.restLeft === 0 && startAttack(ctx, foreman, enemy)) return
  approach(ctx, index, CHAR_MOTHER.stopGap)
}

/** 공격의 구간을 넘긴다. 다 끝났으면 true다 */
function advance(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): boolean {
  const { attack } = foreman
  if (!attack) return true
  const { windupTicks, strikeTicks } = bossAttackOf(attack)
  const twice = attack === 'attack.skirtSweep' && foreman.phase === 1
  // 둘째 쓸기는 예고가 길어 첫 판정 전에 뜬다. 등 뒤를 친다
  if (
    twice &&
    enemy.mode === 'windup' &&
    enemy.motionTick === windupTicks + SECOND.after - SECOND.windupTicks + 1
  ) {
    const facing = angleDelta(0, enemy.facing + Math.PI)
    placeHazard(ctx, foreman, attack, enemy, facing, SECOND.windupTicks)
  }
  return passStage(foreman, enemy, { strike: strikeTicks + (twice ? SECOND.after : 0) })
}

/** 공격 하나를 골라 시작한다. 재바람을 들이쉬기 전에 판정까지 끝나지 않을 것은 시작하지 않는다 */
function startAttack(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): boolean {
  const { player, rng } = ctx.state
  if (!insideFrame(player, enemy)) return false
  const left = untilRise(foreman.clock)
  const again = foreman.phase === 1 ? SECOND.after : 0
  const fits = (attack: BossAttackId, more: number) => {
    const { windupTicks, strikeTicks } = bossAttackOf(attack)
    return windupTicks + more + strikeTicks <= left
  }
  if (!fits('attack.coalToss', 0) || !fits('attack.skirtSweep', again)) return false
  const near = distance(enemy, player) - enemy.radius <= CHAR_MOTHER.sweepReach
  const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
  // 돌아서서 고른다. 공격을 먼저 뽑으면 등 뒤에 붙은 플레이어에게 숯덩이만 던진다
  if (near && off > toRadians(CHAR_MOTHER.aimDegrees)) return false
  if (near && nextFloat(rng.ai) < CHAR_MOTHER.sweepWeight) {
    begin(foreman, enemy, 'attack.skirtSweep')
    placeHazard(ctx, foreman, 'attack.skirtSweep', enemy, enemy.facing)
    return true
  }
  begin(foreman, enemy, 'attack.coalToss')
  const count = COALS.count[foreman.phase]
  const turn = nextFloat(rng.ai) * TAU
  placeHazard(ctx, foreman, 'attack.coalToss', player, 0)
  // 나머지는 플레이어 곁을 둘러싼다
  for (let i = 1; i < count; i++) {
    const angle = turn + (i * TAU) / (count - 1)
    const away = COALS.near + nextFloat(rng.ai) * (COALS.far - COALS.near)
    const x = player.x + away * Math.cos(angle)
    const z = player.z + away * Math.sin(angle)
    placeHazard(ctx, foreman, 'attack.coalToss', { x, z }, 0)
  }
  return true
}

/** 10단계(세계 틱). 싸움의 시계를 돌려 재바람을 들이쉬고, 불고, 땔감 떼를 부른다 */
export function tickWind(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { hazards, player } = ctx.state
  // 쓰러진 플레이어를 두고 더 불지 않는다. 일어나면 처음부터다
  if (player.health <= 0) return
  foreman.clock += 1
  const { clock } = foreman
  const { x, z } = enemy
  const wind = foreman.wind && hazards.get(foreman.wind)
  if (wind) {
    wind.elapsed += 1
    if (wind.elapsed >= wind.total) {
      if (foreman.wind) hazards.release(foreman.wind.index)
      foreman.wind = null
      // 맞아 멈칫한 몸도 부는 틱에 맞춘다
      if (foreman.attack === 'attack.ashWind') enemy.motionTick = enemy.motionTicks
      foreman.windPending = true
      ctx.emit({ type: 'ashWindBlown', deferred: isHeld(ctx), x, z })
    }
  }
  if (clock >= FIRST_RISE && (clock - FIRST_RISE) % WIND.every === 0) {
    foreman.wind = placeHazard(ctx, foreman, 'attack.ashWind', foreman, 0)
    ctx.emit({ type: 'ashWindRising', ticks: INHALE, x, z })
  }
  if (clock > WIND.first && (clock - WIND.first) % WIND.every === FUEL.after) {
    callFuel(ctx, foreman)
  }
}

/** 12단계. 분 재바람이 열기를 꺼뜨린다. 담금을 들어 올리는 동안에는 꽂거나 취소될 때까지 기다린다 */
export function settleWind(ctx: SimContext, foreman: ForemanState): void {
  if (!foreman.windPending || isHeld(ctx)) return
  foreman.windPending = false
  const { player } = ctx.state
  const { heat, x, z } = player
  endBoil(ctx, 'ashWind')
  setHeat(ctx, 0)
  player.heatDebt = 0
  ctx.emit({ type: 'heatBlownOut', heat, x, z })
}

/** 플레이어 뒤쪽의 가장자리에서 떼 하나가 들어온다. 산 떼가 많거나 칸이 없으면 이번에는 쉰다 */
function callFuel(ctx: SimContext, foreman: ForemanState): void {
  const { state } = ctx
  foreman.swarms = foreman.swarms.filter((each) => state.enemies.get(each))
  if (foreman.swarms.length >= FUEL.most) return
  const angle = angleTo(foreman, state.player) + (nextFloat(state.rng.ai) - 0.5) * (Math.PI / 2)
  const away = CHAR_MOTHER.yardRadius - MOTHS.swarmRadius
  const index = spawnEnemy(ctx, {
    id: 'enemy.sootMoths',
    x: foreman.x + away * Math.cos(angle),
    z: foreman.z + away * Math.sin(angle),
    ...{ medium: CHAR_MOTHER.medium, level: foreman.level, aware: true, passive: false },
    ...{ count: foreman.swarmsSent === 0 ? FUEL.first : MOTHS.perSwarm, fuel: true },
  })
  if (index < 0) return
  foreman.swarmsSent += 1
  foreman.swarms.push({ index, gen: state.enemies.items[index].gen })
}
