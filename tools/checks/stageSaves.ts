// 여러 스테이지를 오가는 시험이 쓰는 땅과 저장. 땅은 파일마다 한 번만 만든다.
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import { moveSave } from '../../src/sim/stage/stage.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { reload } from './deepPlay.ts'
import { createStageWorld } from './stageWorld.ts'

const worlds = new Map<StageId, GeneratedWorld>()
export function worldOf(id: StageId): GeneratedWorld {
  const world = worlds.get(id) ?? createStageWorld(id)
  worlds.set(id, world)
  return world
}

/** 여섯 스테이지를 모두 깨고 그 스테이지의 마을에 선 저장. 엔딩을 본 저장에 쓴다 */
export function endedAt(save: SaveData, to: StageId): SaveData {
  const { now, away } = stageSaveOf(save)
  return reload(moveSave({ ...save, stage: { now, cleared: [...STAGE_IDS], away } }, to))
}
