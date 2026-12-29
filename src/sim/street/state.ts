// 거리의 상태와 저장(06의 12.2절). 무리의 상태는 골짜기와 같은 모양을 따로 갖는다. 밖에 있는 동안에도 남아 다시 차는 때를 센다.
import { STREET_BELL, STREET_OPENS_AT } from '../../data/street.ts'
import { STREET_MAP } from '../../data/world/streetMap.ts'
import type { ForemanId, PoiId } from '../../shared/ids.ts'
import type { StreetSave } from '../../shared/street.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import type { RunState } from '../pond/run.ts'
import { createLandState, type LandState } from '../world/land.ts'
import { streetLand } from './world.ts'

export interface StreetState {
  /** 지금 거리에 있다. 그동안 땅은 거리의 것이다 */
  inside: boolean
  entered: number
  /** 거리의 무리, 울린 종(`rung`), 처치한 정예(`deadElites`) */
  land: LandState
  read: boolean
  /** 연 상자. ID 순이다 */
  chests: PoiId[]
}

export const chestId = (index: number): PoiId => STREET_MAP.chests[index].id as PoiId

export function createStreet(
  enemies: number,
  beaten: readonly ForemanId[],
  tier: number,
  save?: DeepReadonly<StreetSave>,
): StreetState {
  return {
    ...{ inside: save?.inside ?? false, entered: save?.entered ?? 0, read: save?.read ?? false },
    chests: (save?.chests ?? []).map(chestId).sort(),
    land: createLandState(streetLand(), enemies, {
      ...{ slain: beaten, holding: false, coldGateOpen: false, tier },
      ...{ rung: save?.rung ? [STREET_BELL] : [], deadElites: save?.elites ?? [] },
    }),
  }
}

/** 처음 값인 칸은 적지 않는다 */
export function packStreet({ inside, entered, land, read, chests }: DeepReadonly<StreetState>) {
  const opened = STREET_MAP.chests.flatMap(({ id }, i) => (chests.includes(id as PoiId) ? [i] : []))
  const save: StreetSave = {
    entered,
    ...(land.rung.length > 0 && { rung: true }),
    ...(read && { read: true }),
    ...(opened.length > 0 && { chests: opened }),
    ...(land.deadElites.length > 0 && { elites: [...land.deadElites] }),
    ...(inside && { inside: true }),
  }
  return save
}

type Run = DeepReadonly<Pick<RunState, 'street' | 'echo' | 'stage'>>

/** 거리 안에 있으면 그 상태다 */
export const streetIn = <T extends { street?: { inside: boolean } }>(
  run: T | null | undefined,
): T['street'] | undefined => (run?.street?.inside ? run.street : undefined)

/** 입구가 열렸는가 */
export const isStreetOpen = (run: Run, beaten: number): boolean =>
  run.stage.now === 'stage.sunkenStreet' || beaten >= STREET_OPENS_AT || !!run.echo || !!run.street

const BELL_AHEAD = 1.6
/** 울린 곁종 앞, 안 울렸으면 계단 앞. 쓰러지거나 다시 열면 여기 선다 */
export function streetSpot({ land }: DeepReadonly<StreetState>): Vec2 {
  const { bell, start } = STREET_MAP
  if (land.rung.length === 0) return { x: start.x, z: start.z }
  return {
    x: bell.x - BELL_AHEAD * Math.sin(bell.facing),
    z: bell.z + BELL_AHEAD * Math.cos(bell.facing),
  }
}
