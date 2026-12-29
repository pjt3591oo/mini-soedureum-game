import { AI, attackOf, enemyOf, isElite, WAKE_TICKS } from '../../data/enemies.ts'
import { PACK } from '../../data/packs.ts'
import { STATUS_IDS } from '../../shared/ids.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import {
  endAttack,
  enterMode,
  insideWideFrame,
  interruptAttack,
  startEnemyMotion,
  tokenLimit,
  tryAttack,
} from '../ai/attacks.ts'
import { seekPlate } from '../ai/bellPlates.ts'
import { crashCart, poseThief, readKindlers } from '../ai/deepFoes.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { thinkForeman } from '../ai/foreman.ts'
import {
  chainSledge,
  gait,
  joinThrust,
  landHoppers,
  readLurkers,
  roam,
  tickWindup,
} from '../ai/regionFoes.ts'
import { approach, circle, keepRange, stand, surveyCrowd, walkTo, wander } from '../ai/steer.ts'
import { chainSlam, drift, isRising, readStreet, tickSweep, turnHand } from '../ai/streetFoes.ts'
import { isPosted, shareAlarm } from '../ai/wake.ts'
import { seekStake } from '../combat/stake.ts'
import { hasStatus, isDisabled } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { seekCart } from '../events/siege.ts'
import { placeBody } from '../world/collide.ts'
import { landHere } from '../world/land.ts'

/** 이 틱에 공격하거나 다가가려는 적의 번호와 플레이어까지의 거리 */
const seekers: { index: number; away: number; elite: boolean }[] = []

/**
 * 5단계(세계 틱). 감지, 상태 전이, 공격 토큰, 바라는 속도(06의 10.3절).
 * 먼저 모두의 시계를 돌리고, 손이 빈 적을 가까운 순으로 세워 토큰을 나눈다. 정예가 먼저 받는다.
 */
export function thinkEnemies(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  const { items } = enemies
  seekers.length = 0
  readKindlers(ctx)
  landHoppers(ctx)
  readStreet(ctx)
  readLurkers(ctx)
  const here = landHere(ctx.state)
  if (here) shareAlarm(ctx, here)
  // 도편수도 둘레의 자리를 읽는다. 지난 틱이나 먼저 돌던 다른 sim의 것이 남아 있으면 재생이 어긋난다
  if (ctx.state.boss) surveyCrowd(ctx)
  thinkForeman(ctx)
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    if (!enemy.isTarget || enemy.dormant || enemyOf(enemy.id).boss) continue
    if (!advance(ctx, index)) continue
    // 도둑이 갈 곳은 들판의 사건이 정한다
    if (enemy.id === 'enemy.scrapThief') {
      poseThief(enemy)
      continue
    }
    // 종을 식히러 온 적은 종판에 닿거나 맞을 때까지 플레이어를 보지 않는다
    if (enemy.fuel && seekPlate(ctx, index)) continue
    // 수레를 노리는 적도 맞을 때까지 그렇다
    if (enemy.sieger && seekCart(ctx, index)) continue
    seekers.push({ index, away: distance(player, enemy), elite: isElite(enemy) })
  }
  if (seekers.length === 0) return
  seekers.sort((a, b) => Number(b.elite) - Number(a.elite) || a.away - b.away || a.index - b.index)
  surveyCrowd(ctx)
  let approaching = 0
  for (let rank = 0; rank < seekers.length; rank++) {
    const { index, away } = seekers[rank]
    const enemy = items[index]
    // 곁의 병사를 따라 이미 내지르기 시작했다
    if (enemy.attack || seekStake(ctx, index)) continue
    if (tryAttack(ctx, index)) {
      joinThrust(ctx, index)
      continue
    }
    if (turnHand(ctx, index)) {
      settleMode(enemy, 'circle')
      continue
    }
    const { attacks, keep } = enemyOf(enemy.id)
    if (keep) {
      settleMode(enemy, 'circle')
      keepRange(ctx, index, keep)
      continue
    }
    // 부싯돌이는 차례를 기다리지 않고 달려든다
    if (enemy.id === 'enemy.sparker' && player.health > 0) {
      settleMode(enemy, 'chase')
      approach(ctx, index, attacks[0].pick.max - 0.25)
      continue
    }
    if (roam(ctx, index)) {
      settleMode(enemy, 'circle')
      continue
    }
    const gap = away - enemy.radius
    const free = tokenLimit(ctx.state, 'melee') - ctx.state.tokens.melee
    const eager = enemy.restLeft === 0 && player.health > 0
    // 토큰을 곧 얻을 만큼만 다가가고 나머지는 둘러선다. 경계에서 오락가락하지 않게 나가는 문턱은 넓다
    const far = gap > AI.circle.max + (enemy.mode === 'circle' ? 0.6 : 0)
    if (eager && free > 0 && approaching < free + AI.spareApproachers) {
      approaching += 1
      settleMode(enemy, 'chase')
      let reach = 0
      for (const { pick } of attacks) reach = Math.max(reach, pick.max)
      approach(ctx, index, reach - 0.25)
    } else if (far) {
      settleMode(enemy, 'chase')
      approach(ctx, index, AI.circle.max)
    } else {
      settleMode(enemy, 'circle')
      const front = rank < AI.frontRow.count && !attacks.some(({ travel }) => travel)
      circle(ctx, index, front ? AI.frontRow.distance : AI.circle.max)
    }
    gait(ctx, index)
    drift(ctx, index)
  }
}

