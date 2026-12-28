import { enemyOf } from '../../data/enemies.ts'
import { breakUrn, leaveSpark, remainsOf } from '../ai/deepFoes.ts'
import { leaveSlick } from '../ai/foeFields.ts'
import { fallForeman, standsOn } from '../ai/foreman.ts'
import { isSwarm } from '../ai/moths.ts'
import { layPuddle, puddleOf } from '../ai/regionFoes.ts'
import { removeEnemy } from '../ai/spawn.ts'
import { recordDeath } from '../ai/wake.ts'
import { flightOf, launchBody } from '../combat/fling.ts'
import { onEnemyDeath } from '../combat/rattles.ts'
import type { SimContext } from '../context.ts'
import { settleDelveKill } from '../delve/reward.ts'
import { leaveWave } from '../pond/altar.ts'
import { leaveEcho } from '../pond/echo.ts'
import { leavePit, pitOf, tellPit } from '../pond/pits.ts'
import { payKill, paySwarm } from '../pond/rewards.ts'
import { countQuestKill } from '../quests/tasks.ts'

/** 13단계. 생명이 0 이하인 적을 번호 순으로 치우고 보상을 준다 */
export function settleDeaths(ctx: SimContext): void {
  const { run } = ctx.state
  const { items } = ctx.state.enemies
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    if (!enemy.alive || enemy.health > 0 || standsOn(ctx, index)) continue
    const pit = run ? pitOf(ctx, index) : null
    const paid = run ? leavePit(ctx, run, index) : false
    if (isSwarm(enemy)) {
      // 마리마다 이미 알렸다. 남은 것은 무리의 셈과 보상이다
      recordDeath(ctx, index)
      const { gen } = enemy
      removeEnemy(ctx, index)
      if (run) paySwarm(ctx, run, enemy, leaveWave(run, index, gen) || paid)
      if (pit) tellPit(ctx, pit, enemy)
      continue
    }
    onEnemyDeath(ctx, enemy)
    recordDeath(ctx, index)
    const remains = remainsOf(enemy)
    const puddle = puddleOf(enemy)
    // 날아간 몸이 남기는 것은 떨어진 자리에서 난다. 보상과 셈은 여기서 끝낸다
    const flight = flightOf(ctx, index, remains, puddle)
    const isSpent = leaveSpark(ctx, enemy, flight !== null)
    if (puddle > 0 && !flight) layPuddle(ctx, enemy, puddle)
    if (!flight && enemy.lastHit.source !== 'debug') leaveSlick(ctx, enemy.id, enemy)
    const { id, medium, x, z, gen, lastHit } = enemy
    removeEnemy(ctx, index)
    ctx.emit({
      ...{ type: 'enemyDied', target: { index, gen }, id, medium, x, z, ...lastHit },
      ...(flight && { flung: true as const }),
    })
    if (flight) launchBody(ctx, flight)
    if (!run) {
      if (!flight) breakUrn(ctx, remains)
      continue
    }
    if (enemyOf(id).boss) {
      fallForeman(ctx, run, enemy)
      continue
    }
    // 칸은 비었지만 다음에 깨어날 때까지 값이 남아 있다
    const isPaid = leaveWave(run, index, gen) || paid || enemy.fuel === true
    if (!isSpent) payKill(ctx, run, enemy, isPaid)
    countQuestKill(ctx, run, enemy)
    leaveEcho(ctx, enemy)
    settleDelveKill(ctx, run, enemy)
    if (pit) tellPit(ctx, pit, enemy)
    // 조각이 방금 비운 칸을 쓴다. 쓰러진 적의 값을 다 읽은 뒤다
    if (!flight) breakUrn(ctx, remains)
  }
}
