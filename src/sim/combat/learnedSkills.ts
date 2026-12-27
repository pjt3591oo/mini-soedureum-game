// 고개 제단의 둘과 점수로 익히는 여섯(spec/growth.md의 5.2, 5.3절). 수는 data/learnedSkills.ts에 있다.
import { BRANCH_C } from '../../data/branches.ts'
import { CRACK } from '../../data/effects.ts'
import { enemyOf } from '../../data/enemies.ts'
import { ADDED, CLOAK, LEARNED, NAIL, RUSH, SLAG, SPLASH, STAKE } from '../../data/learnedSkills.ts'
import { BURNING, PUSH_TICKS, WET } from '../../data/mediums.ts'
import { PLATES_BROKEN_STAGGER } from '../../data/player.ts'
import { angleTo, distance } from '../../shared/math.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { rankOf } from '../growth/state.ts'
import { atMotionTick, startMotion } from '../player/motion.ts'
import type { Cast } from '../player/playerState.ts'
import type { RunState } from '../pond/run.ts'
import { endSpree } from '../pond/spree.ts'
import {
  flyToFoe,
  iceOver,
  kindleCloak,
  landOnFoe,
  leaveNail,
  linkStakes,
  shakeTempers,
  shoveAlong,
  skipSlag,
} from './branchCasts.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { branchOf, cleanse, clearEffects, effectOf, raiseBarrier, setEffect } from './effects.ts'
import { startField } from './fields.ts'
import { throwHook } from './hook.ts'
import { spotAt } from './jobSkills/blows.ts'
import { dropJobWork } from './jobSkills/jobWork.ts'
import { nearestIn, strikeAlong } from './laneHits.ts'
import { lightOil } from './oil.ts'
import { skillShare } from './skillShare.ts'
import { addStatus, shove } from './status.ts'
import { gainTemper, WEAR_HITS } from './tempers.ts'

/** 질의 결과. 틱마다 다시 쓴다 */
const hits: number[] = []

/** 쓰러지거나 되살아날 때 걸린 것과 박아 둔 것을 거둔다 */
export function dropBoons(ctx: SimContext, run: RunState): void {
  const { player } = ctx.state
  dropJobWork(ctx, run)
  clearEffects(ctx, run, 'death')
  endSpree(ctx, run)
  run.growth.timers = {}
  delete player.stake
  delete player.rushBack
  delete player.echoes
}

/** 8단계. 판정 틱의 일. 메몰이만 달리는 동안 틱마다 부른다 */
export function resolveLearned(ctx: SimContext, cast: Cast): void {
  const { player, run } = ctx.state
  if (cast.skill === 'skill.hammerRush') {
    if (player.frozen) return
    if (branchOf(run, cast.skill) === 'c') shoveAlong(ctx, cast)
    else rush(ctx, cast)
    return
  }
  if (cast.flyTo && atMotionTick(player, 'skill', cast.flyTo)) landOnFoe(ctx, cast)
  if (!atMotionTick(player, 'skill', cast.hitTick)) return
  const { facing, heated } = cast
  switch (cast.skill) {
    case 'skill.runnerHook':
      if (branchOf(run, cast.skill) === 'c') flyToFoe(ctx, cast)
      else throwHook(ctx, facing, heated)
      break
    case 'skill.echoStake':
      driveStake(ctx, facing, heated)
      break
    case 'skill.pinNail':
      driveNail(ctx, facing, heated)
      break
    case 'skill.slagThrow':
      throwSlag(ctx, facing, heated)
      break
    case 'skill.quenchSplash':
      splash(ctx, facing, heated)
      break
    case 'skill.emberCloak':
      wearCloak(ctx, heated)
      break
    case 'skill.addedTemper':
      addTemper(ctx, heated)
      break
  }
}

// ── 되울림 말뚝 ──

