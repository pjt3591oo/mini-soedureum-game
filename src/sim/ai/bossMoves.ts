// 도편수 셋이 함께 쓰는 동작의 틀: 그로기, 막 바꿈, 공격의 구간, 예고와 판정. 무엇을 언제 고르는지는 도편수마다의 파일이 정한다.
import { enemyDamage } from '../../data/balance.ts'
import { bossAttackOf, FOREMAN, YARDS } from '../../data/bosses.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import type { BossAttackId } from '../../shared/ids.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { EntityRef, Shape, Vec2 } from '../../shared/types.ts'
import { hasStatus, isDisabled, statusLeft } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { hitPlayer } from '../player/hurt.ts'
import { overlapsShape } from '../world/shapes.ts'
import { enterMode, startEnemyMotion, wallBetween } from './attacks.ts'
import { countGust } from './bellowsYard.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState } from './foremanState.ts'
import { cancelHazard, cancelOwned, rolledOut } from './hazards.ts'
import { countBeat } from './ringerBeat.ts'
import { stand } from './steer.ts'

/** 위에서 떨어지거나 넘어가 벽에 막히지 않는 공격. 맞은 방향도 예고의 자리에서 잰다. 돌풍은 모루 뒤에 숨은 손을 몰아낸다 */
const FALLING: ReadonlySet<BossAttackId> = new Set([
  'attack.coalToss',
  'attack.oilPour',
  'attack.gust',
  'attack.anvilLeap',
  // 소리는 벽과 종을 지난다
  'attack.tollRing',
  'attack.bellFall',
])

/** 외피판이 다 깨진 도편수를 주저앉히고, 끝나면 판을 다시 덮는다. 주저앉아 있으면 true다 */
export function stayGroggy(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): boolean {
  const { boss } = foreman
  const { x, z } = enemy
  if (hasStatus(enemy, 'status.groggy')) {
    if (enemy.mode !== 'disabled') {
      const ticks = statusLeft(enemy, 'status.groggy')
      dropAttack(ctx, foreman)
      enterMode(enemy, 'disabled')
      startEnemyMotion(enemy, 'groggy', ticks)
      enemy.moveX = 0
      enemy.moveZ = 0
      ctx.emit({ type: 'bossGroggy', boss, ticks, x, z })
    } else if (!enemy.frozen) enemy.motionTick = Math.min(enemy.motionTick + 1, enemy.motionTicks)
    return true
  }
  if (enemy.mode === 'disabled') {
    enemy.plates = enemy.platesMax
    enemy.restLeft = YARDS[boss].firstRestTicks
    const { guardTicks } = YARDS[boss]
    if (guardTicks) foreman.guardUntil = foreman.clock + guardTicks
    enterMode(enemy, 'chase')
    ctx.emit({ type: 'bossPlatesRestored', boss, plates: enemy.plates, x, z })
  }
  return false
}

/** 몸의 시계를 1틱 돌린다. 히트스톱이면 부르지 않는다 */
export function tickBody(enemy: EnemyState): void {
  if (enemy.restLeft > 0) enemy.restLeft -= 1
  enemy.modeTicks += 1
  enemy.motionTick += 1
}

/** 하던 공격을 마친 뒤에 부른다 */
export function turnPhase(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  if (foreman.phase !== 0 || enemy.health01 > FOREMAN.phaseTwoAt) return
  foreman.phase = 1
  const { x, z } = enemy
  ctx.emit({ type: 'bossPhase', boss: foreman.boss, phase: 1, x, z })
}

/** 서서 공격 동작을 시작한다 */
export function begin(foreman: ForemanState, enemy: EnemyState, attack: BossAttackId): void {
  foreman.attack = attack
  enemy.moveX = 0
  enemy.moveZ = 0
  enterMode(enemy, 'windup')
  startEnemyMotion(enemy, `${attack}.windup`, bossAttackOf(attack).windupTicks)
}

/** 하던 공격과 그 예고를 버린다. 재바람은 몸과 따로 분다 */
export function dropAttack(ctx: SimContext, foreman: ForemanState): void {
  foreman.attack = null
  cancelOwned(ctx, foreman.target, foreman.wind)
}

/** 공격의 다음 구간으로 넘어간다. 다 끝났으면 true다. `ticks`는 표와 다른 길이다 */
export function passStage(
  foreman: ForemanState,
  enemy: EnemyState,
  ticks: { strike?: number; recover?: number } = {},
): boolean {
  const { attack } = foreman
  if (!attack) return true
  if (enemy.motionTick <= enemy.motionTicks) return false
  const { strikeTicks, recoverTicks, restTicks } = bossAttackOf(attack)
  if (enemy.mode === 'windup') {
    enterMode(enemy, 'strike')
    startEnemyMotion(enemy, `${attack}.strike`, ticks.strike ?? strikeTicks)
    return false
  }
  if (enemy.mode === 'strike') {
    enterMode(enemy, 'recover')
    startEnemyMotion(enemy, `${attack}.recover`, ticks.recover ?? recoverTicks)
    return false
  }
  foreman.attack = null
  enemy.restLeft = Math.max(enemy.restLeft, restTicks)
  enterMode(enemy, 'chase')
  return true
}

