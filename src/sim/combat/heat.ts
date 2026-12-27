// 열기를 바꾸는 길은 이 파일의 함수뿐이다(06의 11.3절). 열기는 0.1 단위 정수다.
import { MINOR } from '../../data/enemies.ts'
import { HEAT, KILL_HEAT, QUENCH } from '../../data/player.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { BANK } from '../world/land.ts'
import { openBoil } from './boil.ts'
import { feelDrain, inColdBlast } from './cold.ts'
import { effectOf, heatShare } from './effects.ts'

/** 곁종을 하나도 울리지 않았으면 990이다. 전투 방은 하나 울린 것으로 본다 */
export const heatCap = ({ world, state }: SimContext): number =>
  world.arena || state.run?.boilUnlocked ? HEAT.max : HEAT.maxBeforeBell

/** 담금을 꽂기 전에는 열기가 멈춰 있어 얻지도 잃지도 않는다 */
export const isHeld = ({ state: { player } }: SimContext): boolean =>
  player.motion === 'quench' && player.motionTick < QUENCH.plungeTick

/** 큰풀무의 찬바람 안에서는 무엇을 해도 오르지 않는다 */
export function gainHeat(ctx: SimContext, amount: number): void {
  if (!isHeld(ctx) && !inColdBlast(ctx)) setHeat(ctx, ctx.state.player.heat + amount)
}

/** 직접 적중과 스킬이 주는 열기. 장비와 불씨가 늘리고 식힘이 줄인다. 처치와 회피의 열기는 그대로다 */
export const gainStruckHeat = (ctx: SimContext, amount: number): void =>
  gainHeat(ctx, Math.round(amount * heatShare(ctx)))

/** 처치 열기에서 한 마리의 몫. 졸개는 넷의 하나다 */
export const killWeight = ({ minor }: EnemyState): number => (minor ? MINOR.killHeatMul : 1)

/** 스킬의 처치 열기. 뒤따르는 고리와 불똥까지, 한 번 쓴 스킬이 주는 몫에 상한이 있다(`startSkill`이 채운다) */
export function gainSkillKill(ctx: SimContext, enemy: EnemyState): void {
  const { player } = ctx.state
  const left = player.killsLeft ?? 0
  const paid = Math.min(killWeight(enemy) * KILL_HEAT.skillShare, left)
  if (paid === 0) return
  player.killsLeft = left - paid
  gainHeat(ctx, paid * player.rules.killHeat)
}

/** 끓음 창이 흐르는 동안에는 1,000에 고정되어 아무것도 깎지 못한다 */
export function loseHeat(ctx: SimContext, amount: number): void {
  if (isHeld(ctx) || ctx.state.player.boil.state === 'running') return
  setHeat(ctx, ctx.state.player.heat - amount)
}

/** 값을 바로 정한다. 1,000에 처음 닿으면 그 자리에서 끓음을 연다 */
export function setHeat(ctx: SimContext, value: number): void {
  const { player } = ctx.state
  const before = player.heat
  const from = player.band
  player.heat = Math.min(Math.max(Math.floor(value), 0), heatCap(ctx))
  const to = player.band
  if (from !== to) ctx.emit({ type: 'heatBandChanged', from, to, x: player.x, z: player.z })
  if (player.heat === HEAT.max && before < HEAT.max) openBoil(ctx)
}

/**
 * 12단계의 앞부분. 시간 감쇠와 식힘 효과 가운데 큰 것 하나로 식는다.
 * 감쇠는 마지막 직접 적중에서 유예가 지나면 초당 60이고, 식힘은 유예 없이 0까지 식힌다
 */
export function decayHeat(ctx: SimContext): void {
  const { tick, player, wave, run } = ctx.state
  const { rules, boil } = player
  const drain = feelDrain(ctx)
  // 창이 흐르는 동안에는 1,000에 고정된다
  if (isHeld(ctx) || boil.state === 'running') return
  // 마지막 적을 죽이며 연 창은 쓸 적이 없다. 다음 판이 올 때까지 멈춘 채로 둔다
  if (boil.state === 'held' && wave?.phase === 'rest' && !wave.held) player.boilHeldAt = tick
  const decays =
    tick - Math.max(player.hitAt, player.boilHeldAt) > rules.decayGraceTicks &&
    player.heat > rules.decayFloor &&
    !effectOf(run, 'boon.fullForge')
  const decay = decays ? HEAT.decayPerSec : 0
  // 식힘은 겹쳐도 가장 큰 것 하나만 듣는다. 식힘 정예도 여기서 견준다
  const cool = Math.max(player.bankDepth ? BANK.coolPerSec : 0, drain)
  const floor = cool > decay ? 0 : rules.decayFloor
  if (decay + cool === 0 || player.heat <= floor) return
  player.heatDebt += Math.max(decay, cool)
  while (player.heatDebt >= TICKS_PER_SEC && player.heat > floor) {
    player.heatDebt -= TICKS_PER_SEC
    loseHeat(ctx, 1)
  }
  // 바닥에 닿아 다 갚지 못한 몫을 다음에 얻은 열기에서 받아 내지 않는다
  player.heatDebt %= TICKS_PER_SEC
}
