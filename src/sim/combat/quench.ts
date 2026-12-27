// 담금(01의 5.2절, 06의 11.4절).
import { FOREMAN } from '../../data/bosses.ts'
import { ELITE, enemyOf, isElite } from '../../data/enemies.ts'
import { MEDIUMS, PUSH_TICKS } from '../../data/mediums.ts'
import {
  bandOf,
  explosionPower,
  explosionRadius,
  HIT_STOP,
  PLATES_BROKEN_STAGGER,
  QUENCH,
} from '../../data/player.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { EntityRef } from '../../shared/types.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { atMotionTick, endMotion, startMotion } from '../player/motion.ts'
import type { PlayerState, QuenchPlan } from '../player/playerState.ts'
import { canQuench, endBoil } from './boil.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { startField } from './fields.ts'
import { chargeFlask } from './flask.ts'
import { setHeat } from './heat.ts'
import { noteQuench } from './setWork.ts'
import { addStatus, shove } from './status.ts'
import { gainTemper } from './tempers.ts'
import { cryFirst, forgetLongest, raiseSoot, reverseMedium } from './uniques.ts'
import { linkQuench } from './uniqueWork.ts'

/** 깊은 담금(문양)의 폭발(02의 14절) */
const DEEP_QUENCH = 1.25
const STAGES = { black: 1, red: 1, yellow: 2, white: 3 } as const

/** 질의 결과. 틱마다 다시 쓴다 */
const near: number[] = []
const hits: number[] = []

/** 담금 사거리 안에서 커서에 가장 가까운 적. 없으면 -1 */
function pickTarget(ctx: SimContext): number {
  const { player, enemies } = ctx.state
  const cursor = player.aim ?? player
  let found = -1
  let nearest = Number.POSITIVE_INFINITY
  ctx.bodies.queryCircle(player.x, player.z, player.rules.quenchRange, near)
  for (const index of near) {
    const enemy = enemies.items[index]
    const away = distance(cursor, enemy)
    if (away >= nearest || !canQuench(enemy) || isCovered(ctx, index)) continue
    nearest = away
    found = index
  }
  return found
}

/** 담금 사거리에 담글 적이 있다. F는 열기가 모자라도 이쪽의 것이다(01의 7.2절) */
export const hasQuenchTarget = (ctx: SimContext): boolean => pickTarget(ctx) >= 0

/** 남은 생명의 비율이 문턱 아래인가. 외피판이 남은 적과 도편수는 처형되지 않는다 */
function isExecutable(player: PlayerState, enemy: EnemyState, heat: number): boolean {
  if (heat < QUENCH.minHeat || enemy.plates > 0 || !canQuench(enemy)) return false
  if (enemyOf(enemy.id).boss) return false
  const elite = isElite(enemy) ? ELITE.executeMul : 1
  const limit = heat * QUENCH.executePerHeat * player.rules.executeMul * elite
  return enemy.health01 <= limit + 1e-9
}

/** 6단계에서 F를 처리한다(01의 7.2절). 담금을 시작했으면 true다. 대상이 없으면 소리도 내지 않는다 */
export function startQuench(ctx: SimContext): boolean {
  const { player, enemies } = ctx.state
  const index = pickTarget(ctx)
  if (index < 0) return false
  const { heat, boil } = player
  if (heat < QUENCH.minHeat) {
    ctx.emit({ type: 'useDenied', intent: 'use', reason: 'lowHeat', blocker: null })
    return false
  }
  const enemy = enemies.items[index]
  const target = { index, gen: enemy.gen }
  // 창이 멈춰 있어도 끓음 안이면 완전 담금이다
  const perfect = boil.state !== 'none'
  if (perfect) boil.state = 'quenching'
  startMotion(player, 'quench', QUENCH.totalTicks)
  player.quench = { target, heat, perfect }
  closeIn(player, enemy, QUENCH.plungeTick)
  const { x, z } = player
  ctx.emit({ type: 'quenchStarted', target: { ...target }, heat, perfect, x, z })
  return true
}

/** 남은 `ticks`틱에 대상의 몸 앞까지 붙는다. 이미 가까우면 물러서지 않는다 */
function closeIn(player: PlayerState, target: EnemyState, ticks: number): void {
  const gap = distance(player, target) - target.radius - QUENCH.standOff
  const step = Math.min(Math.max(gap, 0) / ticks, QUENCH.followStep)
  player.facing = angleTo(player, target)
  player.glide.x = step * Math.cos(player.facing)
  player.glide.z = step * Math.sin(player.facing)
  player.glide.left = ticks
}

/** 9단계. 들어 올리는 동안 대상이 죽으면 취소하고, 꽂는 틱에 판정한다 */
export function resolveQuench(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  const { quench, motion, motionTick } = player
  if (motion !== 'quench' || !quench || motionTick > QUENCH.plungeTick) return
  const target = enemies.get(quench.target)
  if (!target?.isTarget) cancel(ctx, quench.target)
  else if (atMotionTick(player, 'quench', QUENCH.plungeTick)) plunge(ctx, quench, target)
  // 달아나는 대상을 따라간다
  else if (!player.frozen) closeIn(player, target, QUENCH.plungeTick - motionTick)
}