function driveStake(ctx: SimContext, facing: number, heated: boolean): void {
  const { player, run } = ctx.state
  const { x, z } = spotAt(ctx, STAKE.reach, facing)
  const total = branchOf(run, 'skill.echoStake') === 'a' ? STAKE.deepTicks : STAKE.ticks
  if (branchOf(run, 'skill.echoStake') === 'c') linkStakes(ctx, { x, z }, heated, total)
  player.stake = { x, z, left: total, total, heated }
  const shape = { kind: 'circle', radius: STAKE.radius } as const
  ctx.emit({ type: 'skillStruck', skill: 'skill.echoStake', shape, facing, x, z })
}

// ── 메몰이 ──

/** 되짚어 달릴 수 있으면 시작한다. 재사용도 열기도 들지 않는다 */
export function startRushBack(ctx: SimContext, slot: Cast['slot']): boolean {
  const { player } = ctx.state
  const { rushBack } = player
  if (!rushBack) return false
  delete player.rushBack
  const { windup, strike, recover } = LEARNED['skill.hammerRush']
  const { facing } = rushBack
  startMotion(player, 'skill', windup + strike + recover)
  player.facing = facing
  player.cast = {
    ...{ skill: 'skill.hammerRush', slot, heated: false, facing, hitTick: windup + strike },
    back: true,
  }
  const { x, z } = player
  ctx.emit({ type: 'skillUsed', skill: 'skill.hammerRush', heated: false, slot, facing, x, z })
  return true
}

/** 달리기 직전에 미는 힘을 주고, 달리는 틱마다 지나온 띠의 적을 한 번씩 친다 */
function rush(ctx: SimContext, cast: Cast): void {
  const { player, enemies, run } = ctx.state
  const { windup, strike, shape: lane, power } = LEARNED['skill.hammerRush']
  const { facing, heated, hitTick } = cast
  const branch = branchOf(run, 'skill.hammerRush')
  const { motionTick } = player
  const length = branch === 'a' ? RUSH.long : lane.length
  if (motionTick === windup) {
    const { x, z } = player
    cast.rush = { fromX: x, fromZ: z, met: [] }
    player.glide = {
      x: (length / strike) * Math.cos(facing),
      z: (length / strike) * Math.sin(facing),
      left: strike,
    }
    const shape = { kind: 'lane', length, width: lane.width } as const
    ctx.emit({ type: 'skillStruck', skill: 'skill.hammerRush', shape, facing, x, z })
    return
  }
  const { rush: run01 } = cast
  if (!run01 || motionTick > hitTick) return
  const gone = distance({ x: run01.fromX, z: run01.fromZ }, player)
  const shape = { kind: 'lane', length: Math.max(gone, 0.1), width: lane.width } as const
  const fresh = nearestIn(ctx, shape, run01.fromX, run01.fromZ, facing).filter((index) => {
    const { gen } = enemies.items[index]
    return !run01.met.some((each) => each.index === index && each.gen === gen)
  })
  for (const index of fresh) run01.met.push({ index, gen: enemies.items[index].gen })
  const share = cast.back ? RUSH.back.power : power
  for (const index of strikeAlong(ctx, 'skill.hammerRush', fresh, share)) {
    const enemy = enemies.items[index]
    // 달리는 줄에서 옆으로 비켜난다. 한가운데면 왼쪽이다
    const side =
      (enemy.x - run01.fromX) * -Math.sin(facing) + (enemy.z - run01.fromZ) * Math.cos(facing)
    const away = RUSH.push * (side < 0 ? -1 : 1)
    shove(enemy, facing + Math.PI / 2, away, PUSH_TICKS)
  }
  if (motionTick !== hitTick) return
  if (heated && gone > 0.1) {
    const furrow = { kind: 'lane', length: gone, width: RUSH.furrowWidth } as const
    startField(ctx, 'fireFurrow', run01.fromX, run01.fromZ, facing, furrow)
    lightOil(ctx, furrow, run01.fromX, run01.fromZ, facing)
  }
  if (branch === 'b' && !cast.back) {
    const left = player.motionTicks - motionTick + RUSH.back.ticks
    player.rushBack = { left, facing: facing + Math.PI, length: gone }
  }
}

// ── 못박기 ──

