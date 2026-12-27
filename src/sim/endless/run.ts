// 바닥 없는 거푸집(02의 8.7절). 방의 진행은 도전 굴의 것(delve/run.ts)을 그대로 쓰고, 여기서는 층을 잇는다.
import { ENDLESS } from '../../data/endless.ts'
import type { DelveGateId } from '../../shared/delve.ts'
import type { EndlessResult } from '../../shared/goals.ts'
import type { DeepReadonly, RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { delveLock } from '../delve/offer.ts'
import { clearField, gateHere, settleIn, takeGround } from '../delve/run.ts'
import { type DelveState, newDelve } from '../delve/state.ts'
import { canEcho } from '../echo/tier.ts'
import { dropFieldEvent } from '../events/fieldEvent.ts'
import { addCount, bestFloor } from '../goals/counts.ts'
import { resetAltar } from '../pond/altar.ts'
import { requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import { blessingsFor, floorEnd, floorPick, floorSeed, isBossFloor, withBlessing } from './build.ts'
import { openFloorChest, payFloor } from './reward.ts'
import type { EndlessState } from './state.ts'

/** 입구에서 든다. 거절하면 상태는 그대로다 */
export function askEndless(ctx: SimContext, run: RunState): RejectReason | null {
  const gate = gateHere(ctx.state)
  if (!gate || ctx.state.player.health <= 0 || !canEcho(run)) return 'unavailable'
  const lock = delveLock(ctx.state, run)
  if (lock) return lock === 'shut' ? 'unavailable' : lock
  enterEndless(ctx, run, gate, 1)
  return null
}

/** `floor`는 1이다. 디버그 명령만 다른 층에서 연다 */
export function enterEndless(
  ctx: SimContext,
  run: RunState,
  gate: DelveGateId,
  floor: number,
): void {
  resetAltar(ctx, run)
  dropFieldEvent(ctx, run)
  delete run.tongueAct
  const descent = run.goals?.counts?.descents ?? 0
  addCount(run, 'descents')
  standOnFloor(ctx, run, gate, {
    ...{ floor, descent, blessings: [], offer: null, cleared: 0, before: bestFloor(run) },
    ...{ ticks: 0, from: { kills: run.kills, items: run.itemsTaken, scrap: run.scrap } },
    ...{ named: [], ...(floor > 1 && { wet: true as const }) },
    work: { wait: {}, due: [], corpses: 0, rain: 0 },
  })
}

/** 한 층을 새로 짓고 어귀에 선다. 굴의 객체가 새것이라 지도와 월드도 새로 만들어진다 */
function standOnFloor(
  ctx: SimContext,
  run: RunState,
  gate: DelveGateId,
  endless: EndlessState,
): void {
  const { player } = ctx.state
  const { floor } = endless
  clearField(ctx)
  takeGround(ctx, run)
  delete player.dimmed
  const seed = floorSeed(run, endless)
  const delve: DelveState = {
    ...newDelve(gate, seed, floorEnd(run, endless), floorPick(seed)),
    ...{ depth: ENDLESS.tier(floor), level: ENDLESS.level(floor), flask: player.flask.charges },
    from: { kills: run.kills, items: run.itemsTaken, scrap: run.scrap },
    named: endless.named,
    endless,
  }
  settleIn(ctx, run, delve)
  const boss = isBossFloor(floor)
  const { x, z } = player
  ctx.emit({ type: 'floorEntered', gate, floor, boss, x, z })
  requestSave(ctx, run, 'delve')
}

/** 끝 방을 치웠다. 보상을 주고 덕 셋을 내놓는다 */
export function clearFloor(
  ctx: SimContext,
  run: RunState,
  delve: DelveState,
  endless: EndlessState,
  { x, z }: { x: number; z: number },
): void {
  const { floor } = endless
  const chest = isBossFloor(floor)
  if (chest) delve.chests = [{ x, z, open: false, extra: false }]
  endless.cleared = floor
  endless.offer = blessingsFor(delve.seed, endless)
  ctx.emit({ type: 'delveWon', fast: false, ticks: delve.ticks, x, z, floor })
  ctx.emit({ type: 'floorCleared', floor, chest, x, z })
  payFloor(ctx, run, delve)
  requestSave(ctx, run, 'delve')
}

/** 두고 가는 상자는 떠나기 전에 연다. 확정 보상을 잃지 않는다 */
export function openLeft(ctx: SimContext, run: RunState): void {
  const { delve } = run
  if (!delve?.endless) return
  for (const chest of delve.chests) {
    if (!chest.open) openFloorChest(ctx, run, delve, delve.endless, chest)
  }
}

export function takeBlessing(ctx: SimContext, run: RunState, index: number): RejectReason | null {
  const { player } = ctx.state
  const { delve } = run
  const endless = delve?.endless
  if (!Number.isInteger(index) || index < 0) return 'invalid'
  if (!delve || !endless?.offer || player.health <= 0) return 'unavailable'
  const card = endless.offer[index + 0]
  if (!card) return 'invalid'
  openLeft(ctx, run)
  const { x, z } = player
  const { id: blessing, stack } = card
  const next: EndlessState = {
    ...endless,
    ...{ floor: endless.floor + 1, blessings: withBlessing(endless, card), offer: null },
    ticks: endless.ticks + delve.ticks,
    named: delve.named,
    work: { ...endless.work, due: [] },
  }
  delve.endless = next
  refreshGear(player, run)
  ctx.emit({ type: 'blessingTaken', blessing, stack, x, z })
  const { health, flask } = ENDLESS.rest
  player.health = Math.min(player.health + health * player.healthMax, player.healthMax)
  player.flask.charges = Math.min(player.flask.charges + flask, player.flask.max)
  standOnFloor(ctx, run, delve.gate, next)
  return null
}

export const resultOf = ({
  cleared,
  before,
  blessings,
}: DeepReadonly<EndlessState>): EndlessResult => ({
  ...{ floor: cleared, isBest: cleared > before },
  blessings: blessings.map((each) => ({ ...each })),
})
