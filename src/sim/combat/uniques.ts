// 이름쇠의 고유 효과와, 규칙 값이 아니라 훅으로 듣는 방울 셋(맞울림, 첫울음, 거꾸로 담금). 수는 data/uniques.ts와 data/chimes.ts에 있다.
import { COUNTER_RING, FIRST_CRY, REVERSE_QUENCH } from '../../data/chimes.ts'
import { BURNING, SLOW, WET } from '../../data/mediums.ts'
import { ROLL } from '../../data/player.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { Medium } from '../../shared/ids.ts'
import { angleTo } from '../../shared/math.ts'
import type { EntityRef } from '../../shared/types.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { wears } from '../player/build.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { effectOf, endEffect, raiseBarrier, setEffect } from './effects.ts'
import { startField } from './fields.ts'
import { addStatus } from './status.ts'

function fired(ctx: SimContext, unique: UniqueId): void {
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'uniqueFired', unique, x, z })
}

// ── 메머리 ──

/** 아홉째 매. 아홉을 센 뒤의 강공격에 곱할 배수 */
export function ninthPower({ state: { run } }: SimContext): number {
  if (!uniqueWorn(run, 'unique.ninthStroke')) return 1
  const { swings, heavyMore } = UNIQUE.ninthStroke
  return (effectOf(run, 'boon.ninthStroke')?.stacks ?? 0) >= swings ? 1 + heavyMore : 1
}

/** 적중한 휘두름을 센다. 아홉을 센 뒤의 강공격이 적중하면 처음부터 다시 센다 */
export function countStroke(ctx: SimContext, kind: 'light' | 'heavy'): void {
  const { run, player } = ctx.state
  if (!run) return
  const now = effectOf(run, 'boon.ninthStroke')
  if (!uniqueWorn(run, 'unique.ninthStroke')) {
    if (now) endEffect(ctx, run, 'boon.ninthStroke', 'spent')
    return
  }
  const { swings, forgetTicks } = UNIQUE.ninthStroke
  if (kind === 'heavy' && now && now.stacks >= swings) {
    endEffect(ctx, run, 'boon.ninthStroke', 'spent')
    delete run.growth.timers['unique.ninthStroke']
    fired(ctx, 'unique.ninthStroke')
    return
  }
  run.growth.timers['unique.ninthStroke'] = forgetTicks
  if (!now) setEffect(ctx, run, 'boon.ninthStroke', null)
  else if (now.stacks < swings) {
    now.stacks += 1
    const { x, z } = player
    // 셀 때마다 알리지 않는다. 다 찼을 때만 알린다
    if (now.stacks === swings) {
      ctx.emit({ type: 'effectStarted', id: now.id, stacks: swings, ticks: 0, x, z })
    }
  }
}

/** 쌍메아리. 3타를 맞고 산 적을 적어 둔다 */
export function startEcho(ctx: SimContext, facing: number, targets: EntityRef[]): void {
  const { run, player } = ctx.state
  if (targets.length === 0 || !uniqueWorn(run, 'unique.twinEcho')) return
  player.echoes = [...(player.echoes ?? []), { left: UNIQUE.twinEcho.delayTicks, facing, targets }]
}

/** 8단계(플레이어 틱). 뒤따르는 타격이다. 열기도 유예도 치명타도 없다 */
export function tickEchoes(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  if (!player.echoes) return
  for (const echo of player.echoes) {
    echo.left -= 1
    if (echo.left > 0) continue
    fired(ctx, 'unique.twinEcho')
    for (const target of echo.targets) {
      const enemy = enemies.get(target)
      if (!enemy?.isTarget || isCovered(ctx, target.index)) continue
      const amount = UNIQUE.twinEcho.power * playerPower(player) * takenFactor(player, enemy)
      const { facing } = echo
      const hit = { amount, source: 'light', step: 2, critical: false, facing } as const
      damageEnemy(ctx, target.index, hit)
    }
  }
  player.echoes = player.echoes.filter(({ left }) => left > 0)
  if (player.echoes.length === 0) delete player.echoes
}

// ── 앞치마, 장화, 목패 ──

/** 그을음 밴 앞치마. 담금을 꽂으면 방벽을 두른다 */
export function raiseSoot(ctx: SimContext): void {
  const { run } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.sootApron')) return
  raiseBarrier(ctx, run, UNIQUE.sootApron.barrier)
  fired(ctx, 'unique.sootApron')
}

