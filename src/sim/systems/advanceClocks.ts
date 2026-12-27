import { ROLL } from '../../data/player.ts'
import type { SimState } from '../state.ts'

/** 2단계. 틱 번호, 슬로모 위상, 히트스톱, 재사용을 1틱 진행하고 이 틱이 세계 틱인지 정한다 */
export function advanceClocks(state: SimState): void {
  state.tick += 1
  state.playTicks += 1

  if (state.slowmoLeft > 0) {
    state.slowmoLeft -= 1
    // 이미 슬로모였으면 위상을 잇는다. 중간에 다시 24틱을 채워도 세계 틱의 간격이 흐트러지지 않는다
    state.slowmoPhase = state.worldTickSpan === 3 ? (((state.slowmoPhase + 1) % 3) as 0 | 1 | 2) : 0
    state.worldTickSpan = 3
  } else {
    state.slowmoPhase = 0
    state.worldTickSpan = 1
  }
  state.worldTicks = state.slowmoPhase === 0

  const { player } = state
  countFreeze(player)
  // 때린 쪽과 맞은 쪽이 함께 멈췄다 함께 풀리도록 적의 히트스톱도 매 틱 센다
  for (const enemy of state.enemies.items) if (enemy.alive) countFreeze(enemy)

  if (player.flaskLock > 0) player.flaskLock -= 1
  for (const skill of player.skills) if (skill.cooldownLeft > 0) skill.cooldownLeft -= 1
  if (player.benched) {
    for (const skill of player.benched) skill.cooldownLeft -= 1
    player.benched = player.benched.filter(({ cooldownLeft }) => cooldownLeft > 0)
    if (player.benched.length === 0) delete player.benched
  }
  // 충전은 한 번에 하나씩 찬다
  if (player.rollRecharge > 0 && --player.rollRecharge === 0) {
    player.rollCharges += 1
    if (player.rollCharges < ROLL.charges)
      player.rollRecharge = player.rollTicks ?? ROLL.rechargeTicks
  }
}

function countFreeze(body: { freezeTicks: number; frozen: boolean }): void {
  body.frozen = body.freezeTicks > 0
  if (body.frozen) body.freezeTicks -= 1
}
