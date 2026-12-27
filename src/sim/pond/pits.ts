// 거푸집 굴의 진행(02의 8.1절): 적을 모두 치우면 시렁에서 방울을 고르고, 고르면 굴이 끝난다.
import { RACK_CHOICES, RACK_RATTLES } from '../../data/chimes.ts'
import type { PoiId } from '../../shared/ids.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import { addSorted, countLiving } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import type { Land, LandState } from '../world/land.ts'
import { isPit, pitMark } from '../world/pits.ts'
import { paySite } from './rewards.ts'
import type { RunState } from './run.ts'

/** 13단계. 무리에서 빼기 전에 부른다. 굴의 자리면 쓰러진 것을 적고, 이미 보상을 주었으면 true다 */
export function leavePit({ state, world }: SimContext, run: RunState, slot: number): boolean {
  const { land: now } = state
  if (!now || !world.land) return false
  const { pack, member } = now.owners[slot]
  const mark = pack < 0 ? null : pitMark(world.land.spawns[pack], member)
  if (!mark) return false
  if (run.spentSpawns.includes(mark)) return true
  addSorted(run.spentSpawns, mark)
  return false
}

/** 굴의 적이 하나도 남지 않았는가 */
export const isPitCleared = ({ spawns }: Land, now: DeepReadonly<LandState>, pit: PoiId): boolean =>
  spawns.every((spawn, index) => spawn.place !== pit || countLiving(now, spawn, index) === 0)

/** 이 칸의 적이 사는 굴. 죽음을 적기 전에 묻는다. 굴의 적이 아니면 null이다 */
export function pitOf({ state, world }: SimContext, slot: number): PoiId | null {
  const pack = state.land?.owners[slot].pack ?? -1
  const place = pack < 0 ? undefined : world.land?.spawns[pack].place
  return place !== undefined && isPit(place) ? place : null
}

/** 13단계. 죽음을 적은 뒤에 부른다. 마지막 적이었으면 알린다 */
export function tellPit(ctx: SimContext, pit: PoiId, { x, z }: Readonly<Vec2>): void {
  const { state, world } = ctx
  if (!state.land || !world.land || !isPitCleared(world.land, state.land, pit)) return
  ctx.emit({ type: 'pitCleared', pit, x, z })
  // 방울을 이미 고른 굴은 되울림에서 장비와 재료를 준다. 아직이면 시렁이 그대로 방울을 준다
  const { run } = state
  if (run?.echo && run.done.includes(pit)) paySite(ctx, run, pit, { x, z })
}

/** 시렁에 걸린 방울의 수. 고른 뒤에는 남은 것을 거둔다 */
export const rattlesIn = ({ done, rattles }: DeepReadonly<RunState>, pit: PoiId) =>
  (done.includes(pit)
    ? 0
    : Math.min(RACK_CHOICES, RACK_RATTLES.filter((id) => !rattles.includes(id)).length)) as
    | 0
    | 1
    | 2
    | 3
