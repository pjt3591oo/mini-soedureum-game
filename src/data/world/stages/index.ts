// 여섯 스테이지의 지도. sim은 `ctx.world.land.layout`을 읽고, 그리고 소리 내고 알리는 쪽은 `stageHere()`를 읽는다.
import type { NpcId, PoiId } from '../../../shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../../shared/stages.ts'
import type { PoiDef } from '../worldDef.ts'
import { CHAR_WOOD_MAP } from './charWood.ts'
import { COLD_RIDGE_MAP } from './coldRidge.ts'
import { GREAT_FOUNDRY_MAP } from './greatFoundry.ts'
import { POND_MAP } from './pond.ts'
import { SLAG_FLAT_MAP } from './slagFlat.ts'
import type { FolkSpot, StageMap } from './stageMap.ts'
import { SUNKEN_STREET_MAP } from './sunkenStreet.ts'

export const STAGE_MAPS: Readonly<Record<StageId, StageMap>> = {
  'stage.pond': POND_MAP,
  'stage.charWood': CHAR_WOOD_MAP,
  'stage.slagFlat': SLAG_FLAT_MAP,
  'stage.coldRidge': COLD_RIDGE_MAP,
  'stage.sunkenStreet': SUNKEN_STREET_MAP,
  'stage.greatFoundry': GREAT_FOUNDRY_MAP,
}

const POIS = new Map<PoiId, { stage: StageId; poi: PoiDef }>(
  STAGE_IDS.flatMap((stage) =>
    STAGE_MAPS[stage].layout.pois.map((poi) => [poi.id, { stage, poi }] as const),
  ),
)
/** 어느 스테이지에 있든 찾는다. 가라앉은 거리 안의 지점은 없다 */
export const findPoi = (id: PoiId) => POIS.get(id)
export const stageOfPoi = (id: PoiId): StageId | null => POIS.get(id)?.stage ?? null

// ── 지금 선 스테이지. 페이지를 여는 동안 하나뿐이고, 무대를 만드는 쪽(app)만 바꾼다. sim은 읽지 않는다 ──

let here: StageId = 'stage.pond'
export const enterStage = (id: StageId): void => {
  here = id
}
export const stageHere = (): StageMap => STAGE_MAPS[here]
export const folkHere = (npc: NpcId): FolkSpot | undefined =>
  stageHere().village.folk.find(({ id }) => id === npc)

/** 스테이지마다 한 번 만들어 두는 값. `const ROADS = perStage(({ layout }) => …)`를 `ROADS()`로 읽는다 */
export function perStage<T>(make: (map: StageMap) => T): () => T {
  const made = new Map<StageId, T>()
  return () => {
    const map = stageHere()
    if (!made.has(map.id)) made.set(map.id, make(map))
    return made.get(map.id) as T
  }
}