function driveNail(ctx: SimContext, facing: number, heated: boolean): void {
  const { player, run } = ctx.state
  const { shape, power } = LEARNED['skill.pinNail']
  const { x, z } = player
  const branch = branchOf(run, 'skill.pinNail')
  ctx.emit({ type: 'skillStruck', skill: 'skill.pinNail', shape, facing, x, z })
  const met = nearestIn(ctx, shape, x, z, facing)
  // 줄못도 달구면 같은 비율로 세진다
  const hot = heated ? NAIL.heated.power / power : 1
  const cracks = {
    stacks: heated ? NAIL.heated.cracks : NAIL.cracks,
    ticks: CRACK.ticks * (branch === 'a' ? NAIL.deep : 1),
  }
  const isRow = branch === 'b'
  const isLoud = branch === 'c'
  const mul = (isRow ? NAIL.row : isLoud ? BRANCH_C.pinNail.power : power) * hot
  const struck = isRow ? met : met.slice(0, 1)
  if (isLoud && struck.length > 0) leaveNail(ctx, struck[0], { facing, heated })
  strikeAlong(ctx, 'skill.pinNail', struck, mul, cracks)
}

// ── 쇳물 던지기 ──

function throwSlag(ctx: SimContext, facing: number, heated: boolean): void {
  const { player, enemies, run } = ctx.state
  const { shape: circle, power } = LEARNED['skill.slagThrow']
  const { x, z } = spotAt(ctx, SLAG.reach, facing)
  const branch = branchOf(run, 'skill.slagThrow')
  if (branch === 'c') {
    skipSlag(ctx, { facing, heated })
    return
  }
  const radius = heated ? SLAG.heated.radius : circle.radius
  const shape = { kind: 'circle', radius } as const
  ctx.emit({ type: 'skillStruck', skill: 'skill.slagThrow', shape, facing, x, z })
  for (const index of strikeAlong(
    ctx,
    'skill.slagThrow',
    nearestIn(ctx, shape, x, z, facing),
    power,
  )) {
    if (!heated) break
    const each = BURNING.power * playerPower(player)
    addStatus(enemies.items[index], 'status.burning', SLAG.heated.burningTicks, each)
  }
  const { ticks, power: thin, thick, wide } = SLAG.pool
  const pool = { kind: 'circle', radius: radius + (branch === 'a' ? wide : 0) } as const
  const strength = (branch === 'b' ? thick : thin) * skillShare(ctx.state, 'skill.slagThrow')
  startField(ctx, 'firePool', x, z, 0, pool, { ticks, power: strength })
  if (heated) lightOil(ctx, pool, x, z, 0)
}

// ── 담금물 끼얹기 ──

function splash(ctx: SimContext, facing: number, heated: boolean): void {
  const { player, enemies, run } = ctx.state
  const { shape, power } = LEARNED['skill.quenchSplash']
  const { x, z } = player
  const branch = branchOf(run, 'skill.quenchSplash')
  ctx.emit({ type: 'skillStruck', skill: 'skill.quenchSplash', shape, facing, x, z })
  const met = nearestIn(ctx, shape, x, z, facing)
  for (const index of strikeAlong(ctx, 'skill.quenchSplash', met, power)) {
    const enemy = enemies.items[index]
    addStatus(enemy, 'status.wet', heated ? SPLASH.heatedWetTicks : SPLASH.wetTicks, WET)
    if (branch === 'a') addStatus(enemy, 'status.slow', SPLASH.cold.ticks, SPLASH.cold.power)
    // 수식이 붙은 적과 도편수의 판은 깨지 못한다. 덩이쇠의 판은 깬다
    if (!heated || enemy.plates === 0 || enemy.elite || enemyOf(enemy.id).boss) continue
    enemy.plates -= SPLASH.plates
    if (enemy.plates === 0) addStatus(enemy, 'status.stagger', PLATES_BROKEN_STAGGER)
  }
  if (branch === 'c') iceOver(ctx, { facing, heated })
  if (!run) return
  if (branch !== 'b') {
    cleanse(ctx, run, ['ailment.burn', 'ailment.soaked'])
    return
  }
  cleanse(ctx, run)
  player.health = Math.min(player.health + SPLASH.clear.heal * player.healthMax, player.healthMax)
}

// ── 불씨 두르기 ──