/** 재를 디딘 밑창. 구른 자리에 작은 재 구름을 남긴다 */
export function puffAsh(ctx: SimContext): void {
  const { run, player } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.ashSoles') || run.growth.timers['unique.ashSoles']) return
  const { radius, ticks, everyTicks } = UNIQUE.ashSoles
  run.growth.timers['unique.ashSoles'] = everyTicks
  startField(ctx, 'ashCloud', player.x, player.z, 0, { kind: 'circle', radius }, { ticks })
  fired(ctx, 'unique.ashSoles')
}

/** 풀무 밑창. 완벽 회피가 구르기 하나를 돌려준다 */
export function refillRoll(ctx: SimContext): void {
  const { run, player } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.bellowsSoles')) return
  if (run.growth.timers['unique.bellowsSoles'] || player.rollCharges >= ROLL.charges) return
  run.growth.timers['unique.bellowsSoles'] = UNIQUE.bellowsSoles.everyTicks
  player.rollCharges += 1
  if (player.rollCharges >= ROLL.charges) player.rollRecharge = 0
  fired(ctx, 'unique.bellowsSoles')
}

/** 밤을 디딘 밑창. 완벽 회피 뒤 얼마 동안 약공격이 반드시 치명타다 */
export function stepNight(ctx: SimContext): void {
  const { run } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.nightSoles')) return
  setEffect(ctx, run, 'boon.nightSoles', UNIQUE.nightSoles.ticks)
  fired(ctx, 'unique.nightSoles')
}

/** 이름 없는 목패. 담금으로 처치하면 가장 길게 남은 재사용이 준다 */
export function forgetLongest(ctx: SimContext): void {
  const { run, player } = ctx.state
  if (!uniqueWorn(run, 'unique.blankTag')) return
  const longest = player.skills.reduce((best, each) =>
    each.cooldownLeft > best.cooldownLeft ? each : best,
  )
  if (longest.cooldownLeft === 0) return
  longest.cooldownLeft = Math.max(longest.cooldownLeft - UNIQUE.blankTag.ticks, 0)
  fired(ctx, 'unique.blankTag')
}

// ── 방울 ──

/** 질의 결과. 틱마다 다시 쓴다 */
const near: number[] = []

/** 맞울림. 완벽 회피한 자리의 둘레를 친다. 열기는 규칙 값 `dodgeHeat`가 준다. 그림과 소리는 울림쇠의 것을 빌린다 */
export function counterRing(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  const { x, z, facing } = player
  const shape = { kind: 'circle', radius: COUNTER_RING.radius } as const
  ctx.emit({ type: 'skillStruck', skill: 'skill.ringIron', shape, facing, x, z })
  ctx.bodies.queryCircle(x, z, COUNTER_RING.radius, near)
  for (const index of near) {
    if (isCovered(ctx, index)) continue
    const enemy = enemies.items[index]
    const amount = COUNTER_RING.power * playerPower(player) * takenFactor(player, enemy)
    const away = angleTo(player, enemy)
    const hit = { amount, source: 'skill', step: 0, critical: false, facing: away } as const
    damageEnemy(ctx, index, hit)
  }
}

/** 첫울음. 완전 담금의 폭발 뒤에 넓게 기절시킨다. 면역인 적에게는 듣지 않는다 */
export function cryFirst(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  if (!wears(player, 'rattle.firstCry')) return
  ctx.bodies.queryCircle(player.x, player.z, FIRST_CRY.radius, near)
  for (const index of near) {
    const enemy = enemies.items[index]
    if (enemy.isTarget) addStatus(enemy, 'status.stun', FIRST_CRY.ticks)
  }
}

/** 거꾸로 담금. 폭발에 맞고 산 적에게 그 매질의 상태를 건다. 덩이쇠와 보스에게도 듣는다 */
export function reverseMedium(ctx: SimContext, enemy: EnemyState, medium: Medium): void {
  const { player } = ctx.state
  if (!wears(player, 'rattle.reverseQuench')) return
  const { ticks } = REVERSE_QUENCH
  if (medium === 'water') addStatus(enemy, 'status.wet', ticks, WET)
  if (medium === 'ash') addStatus(enemy, 'status.slow', ticks, SLOW)
  if (medium === 'oil') {
    addStatus(enemy, 'status.burning', ticks, BURNING.power * playerPower(player))
  }
}