/** 열기와 끓음의 남은 시간을 그대로 두고 동작과 무적을 끝낸다 */
function cancel(ctx: SimContext, target: EntityRef): void {
  const { player } = ctx.state
  endMotion(player)
  player.motionTick = 0
  // 12 m 안에 담글 적이 없으면 이 틱의 12단계가 멈춘다
  if (player.boil.state === 'quenching') player.boil.state = 'running'
  ctx.emit({ type: 'quenchCancelled', target, x: player.x, z: player.z })
}

/** 담금새와 깊은 담금. 깊은 담금은 처형했거나 판을 깬 담금에만 듣는다 */
function plungeMul({ state: { run, player } }: SimContext, broke: boolean): number {
  const deep = broke && !!run?.engravings.includes('engraving.deepQuench')
  return (1 + (player.gear?.quenchPower ?? 0)) * (deep ? DEEP_QUENCH : 1)
}

/** 깨지지 않는 판의 수. 다시 덮인 도편수의 마지막 한 장이 얼마 동안 버틴다 */
function platesHeld({ state: { boss, enemies } }: SimContext, { index, gen }: EntityRef): number {
  if (!boss || boss.target.index !== index || boss.target.gen !== gen) return 0
  return boss.clock < (boss.guardUntil ?? 0) ? Math.min(enemies.items[index].plates, 1) : 0
}

/** 11.4절의 표를 차례로 처리한다. 접수 때 적은 열기만 읽는다 */
function plunge(ctx: SimContext, { target: ref, heat, perfect }: QuenchPlan, target: EnemyState) {
  const { player, enemies } = ctx.state
  const { rules } = player
  const { index } = ref
  const { x, z, medium } = target
  const { knockback, field, temper } = MEDIUMS[medium]
  const stage = perfect ? 3 : STAGES[bandOf(heat)]
  const facing = angleTo(player, target)

  // 처형 판정이 판 파쇄보다 먼저라, 판을 다 깬 그 담금으로는 처형되지 않는다
  const executed = isExecutable(player, target, heat)
  if (executed) {
    const amount = target.health
    damageEnemy(ctx, index, { amount, source: 'execute', step: 0, critical: false, facing })
  }
  const platesBroken = Math.min(target.plates - platesHeld(ctx, ref), stage)
  target.plates -= platesBroken
  if (platesBroken > 0 && target.plates === 0) {
    if (enemyOf(target.id).boss) addStatus(target, 'status.groggy', FOREMAN.groggyTicks)
    else addStatus(target, 'status.stagger', PLATES_BROKEN_STAGGER)
  }

  const radius = explosionRadius(heat) + rules.explosionRadiusAdd
  const power =
    explosionPower(heat) *
    playerPower(player) *
    rules.explosionMul *
    plungeMul(ctx, executed || platesBroken > 0)
  const perfectMul = perfect ? QUENCH.perfectMul : 1
  let killed = executed
  ctx.bodies.queryCircle(x, z, radius, hits)
  for (const each of hits) {
    const enemy = enemies.items[each]
    const amount = power * perfectMul * takenFactor(player, enemy, true)
    // 한가운데의 대상은 바깥이 없으므로 내려친 쪽으로 민다
    const away = each === index ? facing : angleTo({ x, z }, enemy)
    const hit = { amount, source: 'quench', step: 0, critical: false, facing: away } as const
    if (damageEnemy(ctx, each, hit)) {
      killed = true
      continue
    }
    reverseMedium(ctx, enemy, medium)
    enemy.freezeTicks = Math.max(enemy.freezeTicks, HIT_STOP.quench)
    if (knockback === 0) continue
    shove(enemy, away, knockback, PUSH_TICKS)
  }
  strikeMoths(ctx, { kind: 'circle', radius }, x, z, 0, 'quench')
  if (field) startField(ctx, field, x, z, 0)
  if (perfect) cryFirst(ctx)
  raiseSoot(ctx)
  noteQuench(ctx, { x, z })
  if (killed) {
    forgetLongest(ctx)
    linkQuench(ctx, { x, z }, radius, (power * perfectMul) / playerPower(player))
  }

  gainTemper(ctx, temper, stage)
  endBoil(ctx, 'quench')
  setHeat(ctx, heat * (1 - rules.quenchHeatShare))
  if (perfect) chargeFlask(ctx)
  // 때린 쪽의 히트스톱은 동작의 17~27틱에 들어 있어 따로 얼리지 않는다
  ctx.emit({
    type: 'quenched',
    ...{ target: { ...ref }, heat, stage, perfect, executed, platesBroken, radius, medium, x, z },
  })
}

/** 15단계. 뷰의 `player.quenchTarget`과 적마다 `executable`을 고친다 */
export function refreshQuenchView(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  const heat = player.motion === 'dead' ? 0 : player.heat
  for (const enemy of enemies.items) {
    if (enemy.alive) enemy.executable = isExecutable(player, enemy, heat)
  }
  player.quenchTarget = null
  if (heat < QUENCH.minHeat) return
  // 들어 올리는 동안에는 이미 고른 대상을 가리킨다
  if (player.quench && player.motionTick < QUENCH.plungeTick) {
    player.quenchTarget = { ...player.quench.target }
    return
  }
  const index = pickTarget(ctx)
  if (index >= 0) player.quenchTarget = { index, gen: enemies.items[index].gen }
}
