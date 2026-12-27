// 되울림 말뚝(02의 11절, spec/growth.md의 5.2절). 자리와 남은 세계 틱은 `player.stake`에 있고 하나만 선다.
import { enemyOf } from '../../data/enemies.ts'
import { STAKE } from '../../data/learnedSkills.ts'
import { SLOW } from '../../data/mediums.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { Shape } from '../../shared/types.ts'
import { enterMode, tryAttack } from '../ai/attacks.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import { walkTo } from '../ai/steer.ts'
import type { SimContext } from '../context.ts'
import type { StakeState } from '../player/playerState.ts'
import { overlapsShape } from '../world/shapes.ts'
import { branchField } from './branches.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { branchOf } from './effects.ts'
import { skillShare } from './skillShare.ts'
import { addStatus } from './status.ts'

const STAKE_ID = 'skill.echoStake'
/** 말뚝의 몸(m) */
const BODY = 0.3

/** 질의 결과. 틱마다 다시 쓴다 */
const hits: number[] = []

/** 약공격이나 강공격이 적중한 휘두름마다 말뚝 둘레가 운다. 열기도 유예도 치명타도 없다 */
export function ringStake(ctx: SimContext): void {
  const { player } = ctx.state
  const { stake } = player
  if (!stake) return
  ringAt(ctx, stake)
  // 맺은 말뚝은 앞의 말뚝도 함께 운다
  const link = branchField(ctx, STAKE_ID)
  if (link) ringAt(ctx, link)
}

function ringAt(ctx: SimContext, stake: Pick<StakeState, 'x' | 'z' | 'heated'>): void {
  const { player, enemies, run } = ctx.state
  const { x, z, heated } = stake
  const radius = branchOf(run, STAKE_ID) === 'b' ? STAKE.denseRadius : STAKE.radius
  const shape = { kind: 'circle', radius } as const
  ctx.emit({ type: 'skillStruck', skill: STAKE_ID, shape, facing: 0, x, z })
  strikeMoths(ctx, shape, x, z, 0, 'skill')
  ctx.bodies.queryCircle(x, z, radius, hits)
  const power = STAKE.power * skillShare(ctx.state, STAKE_ID) * playerPower(player)
  for (const index of hits) {
    if (isCovered(ctx, index)) continue
    const enemy = enemies.items[index]
    const amount = power * takenFactor(player, enemy)
    const facing = angleTo(stake, enemy)
    const hit = { amount, source: 'skill', step: 0, critical: false, facing } as const
    if (!damageEnemy(ctx, index, hit) && heated) slowByStake(enemy)
  }
}

/** 11단계(세계 틱) */
export function tickStake({ state: { player } }: SimContext): void {
  if (player.stake && --player.stake.left <= 0) delete player.stake
}

/** 말뚝을 때린 적이 느려진다 */
export const slowByStake = (enemy: EnemyState): boolean =>
  addStatus(enemy, 'status.slow', STAKE.slow.ticks, SLOW)

/** 적의 공격이 말뚝에 닿았는가 */
export function stakeStruck(
  { state: { player } }: SimContext,
  shape: Readonly<Shape>,
  x: number,
  z: number,
  facing: number,
): boolean {
  const { stake } = player
  return !!stake && overlapsShape(shape, x, z, facing, stake.x, stake.z, BODY)
}

/** 5단계. 말뚝 가까이의 적은 플레이어 대신 말뚝을 노린다. 미끼에 면역이면 아니다. 노렸으면 true다 */
export function seekStake(ctx: SimContext, index: number): boolean {
  const { player, enemies } = ctx.state
  const { stake } = player
  if (!stake) return false
  const enemy = enemies.items[index]
  if (distance(enemy, stake) > STAKE.lure[stake.heated ? 1 : 0]) return false
  if (enemyOf(enemy.id).immune.includes('status.lured')) return false
  // 이 틱에 1이 줄고 다음 세계 틱까지 남는다
  addStatus(enemy, 'status.lured', 2)
  if (tryAttack(ctx, index, stake)) return true
  if (enemy.mode !== 'chase') enterMode(enemy, 'chase')
  walkTo(ctx, index, stake)
  if (distance(enemy, stake) <= enemy.radius + BODY + 0.4) {
    enemy.moveX = 0
    enemy.moveZ = 0
  }
  return true
}
