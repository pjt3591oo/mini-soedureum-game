// 방울의 훅(06의 8.4절). 찬 방울은 `wears(player, id)`(player/build.ts)로 묻는다.
import { ASH_WIND_POUCH, BELLOWS_LUNG, BOILING_LUG } from '../../data/chimes.ts'
import { attackOf, enemyOf } from '../../data/enemies.ts'
import { MEDIUMS } from '../../data/mediums.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleTo, distance } from '../../shared/math.ts'
import { enterMode, interruptAttack } from '../ai/attacks.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { wears } from '../player/build.ts'
import { moveBody } from '../world/collide.ts'
import { countBranchKill } from './branches.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { startField } from './fields.ts'
import { loseHeat } from './heat.ts'
import { addStatus } from './status.ts'
import { countUniqueKill } from './uniqueWork.ts'

/** 13단계에서 죽은 적마다 칸을 비우기 직전에 부른다. 처치 수단은 따지지 않는다 */
export function onEnemyDeath(ctx: SimContext, enemy: EnemyState): void {
  const { player } = ctx.state
  countUniqueKill(ctx, enemy)
  countBranchKill(ctx, enemy)
  // 옮겨붙는 뜨임. 그 담금으로 방금 얻은 뜨임도 친다
  if (player.tempers.length === 0 || !wears(player, 'rattle.spreadingTemper')) return
  startField(ctx, MEDIUMS[enemy.medium].spreadField, enemy.x, enemy.z, 0)
}

/**
 * 재바람 주머니. 구르기를 시작할 때 가까이서 예고 중인 공격을 모두 끊고 열기를 한 번 쓴다. 끓는 동안에는 쓰지 않는다.
 * 보스와 덩이쇠의 공격은 끊지 못한다
 */
export function cutAttacks(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  const { heatFrom, heatCost, reach, staggerTicks } = ASH_WIND_POUCH
  if (player.heat < heatFrom || !wears(player, 'rattle.ashWindPouch')) return
  const before = player.heat
  let paid = false
  enemies.items.forEach((enemy, index) => {
    if (!enemy.isTarget || enemy.mode !== 'windup' || !enemy.attack) return
    if (enemyOf(enemy.id).boss || attackOf(enemy.attack).uncut) return
    if (distance(player, enemy) - enemy.radius > reach) return
    if (!paid) loseHeat(ctx, heatCost)
    const heat = paid ? 0 : before - player.heat
    paid = true
    interruptAttack(ctx, index)
    enterMode(enemy, 'chase')
    addStatus(enemy, 'status.stagger', staggerTicks)
    const { gen, x, z } = enemy
    ctx.emit({ type: 'attackCut', target: { index, gen }, heat, x, z })
  })
}

/** 끓는 솥귀. 끓음 안의 약공격이 불고랑을 남기는가. 이미 남기는 타격에 겹쳐 만들지 않는 것은 부르는 쪽이 한다 */
export const scorchesFloor = ({ player }: SimContext['state']): boolean =>
  player.boil.state !== 'none' && wears(player, 'rattle.boilingLug')

const caught: number[] = []

/**
 * 끓는 솥귀. 헛김이 난 자리의 둘레를 터뜨린다. 터뜨렸으면 true이고, 그때 플레이어는 굳지 않는다.
 * 열기를 0으로 하기 전에 부른다. 끓던 열색 그대로라 외피판의 감소를 무시한다
 */
export function burstFizzle(ctx: SimContext): boolean {
  const { player, enemies } = ctx.state
  if (!wears(player, 'rattle.boilingLug')) return false
  const { radius, power } = BOILING_LUG
  const { x, z } = player
  ctx.bodies.queryCircle(x, z, radius, caught)
  for (const index of caught) {
    const enemy = enemies.items[index]
    const amount = power * playerPower(player) * takenFactor(player, enemy)
    const facing = angleTo(player, enemy)
    damageEnemy(ctx, index, { amount, source: 'quench', step: 0, critical: false, facing })
  }
  strikeMoths(ctx, { kind: 'circle', radius }, x, z, 0, 'quench')
  ctx.emit({ type: 'fizzleBurst', radius, x, z })
  return true
}

/** 풀무 허파. 모으는 동안 세계 틱마다 곁의 적을 끈다. 적이 하던 일은 끊지 않고 몸만 옮긴다 */
export function drawIn({ state, world }: SimContext): void {
  const { player, enemies, worldTicks } = state
  if (!worldTicks || !wears(player, 'rattle.bellowsLung')) return
  for (const enemy of enemies.items) {
    if (!enemy.isTarget || enemy.frozen || enemyOf(enemy.id).immune.includes('status.displaced'))
      continue
    const gap = distance(player, enemy) - enemy.radius - PLAYER_RADIUS
    // 닿은 몸은 더 끌지 않는다
    if (gap <= 0 || gap > BELLOWS_LUNG.reach) continue
    const toward = angleTo(enemy, player)
    const step = Math.min(BELLOWS_LUNG.pull / TICKS_PER_SEC, gap)
    moveBody(world, enemy, step * Math.cos(toward), step * Math.sin(toward), enemy.radius)
  }
}

/** 풀무 허파. 모아 친 강공격이 적중했을 때 더 얻는 열기. 센박의 3타는 모으지 않아 부르지 않는다 */
export const lungHeat = ({ player }: SimContext['state']): number =>
  wears(player, 'rattle.bellowsLung') ? BELLOWS_LUNG.heat : 0
