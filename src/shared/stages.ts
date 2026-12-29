// 여섯 스테이지의 이름과 저장의 모양(01의 14절). 배치는 data/world/stages, 진행의 규칙은 data/stages.ts에 있다.

import type { PoiId } from './ids.ts'

/** 차례대로다. 앞의 것을 깨야 다음이 열린다 */
export const STAGE_IDS = [
  'stage.pond',
  'stage.charWood',
  'stage.slagFlat',
  'stage.coldRidge',
  'stage.sunkenStreet',
  'stage.greatFoundry',
] as const
export type StageId = (typeof STAGE_IDS)[number]

/** 떠나 있는 스테이지의 것. 돌아오면 이어진다 */
export interface StageAway {
  /** trail.ts의 base64 */
  trail: string
  deadElites: number[]
}
/** 저장의 `stage` 칸 */
export interface StageSave {
  /** 지금 선 스테이지. `trail`과 `world.deadElites`는 이 스테이지의 것이다 */
  now: StageId
  /** 깬 것. `STAGE_IDS`의 차례다 */
  cleared: StageId[]
  /** 다녀온 적이 있는 다른 스테이지 */
  away: Partial<Record<StageId, StageAway>>
}

export type StageCommand =
  /**
   * 다른 스테이지로 간다. 갈 수 있는 스테이지여야 한다. `bell`을 주면 그곳의 울린 곁종 앞에 선다. 빼면 마을의
   * 곁종이고, 처음 가는 곳이면 어귀다. 거절은 `foe`, `unavailable`
   */
  { type: 'goStage'; to: StageId; bell?: PoiId }

export type StageEventBody =
  /** 스테이지를 처음 깼다. x, z는 그 까닭이 된 자리다. `next`는 이제 갈 수 있는 스테이지다 */
  | { type: 'stageCleared'; stage: StageId; next: StageId | null; x: number; z: number }
  /**
   * 다른 스테이지로 떠난다. 이 틱부터 `exportSave()`는 `to`에 선 저장이다. 땅이 다르므로 app이 저장하고 그
   * 저장으로 다시 연다
   */
  | { type: 'stageLeft'; from: StageId; to: StageId; x: number; z: number }

/** 뷰의 `run.stage` */
export interface StageData {
  now: StageId
  /** 차례대로다 */
  cleared: StageId[]
  /** 지금 갈 수 있는 것. 되울림에서는 모두다. 차례대로다 */
  open: StageId[]
  /** 지금 떠나지 못하는 까닭. 갈 수 있으면 null이다 */
  lock: 'foe' | 'calm' | 'altar' | 'boss' | null
  /** 떠나는 중이다. 곧 다른 땅이 열린다 */
  leaving: boolean
}
