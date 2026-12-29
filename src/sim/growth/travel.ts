// 울린 곁종으로 간다(spec/growth.md의 6.1절). 지도에서 고르거나 돌아가는 끈을 쓴다. 편도이고 값이 없다.

import { PLAYER_RADIUS } from '../../data/player.ts'
import { STREET_BELL } from '../../data/street.ts'
import { stageOfPoi } from '../../data/world/stages/index.ts'
import type { PoiId } from '../../shared/ids.ts'
import type { RejectReason } from '../../shared/types.ts'
import { isThreatened } from '../ai/threat.ts'
import { dropBranchWork } from '../combat/branches.ts'
import type { SimContext } from '../context.ts'
import { clearInput } from '../player/intent.ts'
import { endMotion } from '../player/motion.ts'
import { requestSave } from '../pond/rewards.ts'
import { type RunState, returnSpot } from '../pond/run.ts'
import { BELL_IDS } from '../save/catalog.ts'
import { goStage } from '../stage/stage.ts'
import type { SimState } from '../state.ts'
import { goToStreetBell, leaveStreet } from '../street/run.ts'
import { landPlayer } from '../systems/moveAll.ts'
import { placeBody } from '../world/collide.ts'

export function travelLock(
  state: SimState,
  run: RunState,
): 'foe' | 'calm' | 'altar' | 'boss' | null {
  if (state.boss?.fighting) return 'boss'
  if (run.altar || run.delve) return 'altar'
  if (isThreatened(state)) return 'foe'
  return state.safe ? null : 'calm'
}

export function travel(ctx: SimContext, run: RunState, bell: PoiId): RejectReason | null {
  const { state } = ctx
  const isStreet = bell === STREET_BELL
  if (!isStreet && !BELL_IDS.includes(bell)) return 'invalid'
  if (state.player.health <= 0 || state.ending) return 'unavailable'
  const rung = isStreet ? run.street?.land.rung : state.land?.rung
  if (!rung?.includes(bell)) return 'unavailable'
  const lock = travelLock(state, run)
  if (lock) return lock === 'foe' ? 'foe' : 'unavailable'
  const stage = isStreet ? 'stage.sunkenStreet' : stageOfPoi(bell)
  if (stage && stage !== run.stage.now) {
    return goStage(ctx, run, { type: 'goStage', to: stage, ...(!isStreet && { bell }) })
  }
  if (isStreet) goToStreetBell(ctx, run, 'map')
  else returnTo(ctx, run, bell, 'map')
  return null
}

/** 그 종 앞에 선다. 열기, 뜨임, 상태, 쐐기는 그대로 간다. 박아 둔 말뚝과 하던 동작은 남지 않는다 */
export function returnTo(ctx: SimContext, run: RunState, bell: PoiId, by: 'map' | 'cord'): void {
  const { state, world } = ctx
  const { player } = state
  // 거리에 있었으면 먼저 골짜기로 나온다
  leaveStreet(ctx, run)
  if (!world.land) return
  const spot = returnSpot(world.land.layout, bell)
  clearInput(player)
  endMotion(player)
  player.motionTick = 0
  player.glide.left = 0
  player.staggerLater = 0
  player.pulses = []
  player.quenchTarget = null
  delete player.stake
  delete player.rushBack
  dropBranchWork(ctx)
  player.x = spot.x
  player.z = spot.z
  placeBody(world, player, PLAYER_RADIUS)
  landPlayer(ctx)
  run.lastTouched = bell
  ctx.emit({ type: 'travelled', bell, by, x: player.x, z: player.z })
  requestSave(ctx, run, 'bell')
}
