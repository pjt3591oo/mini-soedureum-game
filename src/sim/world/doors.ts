// 회차 안에서 문과 둑을 바꾼다(06의 9.3절). 언제 바꿀지는 부르는 쪽이 정한다. 식은 쇠문은 M2-5, 쐐기 의식은 M3이다.
import { enemyOf } from '../../data/enemies.ts'
import type { BankId } from '../../shared/ids.ts'
import type { SimContext } from '../context.ts'
import { pushFromBank } from './land.ts'
import { clearsAt, isGateOpen } from './progress.ts'

/** 문 하나를 여닫는다. 충돌체와 막힌 칸이 함께 바뀌고 다음 4단계가 흐름장을 다시 만든다. 없는 문이면 false다 */
export function setGate({ state, flow }: SimContext, id: string, open: boolean): boolean {
  if (!state.land || !Object.hasOwn(state.land.gates, id)) return false
  if (state.land.gates[id] !== open) flow.stale = true
  state.land.gates[id] = open
  return true
}

/**
 * 꺾은 도편수와 쐐기에 달린 문을 다시 정한다. 쐐기를 들면 다른 도편수의 터가 닫히고, 박으면 열린다(01의 14.4절).
 * 달구는 문은 그대로 둔다
 */
export function setProgressGates(ctx: SimContext, holding: boolean): void {
  const { land } = ctx.world
  if (!ctx.state.land || !land) return
  const progress = { slain: ctx.state.land.beaten, holding, coldGateOpen: true }
  for (const gate of land.layout.gates) {
    if (gate.opens.need === 'heatable' || gate.opens.need === 'cleared') continue
    setGate(ctx, gate.id, isGateOpen(land.layout, gate, progress))
  }
}

/** 그을음 단을 정한다. 둑이 그에 맞춰 걷힌다. 땅이 없는 월드면 false다 */
export function setSootStage({ state, world, flow }: SimContext, stage: 0 | 1 | 2 | 3): boolean {
  if (!state.land || !world.land) return false
  const { banks } = state.land
  state.land.sootStage = stage
  for (const id of Object.keys(banks) as BankId[])
    banks[id] = clearsAt(world.land.layout, id, stage)
  flow.stale = true
  // 단은 놀이에서 내려가기만 한다. 기록과 시험에서 둑이 몸 위로 닫히면 멈추는 깊이까지 바로 물린다
  for (const enemy of state.enemies.items) {
    if (enemy.alive && !enemyOf(enemy.id).hung) pushFromBank(world.land, enemy)
  }
  return true
}
