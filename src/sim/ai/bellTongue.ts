// 종의 혀의 싸움(02의 10.4절). 1막은 종의 아가리에서 세 방향으로 흔들리는 추이고, 생명이 다하면 추가 종 안으로 물러나 2막이다.
// 종판과 식히러 오는 파도는 ai/bellPlates.ts, 터를 드나드는 것은 ai/foreman.ts, 엔딩은 sim/ending.ts에 있다.
import { enemyDamage } from '../../data/balance.ts'
import { BELL_TONGUE } from '../../data/bellTongue.ts'
import { bossAttackOf } from '../../data/bosses.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { angleDelta, angleTo, distance, toRadians, turnToward } from '../../shared/math.ts'
import { nextFloat, nextInt } from '../../shared/rng.ts'
import type { Shape, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { startEnding } from '../ending.ts'
import { hitPlayer } from '../player/hurt.ts'
import { overlapsShape } from '../world/shapes.ts'
import { enterMode, startEnemyMotion } from './attacks.ts'
import { dismissCoolers, isBellWhite, openPlates, tickPlates } from './bellPlates.ts'
import { begin, dropAttack, placeHazard, stayGroggy, tickBody } from './bossMoves.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState, TongueState } from './foremanState.ts'
import { rolledOut } from './hazards.ts'

const PENDULUM = bossAttackOf('attack.pendulum')
const RETURN = bossAttackOf('attack.pendulumReturn')
const SLAM = bossAttackOf('attack.tongueSlam')
const LANE = PENDULUM.shape as Extract<Shape, { kind: 'lane' }>
/** 아가리에서 띠의 끝까지. 띠의 가운데가 아가리다 */
const REACH = LANE.length / 2
/** 돌아보는 빠르기(라디안/틱). 끝에서 되돌이를 예고하는 동안 다 돈다 */
const TURN = toRadians(5)

const spotOn = ({ hang }: TongueState, angle: number, out: number): Vec2 => ({
  x: hang.x + out * Math.cos(angle),
  z: hang.z + out * Math.sin(angle),
})

function enterStage(tongue: TongueState, stage: TongueState['stage'], ticks: number): void {
  tongue.stage = stage
  tongue.tick = 0
  tongue.ticks = ticks
  tongue.from = tongue.out
  tongue.slams = false
}

/** 추를 띠 위의 제자리에 놓는다. 벽과 종판을 넘어 지나간다 */
function hangBody({ world }: SimContext, tongue: TongueState, enemy: EnemyState): void {
  const { x, z } = spotOn(tongue, tongue.along, tongue.out)
  enemy.x = x
  enemy.z = z
  enemy.y = world.land?.heightAt(x, z) ?? 0
}

/** 터에 설 때. 2막에서 쓰러졌던 회차면 추는 이미 종 안에 있다 */
export function standTongue(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const poi = ctx.world.land?.layout.pois.find(({ id }) => id === foreman.poi)
  if (!poi) return
  const { facing, at } = poi
  const { hang } = BELL_TONGUE
  const tongue: TongueState = {
    ...{ stage: 'still', tick: 0, ticks: BELL_TONGUE.firstRestTicks },
    hang: { x: at.x + hang * Math.cos(facing), z: at.z + hang * Math.sin(facing) },
    ...{ south: facing, along: facing, out: 0, from: 0, lane: facing, back: false, hazard: null },
    ...{ met: 'none', chain: false, slams: false, plates: [], hint: null, coolers: [] },
    ...{ waves: 0, waveAt: 0, swingAt: 0 },
  }
  foreman.tongue = tongue
  hangBody(ctx, tongue, enemy)
  enemy.facing = facing
  enemy.homeX = enemy.x
  enemy.homeZ = enemy.z
  enemy.px = enemy.x
  enemy.py = enemy.y
  enemy.pz = enemy.z
  enemy.pfacing = facing
  if (!ctx.state.run?.tongueAct) return
  foreman.phase = 1
  enemy.health = 1
  enemy.hidden = true
}

/** 싸움이 열린 틱. 2막부터 다시 하는 싸움이면 종판을 처음부터 연다 */
export function startTongue(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { tongue } = foreman
  if (tongue && foreman.phase === 1) openAct(ctx, foreman, tongue, enemy)
}

function openAct(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  enemy: EnemyState,
): void {
  const { x, z } = enemy
  foreman.phase = 1
  // 칸이 산 것으로 남을 만큼만 둔다. 막대에는 종의 열기가 뜬다
  enemy.health = 1
  enemy.hidden = true
  if (ctx.state.run) ctx.state.run.tongueAct = true
  openPlates(ctx, foreman, tongue)
  ctx.emit({ type: 'bossPhase', boss: foreman.boss, phase: 1, x, z })
}

/** 5단계(세계 틱). 그로기와 몸의 시계 */
export function thinkTongue(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { tongue } = foreman
  if (!tongue) return
  const wasDown = enemy.mode === 'disabled'
  if (stayGroggy(ctx, foreman, enemy)) {
    // 사슬이 늘어진 자리에 그대로 눕는다. 일어나면 거기서부터 돌아간다
    tongue.hazard = null
    tongue.chain = false
    enterStage(tongue, 'still', BELL_TONGUE.firstRestTicks)
    return
  }
  if (wasDown) startEnemyMotion(enemy, 'idle', 0)
  if (!enemy.frozen) tickBody(enemy)
}

/** 10단계(세계 틱). 흔들림을 1틱 돌린다. 몸이 히트스톱으로 멈추면 함께 멈춘다 */
export function tickTongue(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { tongue } = foreman
  // 쓰러진 플레이어를 두고 더 흔들리지 않는다
  if (!tongue || ctx.state.player.health <= 0) return
  if (enemy.frozen || enemy.mode === 'disabled') return
  foreman.clock += 1
  tongue.tick += 1
  if (foreman.phase === 1) tickPlates(ctx, foreman, tongue)
  switch (tongue.stage) {
    case 'still':
      hold(ctx, foreman, tongue, enemy)
      break
    case 'windup':
      windUp(ctx, foreman, tongue, enemy)
      break
    case 'sweep':
      sweep(ctx, foreman, tongue, enemy)
      break
    case 'withdraw':
      tongue.out = tongue.from * (1 - smooth(tongue.tick / tongue.ticks))
      if (tongue.tick >= tongue.ticks) {
        tongue.out = 0
        enterStage(tongue, 'still', 0)
        startEnemyMotion(enemy, 'idle', 0)
      }
  }
  hangBody(ctx, tongue, enemy)
}

const smooth = (t: number): number => t * t * (3 - 2 * t)

/** 아가리나 끝에 멈춰 있다. 끝에 멈춘 동안이 때릴 틈이다 */
function hold(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  enemy: EnemyState,
): void {
  const { tick, ticks, out } = tongue
  if (foreman.phase === 1) {
    if (out > 0) {
      if (tick >= ticks) withdraw(tongue, enemy, BELL_TONGUE.withdrawTicks)
    } else if (foreman.clock >= tongue.swingAt) {
      tongue.swingAt += BELL_TONGUE.pendulumEvery
      startSwing(ctx, foreman, tongue, enemy, pickLane(ctx, tongue), false)
    }
    return
  }
  if (ticks === BELL_TONGUE.stopTicks) pound(ctx, foreman, tongue, enemy)
  if (tick < ticks) return
  if (out === 0) {
    tongue.chain = enemy.health01 <= BELL_TONGUE.chainAt
    startSwing(ctx, foreman, tongue, enemy, pickLane(ctx, tongue), false)
  } else if (tongue.chain) {
    tongue.chain = false
    startSwing(ctx, foreman, tongue, enemy, pickLane(ctx, tongue, tongue.along), false)
  } else startSwing(ctx, foreman, tongue, enemy, tongue.along, true)
}

/** 멈춘 동안의 추 찍기. 곁에 플레이어가 있으면 한 번이다 */
function pound(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  enemy: EnemyState,
): void {
  const { at, reach } = BELL_TONGUE.slam
  const { tick } = tongue
  const { strikeTicks, recoverTicks, windupTicks } = SLAM
  if (tick === at - windupTicks + 1) {
    if (distance(ctx.state.player, enemy) > reach) return
    tongue.slams = true
    begin(foreman, enemy, SLAM.id)
    placeHazard(ctx, foreman, SLAM.id, enemy, enemy.facing)
  } else if (!tongue.slams) return
  else if (tick === at) {
    enterMode(enemy, 'strike')
    startEnemyMotion(enemy, `${SLAM.id}.strike`, strikeTicks)
  } else if (tick === at + strikeTicks) {
    enterMode(enemy, 'recover')
    startEnemyMotion(enemy, `${SLAM.id}.recover`, recoverTicks)
  } else if (tick === at + strikeTicks + recoverTicks) {
    foreman.attack = null
    enterMode(enemy, 'chase')
    startEnemyMotion(enemy, 'idle', 0)
  }
}

/** 세 방향 가운데 하나. 플레이어 쪽을 더 자주 고른다. `except`는 방금 친 방향이다 */
function pickLane({ state }: SimContext, tongue: TongueState, except?: number): number {
  const { ai } = state.rng
  const lanes = BELL_TONGUE.lanes
    .map((degrees) => tongue.south + toRadians(degrees))
    .filter((lane) => except === undefined || Math.abs(angleDelta(lane, except)) > 0.01)
  const toward = angleTo(tongue.hang, state.player)
  const aims = nextFloat(ai) < BELL_TONGUE.toPlayer
  const any = lanes[nextInt(ai, lanes.length)]
  if (!aims) return any
  return lanes.reduce((best, lane) =>
    Math.abs(angleDelta(lane, toward)) < Math.abs(angleDelta(best, toward)) ? lane : best,
  )
}

function startSwing(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  enemy: EnemyState,
  lane: number,
  back: boolean,
): void {
  const { id, windupTicks } = back ? RETURN : PENDULUM
  tongue.lane = lane
  tongue.back = back
  tongue.met = 'none'
  begin(foreman, enemy, id)
  enterStage(tongue, 'windup', windupTicks)
  // 띠는 추가 떠나는 쪽의 끝에서 가는 쪽으로 놓는다
  const from = spotOn(tongue, lane, back ? REACH : -REACH)
  const facing = back ? lane + Math.PI : lane
  tongue.hazard = placeHazard(ctx, foreman, id, from, facing)
}

const wayOf = ({ lane, back }: TongueState): number => (back ? lane + Math.PI : lane)

/** 예고. 바깥에서 새 방향을 칠 때는 그동안 온 길로 아가리까지 끌려 돌아온다. 돌아오는 추는 해가 없다 */
function windUp(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  enemy: EnemyState,
): void {
  const { tick, ticks, back, from } = tongue
  enemy.facing = turnToward(enemy.facing, wayOf(tongue), TURN)
  if (!back) tongue.out = from * (1 - smooth(Math.min(tick / (0.8 * ticks), 1)))
  const hazard = tongue.hazard && ctx.state.hazards.get(tongue.hazard)
  if (hazard) hazard.elapsed = Math.min(tick, hazard.total - 1)
  if (tick < ticks) return
  if (tongue.hazard && hazard) ctx.state.hazards.release(tongue.hazard.index)
  if (!back) tongue.along = tongue.lane
  const { id, strikeTicks } = back ? RETURN : PENDULUM
  enterStage(tongue, 'sweep', strikeTicks)
  enterMode(enemy, 'strike')
  startEnemyMotion(enemy, `${id}.strike`, strikeTicks)
  foreman.attack = id
  const { x, z } = spotOn(tongue, tongue.along, tongue.out)
  ctx.emit({ type: 'pendulumSwung', back, facing: wayOf(tongue), ticks: strikeTicks, x, z })
}

/** 추가 띠를 쓸고 지나간다. 지나는 때에 띠의 폭 안에 있으면 맞는다. 끝에 닿으면 멎는다 */
function sweep(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  enemy: EnemyState,
): void {
  const { tick, ticks, back, from, lane } = tongue
  const before = tongue.out
  const part = smooth(tick / ticks)
  tongue.out = back ? from * (1 - part) : REACH * part
  enemy.facing = turnToward(enemy.facing, wayOf(tongue), TURN)
  if (tongue.met === 'none') meet(ctx, foreman, tongue, enemy, before, tongue.out)
  if (tick < ticks) return
  tongue.out = back ? 0 : REACH
  const def = back ? RETURN : PENDULUM
  const { x, z } = spotOn(tongue, lane, back ? REACH : -REACH)
  const hazard = tongue.hazard ?? { index: 0, gen: 0 }
  tongue.hazard = null
  foreman.attack = null
  ctx.emit({
    ...{ type: 'attackStruck', hazard, attack: def.id, shape: LANE, x, z },
    ...{ facing: wayOf(tongue), ground: def.ground, hit: tongue.met === 'hit' },
  })
  const { hangTicks, briefTicks, stopTicks } = BELL_TONGUE
  const brief = tongue.chain || foreman.phase === 1
  enterStage(tongue, 'still', back ? hangTicks : brief ? briefTicks : stopTicks)
  enterMode(enemy, 'recover')
  startEnemyMotion(enemy, `${def.id}.recover`, tongue.ticks)
}

/**
 * 이번 틱에 추가 지난 구간과 플레이어가 겹치면 한 번 묻는다. 아가리 뒤쪽의 띠도 같은 때에 맞는다.
 * 예고한 띠 가운데 안전한 곳이 따로 있지 않게 한다
 */
function meet(
  ctx: SimContext,
  foreman: ForemanState,
  tongue: TongueState,
  { radius }: EnemyState,
  before: number,
  now: number,
): void {
  const { player } = ctx.state
  const low = Math.max(Math.min(before, now) - radius, 0)
  const length = Math.min(Math.max(before, now) + radius, REACH) - low
  const shape: Shape = { kind: 'lane', length, width: LANE.width }
  const touches = [tongue.lane, tongue.lane + Math.PI].some((facing) => {
    const { x, z } = spotOn(tongue, facing, low)
    return (
      overlapsShape(shape, x, z, facing, player.x, player.z, PLAYER_RADIUS) ||
      rolledOut(player, { shape, x, z, facing })
    )
  })
  if (!touches) return
  const { id, damageMul, ground } = tongue.back ? RETURN : PENDULUM
  const { level, target } = foreman
  const damage = enemyDamage(level) * damageMul
  const blow = { damage, level, facing: wayOf(tongue), ground, by: { ...target }, attack: id }
  tongue.met = hitPlayer(ctx, blow) === 'hit' ? 'hit' : 'missed'
}

function withdraw(tongue: TongueState, enemy: EnemyState, ticks: number): void {
  enterStage(tongue, 'withdraw', ticks)
  enterMode(enemy, 'recover')
  startEnemyMotion(enemy, 'withdraw', ticks)
}

/** 12단계. 2막에서 종이 백열에 닿으면 엔딩을 연다 */
export function settleTongue(ctx: SimContext, foreman: ForemanState): void {
  if (isTongueSpent(ctx, foreman)) startEnding(ctx, foreman)
}

/** 2막에서 종판이 모두 찼다. 함께 쓰러졌으면 아직이다 */
export const isTongueSpent = (
  { state: { player } }: SimContext,
  { tongue, fighting, phase }: ForemanState,
): boolean => !!tongue && fighting && phase === 1 && isBellWhite(tongue) && player.health > 0

/** 13단계. 종의 혀는 죽지 않는다. 1막의 생명이 다하면 추가 종 안으로 물러나 2막이다 */
export function outliveTongue(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { tongue, fighting, phase } = foreman
  if (!tongue || !fighting || phase === 1) {
    // 싸움이 열리기 전과 2막에는 다치지 않는다. 디버그의 `kill`이 닿아도 터가 빈 칸을 가리키지 않게 한다
    enemy.health = phase === 1 ? 1 : enemy.healthMax
    return
  }
  dropAttack(ctx, foreman)
  tongue.hazard = null
  tongue.chain = false
  for (const status of enemy.statuses) {
    status.left = 0
    status.power = 0
  }
  enemy.freezeTicks = 0
  openAct(ctx, foreman, tongue, enemy)
  withdraw(tongue, enemy, BELL_TONGUE.withdrawTicks)
}

/** 되돌릴 때 식히러 온 적을 거둔다 */
export function leaveTongue(ctx: SimContext): void {
  const { boss } = ctx.state
  if (boss?.tongue) dismissCoolers(ctx, boss.tongue)
}
