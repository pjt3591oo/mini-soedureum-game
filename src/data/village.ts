// 마을 사람들과 하는 일. 서는 자리는 스테이지의 지도(`StageVillage.folk`)가 정하고, 그리는 쪽과 말을 거는 쪽이 함께 읽는다.

import type { NpcId, PoiId, TownKey } from '../shared/ids.ts'
import type { StageId } from '../shared/stages.ts'

export type NpcService = 'talk' | 'smith' | 'grocer' | 'peddler' | 'keeper'
export interface NpcDef {
  id: NpcId
  service: NpcService
  /** 사는 스테이지. 보따리장수는 모든 마을을 돈다 */
  stage: StageId | null
}

/** 첫 마을의 곁종 */
export const VILLAGE_BELL: PoiId = 'poi.sluiceBell'

const TOWNS: Readonly<Record<TownKey, StageId>> = {
  kiln: 'stage.charWood',
  heap: 'stage.slagFlat',
  lee: 'stage.coldRidge',
  lamp: 'stage.sunkenStreet',
  gate: 'stage.greatFoundry',
}

const FIRST = 'stage.pond' satisfies StageId
export const NPCS: readonly NpcDef[] = [
  { id: 'npc.guide', service: 'talk', stage: FIRST },
  { id: 'npc.elder', service: 'talk', stage: FIRST },
  { id: 'npc.smith', service: 'smith', stage: FIRST },
  { id: 'npc.grocer', service: 'grocer', stage: FIRST },
  { id: 'npc.peddler', service: 'peddler', stage: null },
  { id: 'npc.keeper', service: 'keeper', stage: FIRST },
  ...(Object.keys(TOWNS) as TownKey[]).flatMap((town): NpcDef[] => [
    { id: `npc.${town}Elder`, service: 'talk', stage: TOWNS[town] },
    { id: `npc.${town}Smith`, service: 'smith', stage: TOWNS[town] },
    { id: `npc.${town}Grocer`, service: 'grocer', stage: TOWNS[town] },
    { id: `npc.${town}Keeper`, service: 'keeper', stage: TOWNS[town] },
  ]),
]
export const serviceOf = (npc: NpcId): NpcService =>
  NPCS.find(({ id }) => id === npc)?.service ?? 'talk'
/** 말을 걸면 물건을 파는 사람이다 */
export const isTrader = (npc: NpcId): boolean => ['grocer', 'peddler'].includes(serviceOf(npc))
