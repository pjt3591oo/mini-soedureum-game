// 직접 타격 하나(약공격, 강공격, 스킬)를 적 하나에게 준다(06의 11.1절, 02의 9.3절).
import { STAT_CAPS } from '../../data/attributes.ts'
import { enemyOf, SHIELD } from '../../data/enemies.ts'
import { FLING } from '../../data/fling.ts'
import { GOOD_EFFECTS } from '../../data/goods.ts'
import { CRIT_MUL } from '../../data/heads.ts'
import { jobHead } from '../../data/jobs.ts'
import { TEMPERS } from '../../data/mediums.ts'
import { PASSIVES } from '../../data/passives.ts'
import { HIT_PUSH, MINOR_FLING } from '../../data/player.ts'
import { UNIQUE } from '../../data/uniques.ts'
import { angleDelta, angleTo, toRadians } from '../../shared/math.ts'
import { nextFloat } from '../../shared/rng.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { jobOf, passiveRank } from '../growth/state.ts'
import type { SimState } from '../state.ts'
import { damageEnemy, piercesHide, playerPower, takenFactor } from './damage.ts'
import { effectOf } from './effects.ts'
import { gainSkillKill } from './heat.ts'
import { crackEnemy } from './marks.ts'
import { noteCriticalKill } from './setWork.ts'
import { addStatus, shove } from './status.ts'
import { castShadow, shatter } from './uniqueWork.ts'

export interface Blow {
  /** W의 배수 */
  power: number
  source: 'light' | 'heavy' | 'skill'
  step: 0 | 1 | 2
  /** 받아친 힘. 방금 때린 적은 방패도 주름도 열려 있다 */
  counter?: true
  /** 몰아치기의 쇳울림. 죽여도 열기를 주지 않는다 */
  quiet?: true
  /** 맞은 적에게 새기는 금 감의 겹과 틱 */
  cracks?: { stacks: number; ticks: number }
  /** 반드시 치명타다(밤을 디딘 밑창) */
  sure?: boolean
}

/** 치명타 확률. 메머리의 기본값에 접사와 손재주와 날섬을 더한다. 회차에서는 숫돌과 불티눈도 더하고 상한이 있다 */
export function critChance({ player, run }: Pick<SimState, 'player' | 'run'>): number {
  const { head, tempers, gear } = player
  const keen = tempers.find(({ kind }) => kind === 'keen')
  const { critChance: base } = jobHead(jobOf({ run }), head)
  const own = base + (gear?.crit ?? 0) + (keen ? TEMPERS.keen[keen.stage - 1] : 0)
  if (!run) return own
  const spark = effectOf(run, 'boon.sparkEye')
    ? PASSIVES.sparkEye[passiveRank(run, 'passive.sparkEye')]
    : 0
  const stone = effectOf(run, 'boon.whetstone') ? GOOD_EFFECTS.whetstone.crit : 0
  return Math.min(own + spark + stone, STAT_CAPS.critChance)
}

/**
 * 방패, 치명타, 받는 피해, 경직과 밀림까지 처리한다. 막힌 타격은 적중이 아니라 열기와 유예를 주지 않는다.
 * 히트스톱, 열기, `player.hitAt`은 한 휘두름에 한 번이라 부르는 쪽이 한다.
 */
export function strikeEnemy(
  ctx: SimContext,
  index: number,
  blow: Blow,
): 'hit' | 'kill' | 'blocked' {
  const { player, enemies, rng, run, tick } = ctx.state
  const enemy = enemies.items[index]
  const facing = angleTo(player, enemy)
  if (run) player.lastFoe = { target: { index, gen: enemy.gen }, tick }
  if (!blow.counter && isCovered(ctx, index)) {
    const x = enemy.x - enemy.radius * Math.cos(facing)
    const z = enemy.z - enemy.radius * Math.sin(facing)
    ctx.emit({ type: 'hitBlocked', target: { index, gen: enemy.gen }, x, z, facing })
    return 'blocked'
  }
  const guarding = enemy.shield && !blow.counter && !piercesHide(player)
  if (guarding) {
    const from = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
    if (from <= toRadians(SHIELD.halfDegrees)) {
      enemy.aware = true
      const x = enemy.x - enemy.radius * Math.cos(facing)
      const z = enemy.z - enemy.radius * Math.sin(facing)
      ctx.emit({ type: 'hitBlocked', target: { index, gen: enemy.gen }, x, z, facing })
      if (blow.source === 'heavy') breakShield(ctx, index, facing)
      else if (blow.source === 'light') wearShield(ctx, index, SHIELD.frontWear, facing)
      return 'blocked'
    }
  }

  const critical = nextFloat(rng.ai) < critChance(ctx.state) || !!blow.sure
  const sharp = critical ? CRIT_MUL + (player.gear?.critDamage ?? 0) : 1
  const amount = blow.power * playerPower(player) * sharp * takenFactor(player, enemy)
  const { source, step } = blow
  if (critical) shatter(ctx, enemy, facing)
  const fling = source === 'skill' && blow.power >= FLING.skillPower ? { fling: 1 } : {}
  if (damageEnemy(ctx, index, { amount, source, step, critical, facing, ...fling })) {
    if (source === 'skill' && !blow.quiet) gainSkillKill(ctx, enemy)
    if (critical) noteCriticalKill(ctx, enemy)
    return 'kill'
  }

  if (blow.cracks) crackEnemy(ctx, index, blow.cracks.stacks, blow.cracks.ticks)
  if (critical && uniqueWorn(run, 'unique.needleTip')) {
    crackEnemy(ctx, index, UNIQUE.needleTip.stacks)
    ctx.emit({ type: 'uniqueFired', unique: 'unique.needleTip', x: enemy.x, z: enemy.z })
  }
  if (critical) castShadow(ctx, index, blow.power, facing)
  if (source !== 'skill') stagger(ctx, index, source, facing)
  if (enemy.minor) {
    shove(enemy, facing, MINOR_FLING[source], MINOR_FLING.ticks)
  }
  if (guarding) wearShield(ctx, index, SHIELD.sideWear, facing)
  return 'hit'
}

function stagger(ctx: SimContext, index: number, source: 'light' | 'heavy', facing: number): void {
  const enemy = ctx.state.enemies.items[index]
  const ticks = enemyOf(enemy.id).staggerTicks[source]
  if (ticks === 0 || !addStatus(enemy, 'status.stagger', ticks)) return
  shove(enemy, facing, HIT_PUSH[source], HIT_PUSH.ticks)
}

function wearShield(ctx: SimContext, index: number, wear: number, facing: number): void {
  const enemy = ctx.state.enemies.items[index]
  enemy.shieldWear += wear
  if (enemy.shieldWear >= SHIELD.wear) breakShield(ctx, index, facing)
}

/** 방패는 다시 생기지 않는다 */
function breakShield(ctx: SimContext, index: number, facing: number): void {
  const enemy = ctx.state.enemies.items[index]
  enemy.shield = false
  addStatus(enemy, 'status.stagger', SHIELD.breakStaggerTicks)
  const { x, z, gen } = enemy
  ctx.emit({ type: 'shieldBroken', target: { index, gen }, x, z, facing })
}