function settleMode(enemy: EnemyState, mode: 'chase' | 'circle'): void {
  if (enemy.mode !== mode) enterMode(enemy, mode)
}

/** 시계를 1틱 돌리고 끝난 상태를 넘긴다. 이 틱에 공격하거나 움직일 곳을 골라야 하면 true다 */
function advance(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  // 끊김은 히트스톱을 기다리지 않는다. 멈춘 동안 예고와 토큰이 남으면 안 된다
  if (stayDisabled(ctx, index)) return false
  if (enemy.frozen) return false
  if (enemy.restLeft > 0) enemy.restLeft -= 1
  enemy.modeTicks += 1
  enemy.motionTick += 1

  if (enemy.mode === 'windup') {
    leap(ctx, enemy)
    tickWindup(ctx, index)
    tickSweep(enemy)
  } else if (crashCart(ctx, index)) return false
  if (isRising(enemy)) return false
  switch (enemy.mode) {
    case 'windup':
    case 'strike':
    case 'recover':
      if (enemy.motionTick <= enemy.motionTicks || !finishStage(ctx, index)) return false
      break
    case 'wake':
      if (enemy.modeTicks < WAKE_TICKS) return false
      enterMode(enemy, 'idle')
      break
    case 'disabled':
      enterMode(enemy, 'idle')
      break
  }
  // 도둑은 알아채고 쫓는 일이 없다. 손이 비면 늘 `chase`다
  if (enemy.id === 'enemy.scrapThief' && !enemy.passive) {
    enemy.aware = true
    if (enemy.mode !== 'chase') enterMode(enemy, 'chase')
    return true
  }
  if (enemy.passive) {
    stand(enemy)
    return false
  }
  return seesPlayer(ctx, index)
}

/** 돌진은 예고가 다 차기 조금 전에 뛴다. 판정하는 틱에 몸이 플레이어에게 닿게 한다 */
function leap(ctx: SimContext, enemy: EnemyState): void {
  if (!enemy.attack) return
  const { travel, lob } = attackOf(enemy.attack)
  if (!travel || enemy.motionTick !== enemy.motionTicks - travel.leadTicks + 1) return
  // 뛰어 내려찍는 몸은 놓아 둔 예고의 가운데에 내린다
  const at = lob && enemy.hazard && ctx.state.hazards.get(enemy.hazard)
  const step = (at ? distance(enemy, at) : travel.distance) / travel.ticks
  const facing = at ? angleTo(enemy, at) : enemy.facing
  enemy.push.x = step * Math.cos(facing)
  enemy.push.z = step * Math.sin(facing)
  enemy.push.left = travel.ticks
  if (enemy.id === 'enemy.ironCart') {
    enemy.ram = { left: travel.ticks, crashed: false, met: [] }
  }
}

/** 공격의 다음 구간으로 넘어간다. 공격이 모두 끝났으면 true다 */
function finishStage(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  if (!enemy.attack) throw new Error('공격 없이 공격 상태에 있다')
  const { id, strikeTicks, recoverTicks, restTicks, travel } = attackOf(enemy.attack)
  if (enemy.mode === 'windup') {
    enterMode(enemy, 'strike')
    startEnemyMotion(enemy, `${id}.strike`, strikeTicks)
    return false
  }
  if (enemy.mode === 'strike') {
    if (chainSledge(ctx, index) || chainSlam(ctx, index)) return false
    enterMode(enemy, 'recover')
    startEnemyMotion(
      enemy,
      `${id}.recover`,
      travel && enemy.missed ? travel.missTicks : recoverTicks,
    )
    return false
  }
  enemy.restLeft = restTicks
  endAttack(ctx, index)
  enterMode(enemy, 'chase')
  return true
}

