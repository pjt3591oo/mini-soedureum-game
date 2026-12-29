// 앞의 스테이지를 모두 깨고 `stage`에 선 저장. 앞에서부터 돌지 않고도 그 스테이지의 봇과 시험을 연다.
import { journeyOf, STORY_BOSSES } from '../../src/data/journey.ts'
import { STAGES } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import type { PoiId } from '../../src/shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { yardSave } from './yardRun.ts'

/** 들어설 때의 레벨. 능숙한 손의 완주 한 판에서 옮겼다. 장비는 그보다 못하다 */
const LEVELS: Readonly<Record<StageId, number>> = {
  ...{ 'stage.pond': 1, 'stage.charWood': 3, 'stage.slagFlat': 7 },
  ...{ 'stage.coldRidge': 10, 'stage.sunkenStreet': 12, 'stage.greatFoundry': 12 },
}

/** 끝 보스를 빼고 이야기에서 들르는 지점. `use`를 주면 그 일을 하는 곳만이다 */
const poisOf = (stage: StageId, use?: string): PoiId[] =>
  journeyOf(STAGE_MAPS[stage]).steps.flatMap((each) =>
    each.poi && each.poi !== STAGES[stage].yard && (!use || each.use === use) ? [each.poi] : [],
  )
const sorted = (ids: readonly PoiId[]) => [...new Set(ids)].sort()

export interface StageSaveOptions {
  seed?: number
  /** `all`이면 끝 보스만 남기고 다 한 뒤 마지막 종 앞에 선다. 이름을 주면 그 종만 울렸다. 빼면 막 들어섰다 */
  did?: 'all' | readonly PoiId[]
  /** 끝 보스까지 꺾었다 */
  cleared?: boolean
  /** 몸과 장비. 진행의 칸은 여기에 덮어쓴다 */
  body?: SaveData
}

export function stageSave(stage: StageId, options: StageSaveOptions = {}): SaveData {
  const { seed = 1, cleared: isCleared = false } = options
  const did = isCleared ? 'all' : (options.did ?? [])
  const level = LEVELS[stage]
  const { body = level > 1 ? yardSave(seed, 'head.pick', level) : createNewSave(seed) } = options
  const cleared = STAGE_IDS.slice(0, STAGE_IDS.indexOf(stage) + (isCleared ? 1 : 0))
  const before = STAGE_IDS.slice(0, STAGE_IDS.indexOf(stage))
  const now = did === 'all' ? poisOf(stage) : did
  const bells = did === 'all' ? poisOf(stage, 'bell') : did
  const chests = did === 'all' ? poisOf(stage, 'chest') : []
  const done = sorted([
    ...before.flatMap((id) => poisOf(id)),
    ...now,
    ...cleared.map((id) => STAGES[id].yard),
  ])
  const beaten = STORY_BOSSES.flatMap(({ stage: id, boss }) => (cleared.includes(id) ? [boss] : []))
  // 비워 둔 보관함 같은 칸은 저장이 채운다
  const { text } = encodeSave({
    ...body,
    foremen: { beaten: beaten.toSorted(), wedgesDriven: beaten.length },
    bells: {
      rung: sorted([...before.flatMap((id) => poisOf(id, 'bell')), ...bells]),
      lastTouched: bells.at(-1) ?? null,
    },
    world: {
      ...body.world,
      coldGateOpen: before.length > 0 || did === 'all',
      ...{ found: [...done], done },
      chests: sorted([...before.flatMap((id) => poisOf(id, 'chest')), ...chests]),
    },
    ...(cleared.includes('stage.sunkenStreet') && { ringerDown: true }),
    stage: { now: stage, cleared, away: {} },
  } as SaveData)
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  if (read.repairs.length > 0) throw new Error(`고친 저장이다: ${read.repairs.join()}`)
  return read.save
}
