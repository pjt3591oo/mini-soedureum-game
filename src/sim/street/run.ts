// 거리에 들고 나는 일(02의 19.2절). 굴과 같은 차례로 골짜기의 것을 모두 거두고 땅을 바꾼다.

import { USE } from '../../data/places.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { STREET_BELL, STREET_GATE, STREET_REACH } from '../../data/street.ts'
import { STREET_MAP } from '../../data/world/streetMap.ts'
import { distance } from '../../shared/math.ts'
import type { DeepReadonly, RejectReason, Vec2 } from '../../shared/types.ts'
import { resetForeman } from '../ai/foreman.ts'
import { isThreatened } from '../ai/threat.ts'
import { sleepAll } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import { clearField, takeGround } from '../delve/run.ts'
import { tierOf } from '../echo/tier.ts'
import { dropFieldEvent } from '../events/fieldEvent.ts'
import { resetAltar } from '../pond/altar.ts'
import { requestSave } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import type { SimState } from '../state.ts'
import { landPlayer } from '../systems/moveAll.ts'
import { placeBody } from '../world/collide.ts'
import { createStreet, isStreetOpen, streetIn, streetSpot } from './state.ts'

/** 골짜기의 입구에 F를 쓸 수 있는 자리인가. 열리지 않았으면 아니다 */
export function streetHere({ player, run, land }: DeepReadonly<SimState>): boolean {
  if (!run || run.delve || run.street?.inside) return false
  if (run.stage.now !== 'stage.sunkenStreet') return false
  if (!isStreetOpen(run, land?.beaten.length ?? 0)) return false
  return distance(player, STREET_GATE) - STREET_REACH <= USE.reach
}

function standAt(ctx: SimContext, at: Readonly<Vec2>): void {
  const { player } = ctx.state
  player.x = at.x
  player.z = at.z
  placeBody(ctx.world, player, PLAYER_RADIUS)
  landPlayer(ctx)
  ctx.flow.stale = true
}

/** 들어간다. 거절할 까닭은 부르는 쪽이 먼저 본다. `at`을 빼면 계단 앞에 선다 */
export function enterStreet(ctx: SimContext, run: RunState, at?: Readonly<Vec2>): void {
  const { state } = ctx
  const { player, enemies } = state
  resetAltar(ctx, run)
  dropFieldEvent(ctx, run)
  clearField(ctx)
  // 바닥에 두고 가면 사라진다. 떠나는 길에 챙긴다
  takeGround(ctx, run)
  delete run.tongueAct
  const beaten = state.land?.beaten ?? []
  const tier = tierOf(state)
  run.street ??= createStreet(enemies.items.length, beaten, tier)
  const { street } = run
  const first = street.entered === 0
  street.entered += 1
  street.inside = true
  // 레벨과 무리는 그때의 진행을 따른다
  street.land.beaten = [...beaten]
  if (tier > 0) street.land.tier = tier
  standAt(ctx, at ?? STREET_MAP.start)
  if (!at) {
    player.facing = STREET_MAP.start.facing
    player.pfacing = player.facing
  }
  ctx.emit({ type: 'streetEntered', first, x: player.x, z: player.z })
  requestSave(ctx, run, 'street')
}

/** 거리의 것을 거두고 땅을 골짜기로 되돌린다. 몸을 옮기는 것은 부르는 쪽이다 */
function closeStreet(ctx: SimContext, run: RunState): void {
  const { street } = run
  if (!street?.inside) return
  resetForeman(ctx)
  sleepAll(ctx, street.land)
  clearField(ctx)
  takeGround(ctx, run)
  street.inside = false
}

/** 골짜기의 `at`에 선다. 빼면 입구 앞이다 */
export function leaveStreet(ctx: SimContext, run: RunState, at?: Readonly<Vec2>): void {
  if (!run.street?.inside) return
  closeStreet(ctx, run)
  standAt(ctx, at ?? STREET_GATE)
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'streetLeft', x, z })
  requestSave(ctx, run, 'street')
}

/** 거리 안의 곁종으로 간다. 밖에 있었으면 들어간다. 울리지 않았으면 false다 */
export function goToStreetBell(ctx: SimContext, run: RunState, by: 'map' | 'cord'): boolean {
  const { street } = run
  if (!street || street.land.rung.length === 0) return false
  const spot = streetSpot(street)
  if (street.inside) standAt(ctx, spot)
  else enterStreet(ctx, run, spot)
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'travelled', bell: STREET_BELL, by, x, z })
  return true
}

/** 되울림을 새로 시작한다. 무리, 상자, 정예가 돌아온다. 울린 종과 읽은 비문은 남는다. 안에 있으면 선 자리 그대로다 */
export function resetStreet(ctx: SimContext, run: RunState, tier: number): void {
  const { street } = run
  if (!street) return
  if (street.inside) sleepAll(ctx, street.land)
  for (const pack of street.land.packs) Object.assign(pack, { dead: 0, diedAt: -1, cast: null })
  street.land.deadElites = []
  street.land.tier = tier
  street.chests = []
}

const TYPES: readonly string[] = ['enterStreet', 'leaveStreet']
export const isStreetCommand = (command: {
  type: string
}): command is { type: 'enterStreet' | 'leaveStreet' } => TYPES.includes(command.type)

export function applyStreet(
  ctx: SimContext,
  run: RunState,
  command: { type: 'enterStreet' | 'leaveStreet' },
): RejectReason | null {
  const { state } = ctx
  if (state.player.health <= 0 || state.ending) return 'unavailable'
  if (command.type === 'leaveStreet') {
    if (!streetIn(run)) return 'unavailable'
    if (state.boss?.fighting) return 'boss'
    leaveStreet(ctx, run)
    return null
  }
  if (!streetHere(state)) return 'unavailable'
  if (isThreatened(state)) return 'foe'
  enterStreet(ctx, run)
  return null
}
