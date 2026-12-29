// 스테이지의 진행 규칙(01의 14절). 배치를 읽지 않아 어디서나 가볍게 가져다 쓴다.
import type { BossId, PoiId, RegionId } from '../shared/ids.ts'
import { STAGE_IDS, type StageId } from '../shared/stages.ts'

export interface StageRule {
  region: RegionId
  /** 마을의 곁종. 마을 사람과 의뢰판이 이 종에 딸린다 */
  village: PoiId
  /** 꺾으면 끝나는 보스와 그의 터 */
  boss: BossId
  yard: PoiId
  /** 보스의 쐐기를 출구의 문에 박아야 끝난다. 아니면 꺾는 순간 끝난다 */
  wedge: boolean
}

export const STAGES: Readonly<Record<StageId, StageRule>> = {
  'stage.pond': {
    ...{ region: 'region.pondVillage', village: 'poi.sluiceBell', wedge: false },
    ...{ boss: 'boss.millWheel', yard: 'poi.wheelYard' },
  },
  'stage.charWood': {
    ...{ region: 'region.charWood', village: 'poi.kilnTownBell', wedge: true },
    ...{ boss: 'boss.charMother', yard: 'poi.charMotherYard' },
  },
  'stage.slagFlat': {
    ...{ region: 'region.slagFlat', village: 'poi.heapTownBell', wedge: true },
    ...{ boss: 'boss.cauldronKeeper', yard: 'poi.keeperYard' },
  },
  'stage.coldRidge': {
    ...{ region: 'region.coldRidge', village: 'poi.leeTownBell', wedge: true },
    ...{ boss: 'boss.greatBellows', yard: 'poi.bellowsYard' },
  },
  'stage.sunkenStreet': {
    ...{ region: 'region.sunkenStreet', village: 'poi.lampTownBell', wedge: false },
    ...{ boss: 'boss.oldRinger', yard: 'poi.ringerYard' },
  },
  'stage.greatFoundry': {
    ...{ region: 'region.greatFoundry', village: 'poi.gateTownBell', wedge: false },
    ...{ boss: 'boss.bellTongue', yard: 'poi.greatBell' },
  },
}

export const stageNo = (id: StageId): number => STAGE_IDS.indexOf(id) + 1
export const nextStage = (id: StageId): StageId | null => STAGE_IDS[stageNo(id)] ?? null
export const stageOfRegion = (region: RegionId): StageId =>
  STAGE_IDS.find((id) => STAGES[id].region === region) ?? 'stage.pond'

export const stageOfBoss = (boss: BossId): StageId =>
  STAGE_IDS.find((id) => STAGES[id].boss === boss) ?? 'stage.pond'

/** 갈 수 있는가. 첫 스테이지, 깬 것, 바로 앞을 깬 것이다. 되울림에서는 부르는 쪽이 모두 연다 */
export const isStageOpen = (id: StageId, cleared: readonly StageId[]): boolean => {
  const before = STAGE_IDS[STAGE_IDS.indexOf(id) - 1]
  return before === undefined || cleared.includes(id) || cleared.includes(before)
}