function wearCloak(ctx: SimContext, heated: boolean): void {
  const { player, run } = ctx.state
  if (!run) return
  const { x, z, facing } = player
  const { shape } = LEARNED['skill.emberCloak']
  const ticks = heated ? CLOAK.heated.ticks : CLOAK.ticks
  if (branchOf(run, 'skill.emberCloak') === 'c') kindleCloak(ctx, { facing, heated }, ticks)
  setEffect(ctx, run, 'boon.emberCloak', ticks)
  ctx.emit({ type: 'skillStruck', skill: 'skill.emberCloak', shape, facing, x, z })
  if (!heated) return
  raiseBarrier(ctx, run, CLOAK.heated.barrier)
  lightOil(ctx, shape, x, z, facing)
}

/** 8단계(플레이어 틱). 두른 동안 30틱마다 곁을 태운다. 직접 적중이 아니라 열기도 유예도 없다 */
export function tickCloak(ctx: SimContext): void {
  const { player, enemies, run } = ctx.state
  const cloak = effectOf(run, 'boon.emberCloak')
  if (!run || !cloak || cloak.left === null || player.health <= 0) return
  const age = cloak.total - cloak.left
  if (age === 0 || age % CLOAK.everyTicks !== 0) return
  const { shape, power } = LEARNED['skill.emberCloak']
  const { x, z } = player
  strikeMoths(ctx, shape, x, z, 0, 'field')
  ctx.bodies.queryCircle(x, z, shape.radius, hits)
  const each = power * skillShare(ctx.state, 'skill.emberCloak') * playerPower(player)
  const spreads = branchOf(run, 'skill.emberCloak') === 'b'
  for (const index of hits) {
    if (isCovered(ctx, index)) continue
    const enemy = enemies.items[index]
    const facing = angleTo(player, enemy)
    const amount = each * takenFactor(player, enemy)
    const hit = { amount, source: 'field', step: 0, critical: false, facing } as const
    if (damageEnemy(ctx, index, hit) || !spreads) continue
    const burn = BURNING.power * playerPower(player)
    addStatus(enemy, 'status.burning', CLOAK.burningTicks, burn)
  }
}

// ── 덧뜨임 ──

function addTemper(ctx: SimContext, heated: boolean): void {
  const { player, run } = ctx.state
  const { x, z, facing, rules } = player
  if (branchOf(run, 'skill.addedTemper') === 'c' && player.tempers.length > 0) {
    shakeTempers(ctx, { facing, heated })
    return
  }
  const shape = { kind: 'circle', radius: 1 } as const
  ctx.emit({ type: 'skillStruck', skill: 'skill.addedTemper', shape, facing, x, z })
  if (player.tempers.length === 0) {
    gainTemper(ctx, 'hard', 1)
    return
  }
  const branch = branchOf(run, 'skill.addedTemper')
  const rank = run ? rankOf(run, 'skill.addedTemper') : 1
  const isLong = branch === 'a'
  const more = (isLong ? ADDED.long.ticks : ADDED.ticks) + ADDED.perRank * (rank - 1)
  for (const temper of player.tempers) {
    // 묵은 숫돌의 뜨임에는 시간이 없다. 맞을 수 있는 수를 하나 되돌린다
    if (rules.temperWear === 'hits') {
      temper.hits = Math.min((temper.hits ?? WEAR_HITS) + 1, WEAR_HITS)
      temper.left01 = temper.hits / WEAR_HITS
      continue
    }
    const most = Math.round(temper.total * (isLong ? ADDED.long.most : 1))
    temper.left = Math.max(temper.left, Math.min(temper.left + more, most))
    temper.left01 = Math.min(temper.left / temper.total, 1)
  }
  if (!heated) return
  // 남은 것이 가장 적은 뜨임이다. 고루는 모두다
  const shortest = player.tempers.reduce((a, b) => (b.left01 < a.left01 ? b : a))
  for (const temper of branch === 'b' ? player.tempers : [shortest]) {
    if (temper.stage >= rules.temperStageCap) continue
    temper.stage = (temper.stage + 1) as 2 | 3
    ctx.emit({ type: 'temperGained', kind: temper.kind, stage: temper.stage })
  }
}
