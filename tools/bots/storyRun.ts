// 여섯 스테이지를 잇는 완주. 스테이지 하나를 깨고 나갈 때마다 저장을 글로 옮겼다가 다음 땅에서 다시 읽는다. app이 다시 여는 것과 같다.
import { enterStage } from '../../src/data/world/stages/index.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { createStageWorld } from '../checks/stageWorld.ts'
import type { HandId } from './bot.ts'
import { type PondRunOptions, type PondRunResult, runPond } from './pondRun.ts'

const worlds = new Map<StageId, GeneratedWorld>()
/** 그 스테이지에 들어서고 땅을 돌려준다. 땅은 한 번만 만든다 */
export function openStage(id: StageId): GeneratedWorld {
  enterStage(id)
  const world = worlds.get(id) ?? createStageWorld(id)
  worlds.set(id, world)
  return world
}

export function reload(save: SaveData): SaveData {
  const { text, repairs } = encodeSave(save)
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  const all = [...repairs, ...read.repairs]
  if (all.length > 0) throw new Error(`고친 저장이다: ${JSON.stringify(all)}`)
  return read.save
}

export interface StageRun extends PondRunResult {
  stage: StageId
  /** 재생이 같은 끝에 닿았다 */
  same: boolean
}

/** 저장이 선 스테이지 하나를 끝까지 간다 */
export function runStage(options: Omit<PondRunOptions, 'world'>): StageRun {
  const stage = options.save ? stageSaveOf(options.save).now : 'stage.pond'
  const world = openStage(stage)
  const run = runPond({ ...options, world })
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  const same =
    again.finalHash === run.finalHash && again.intervalHashes.join() === run.intervalHashes.join()
  return { ...run, stage, same }
}

export interface StoryOptions {
  seed: number
  hand?: HandId
  job?: JobId
  save?: SaveData
  echo?: number
  /** 이 스테이지까지 끝낸다. 빼면 엔딩까지다 */
  upTo?: StageId
  onStage?: (run: StageRun) => void
}

/** 못 끝낸 스테이지에서 멈춘다 */
export function runStory({ save, upTo, onStage, ...rest }: StoryOptions): StageRun[] {
  const runs: StageRun[] = []
  let now = save
  for (let i = 0; i < STAGE_IDS.length; i++) {
    const run = runStage({ ...rest, save: now })
    runs.push(run)
    onStage?.(run)
    if (!run.finished || run.stage === upTo || run.stage === STAGE_IDS.at(-1)) break
    now = reload(run.save)
  }
  return runs
}