/** 예고 하나를 놓는다. 풀이 가득 찼으면 놓지 않는다 */
export function placeHazard(
  ctx: SimContext,
  foreman: ForemanState,
  attack: BossAttackId,
  { x, z }: Readonly<Vec2>,
  facing: number,
  ticks = bossAttackOf(attack).windupTicks,
  /** 표와 다른 도형과, 고리면 비어 있는 안쪽 */
  own: { shape?: Shape; inner?: number } = {},
): EntityRef | null {
  const { hazards } = ctx.state
  const index = hazards.acquire()
  if (index < 0) return null
  const { shape: usual, ground, damageMul } = bossAttackOf(attack)
  const shape = own.shape ?? usual
  const { inner } = own
  const hazard = hazards.items[index]
  Object.assign(hazard, { attack, shape, x, z, facing, ground, elapsed: 0, total: ticks })
  hazard.damage = enemyDamage(foreman.level) * damageMul
  hazard.owner = { ...foreman.target }
  if (inner !== undefined) hazard.inner = inner
  const ref = { index, gen: hazard.gen }
  if (shape) {
    ctx.emit({
      ...{ type: 'telegraphStarted', hazard: ref, attack, shape, x, z, facing, ground, ticks },
      ...(inner !== undefined && { inner }),
    })
  }
  return ref
}

/** 10단계(세계 틱). 도형이 있는 예고 하나를 진행하고, 이 틱에 판정했으면 true다. 재바람과 찬바람은 도편수마다의 `tick`이 한다 */
export function resolveBossHazard(ctx: SimContext, index: number): boolean {
  const { hazards, enemies, player } = ctx.state
  const hazard = hazards.items[index]
  const { shape, attack, x, z, facing, ground, damage } = hazard
  if (!shape || attack === 'attack.coldBlast') return false
  // 진자는 예고가 아니라 지나가는 추가 때린다(ai/bellTongue.ts)
  if (attack === 'attack.pendulum' || attack === 'attack.pendulumReturn') return false
  // 굴림바퀴의 띠도 예고일 뿐이다(ai/millWheel.ts)
  if (attack === 'attack.wheelRoll') return false
  const ref = { index, gen: hazard.gen }
  const owner = hazard.owner && enemies.get(hazard.owner)
  if (!owner?.isTarget || isDisabled(owner)) {
    cancelHazard(ctx, ref)
    return false
  }
  if (owner.frozen) return false
  hazard.elapsed += 1
  if (hazard.elapsed < hazard.total) return false
  const falls = FALLING.has(attack as BossAttackId)
  const charges = attack === 'attack.potCharge'
  const { inner } = hazard
  // 고리의 빈 안쪽에 선 손은 비킨 것이다
  const isInside = inner !== undefined && distance(hazard, player) <= inner
  const reached =
    !isInside &&
    (overlapsShape(shape, x, z, facing, player.x, player.z, PLAYER_RADIUS) ||
      rolledOut(player, hazard)) &&
    // 들이받는 몸은 이미 앞으로 나가 있다. 떠난 자리에서 잰다
    (falls || !wallBetween(ctx.world, charges ? hazard : owner, player))
  const from = charges ? facing : angleTo(falls ? hazard : owner, player)
  const { knockback } = bossAttackOf(attack as BossAttackId)
  const by = hazard.owner
  const blow = { damage, level: owner.level, facing: from, ground, knockback, by, attack }
  const hit = reached && hitPlayer(ctx, blow) === 'hit'
  hazards.release(index)
  delete hazard.inner
  const { bellows, ringer } = ctx.state.boss ?? {}
  if (ringer && attack === 'attack.tollRing') countBeat(ringer)
  if (bellows && attack === 'attack.gust') countGust(bellows, hit)
  ctx.emit({
    ...{ type: 'attackStruck', hazard: ref, attack, shape, x, z, facing, ground, hit },
    ...(inner !== undefined && { inner }),
  })
  return true
}

/** 걸어서는 터를 벗어나지 않는다. 굴이 연 싸움은 플레이어가 멀어져도 처음으로 돌지 않는다 */
export function holdYard(foreman: ForemanState, enemy: EnemyState, yardRadius: number): void {
  if (distance(foreman, enemy) < yardRadius - enemy.radius) return
  const x = enemy.x - foreman.x
  const z = enemy.z - foreman.z
  if (x * enemy.moveX + z * enemy.moveZ > 0) stand(enemy)
}