/** 경직, 기절, 강제 이동. 걸려 있으면 하던 일을 끊고 true다 */
function stayDisabled(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  // 히트스톱 동안 상태는 줄고 이동은 멈추므로, 밀리던 몸이 상태보다 늦게 설 수 있다
  const leaping = enemy.mode === 'windup' || enemy.mode === 'strike'
  const sliding = enemy.push.left > 0 && !leaping
  if (!isDisabled(enemy) && !sliding) {
    enemy.disabledLeft = 0
    return false
  }
  let left = enemy.push.left
  for (const status of ['status.stagger', 'status.groggy', 'status.stun'] as const) {
    if (hasStatus(enemy, status))
      left = Math.max(left, enemy.statuses[STATUS_IDS.indexOf(status)].left)
  }
  if (enemy.mode !== 'disabled') {
    // 돌진하던 힘은 거기서 멎는다. 밀거나 끄는 힘은 남긴다
    if (leaping && !hasStatus(enemy, 'status.displaced')) enemy.push.left = 0
    interruptAttack(ctx, index)
    enterMode(enemy, 'disabled')
    enemy.moveX = 0
    enemy.moveZ = 0
    enemy.disabledLeft = 0
  }
  if (left > enemy.disabledLeft) startEnemyMotion(enemy, 'stagger', left)
  else if (!enemy.frozen) enemy.motionTick = Math.min(enemy.motionTick + 1, enemy.motionTicks)
  enemy.disabledLeft = left
  return true
}

/** 감지, 귀환, 서성임. 플레이어를 쫓는 중이면 true다 */
function seesPlayer(ctx: SimContext, index: number): boolean {
  const { state, world } = ctx
  const { player } = state
  const enemy = state.enemies.items[index]
  if (enemy.mode === 'idle' && !enemy.aware) {
    enemy.aware = player.health > 0 && distance(player, enemy) <= AI.detectRadius(player.heat)
  }
  const home = { x: enemy.homeX, z: enemy.homeZ }
  const strayed = distance(enemy, home)
  // 전투 방은 45 m보다 좁지 않은 대각선이 있다. 싸우던 적이 돌아가 생명을 채우지 않게 귀환을 끈다
  // 이만큼 떨어진 플레이어에게는 45 m 안에서 닿을 수 없다. 물이나 문에 걸린 적이 깨어난 채 칸을 쥐고 있지 않게 한다
  const lost = distance(player, home) > PACK.sleepDistance
  if (enemy.aware && (strayed > AI.returnDistance || lost) && !world.arena && !state.run?.delve) {
    enemy.aware = false
    enterMode(enemy, 'return')
    const here = landHere(state)
    if (here) markStep(here.returns[index], enemy)
  }
  if (enemy.aware) {
    if (enemy.mode === 'idle' || enemy.mode === 'return') enterMode(enemy, 'chase')
    return true
  }
  if (enemy.mode === 'return' && strayed > 1) {
    if (!bringHome(ctx, index)) walkTo(ctx, index, home)
    return false
  }
  if (enemy.mode === 'return') enemy.health = enemy.healthMax
  if (enemy.mode !== 'idle') enterMode(enemy, 'idle')
  if (isPosted(ctx, index)) stand(enemy)
  else wander(ctx, index)
  return false
}

/** 돌아가던 적이 이만큼의 틱 동안 1 m를 나아가지 못하면 막힌 것이다 */
const STUCK_TICKS = 90

function markStep(step: { x: number; z: number; ticks: number }, { x, z }: Readonly<Vec2>): void {
  step.x = x
  step.z = z
  step.ticks = 0
}

/** 귀환에는 흐름장이 없어 물굽이나 닫힌 문에 걸릴 수 있다. 걸린 적을 화면 밖에서 나타난 자리로 옮긴다. 옮겼으면 true다 */
function bringHome({ state, world }: SimContext, index: number): boolean {
  const here = landHere(state)
  if (!here || !world.land) return false
  const enemy = state.enemies.items[index]
  const step = here.returns[index]
  if (distance(step, enemy) >= 1) markStep(step, enemy)
  step.ticks += 1
  const home = { x: enemy.homeX, z: enemy.homeZ }
  if (step.ticks < STUCK_TICKS) return false
  if (insideWideFrame(state.player, enemy) || insideWideFrame(state.player, home)) return false
  enemy.x = home.x
  enemy.z = home.z
  placeBody(world, enemy, enemy.radius)
  enemy.y = world.land.heightAt(enemy.x, enemy.z)
  enemy.px = enemy.x
  enemy.py = enemy.y
  enemy.pz = enemy.z
  stand(enemy)
  markStep(step, enemy)
  return true
}
