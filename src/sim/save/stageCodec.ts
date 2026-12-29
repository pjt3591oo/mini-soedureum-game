// 저장의 `stage` 칸(06의 12.1절). 스테이지가 생기기 전의 저장은 꺾은 도편수와 울린 종에서 짐작한다.
import { DELVE_GATES } from '../../data/delve.ts'
import { isStageOpen, STAGES, stageOfRegion } from '../../data/stages.ts'
import type { ForemanId, PoiId } from '../../shared/ids.ts'
import { STAGE_IDS, type StageAway, type StageId, type StageSave } from '../../shared/stages.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { SPAWN_COUNT } from './catalog.ts'
import type { SaveData } from './schema.ts'
import { decodeTrail } from './trail.ts'

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isStage = (value: unknown): value is StageId => STAGE_IDS.some((id) => id === value)

export const inOrder = (ids: readonly StageId[]): StageId[] =>
  STAGE_IDS.filter((id) => ids.includes(id))

type Progress = Pick<SaveData, 'foremen' | 'bells' | 'ending' | 'ringerDown' | 'wedgeFrom'>

/** 다른 칸이 이미 끝났다고 말하는 스테이지. 박지 않은 쐐기의 스테이지는 아직이다 */
function clearedBy(save: DeepReadonly<Progress>): StageId[] {
  const { beaten, wedgesDriven } = save.foremen
  const owner = ownerOf(save)
  const done = STAGE_IDS.filter((id) => {
    const { boss } = STAGES[id]
    if (id === 'stage.sunkenStreet') return save.ringerDown === true
    if (id === 'stage.greatFoundry') return save.ending.seen && wedgesDriven === 3
    return boss !== owner && beaten.some((each) => each === boss)
  })
  // 쐐기를 다 박은 옛 저장은 거리를 거치지 않고 대주조당에 들 수 있었다
  if (save.ending.seen && wedgesDriven === 3) done.push('stage.sunkenStreet')
  if (beaten.length > 0 || done.length > 0) done.push('stage.pond')
  return inOrder(done)
}

function ownerOf({
  foremen: { beaten, wedgesDriven },
  wedgeFrom,
}: DeepReadonly<Progress>): ForemanId | null {
  if (beaten.length <= wedgesDriven) return null
  return wedgeFrom ?? beaten[beaten.length - 1]
}

/** 옛 저장에서 곁종이 서 있던 스테이지. 이름이 겹치지 않는 처음의 아홉만 본다 */
const OLD_BELLS: Readonly<Partial<Record<PoiId, StageId>>> = {
  'poi.sluiceBell': 'stage.pond',
  'poi.jettyBell': 'stage.pond',
  'poi.stokeBell': 'stage.charWood',
  'poi.ashBell': 'stage.charWood',
  'poi.stackBell': 'stage.slagFlat',
  'poi.mireBell': 'stage.slagFlat',
  'poi.stepBell': 'stage.coldRidge',
  'poi.leewardBell': 'stage.coldRidge',
}

/** 저장의 스테이지. 칸이 없으면 짐작한다. 옛 지도의 자취와 정예는 새 땅에 맞지 않아 이어받지 않는다(`isOldMap`) */
export function stageSaveOf(save: DeepReadonly<SaveData>): StageSave {
  if (save.stage) {
    const { now, cleared, away } = save.stage
    const copied = Object.fromEntries(
      Object.entries(away).map(([id, each]) => [
        id,
        { trail: each.trail, deadElites: [...each.deadElites] },
      ]),
    )
    return { now, cleared: [...cleared], away: copied }
  }
  const cleared = clearedBy(save)
  // 못골의 끝 종까지 울린 회차는 다음 땅에 들어서 있었다
  if (save.bells.rung.includes('poi.gateBell') && !cleared.includes('stage.pond')) {
    cleared.unshift('stage.pond')
  }
  const owner = ownerOf(save)
  const held = STAGE_IDS.find((id) => owner !== null && STAGES[id].boss === owner)
  const stood = OLD_BELLS[save.bells.lastTouched ?? 'poi.none']
  const next = STAGE_IDS.find((id) => !cleared.includes(id)) ?? 'stage.greatFoundry'
  const near = stood && isStageOpen(stood, cleared) ? stood : next
  const now = insideOf(save) ?? held ?? near
  return { now, cleared, away: {} }
}
/** 거리나 굴의 안에서 멈춘 저장은 그 입구가 있는 스테이지다 */
function insideOf({ street, delve }: DeepReadonly<SaveData>): StageId | null {
  if (street?.inside) return 'stage.sunkenStreet'
  const gate = DELVE_GATES.find(({ id }) => id === delve?.at)
  return gate ? stageOfRegion(gate.region) : null
}
/** 스테이지가 생기기 전의 저장이다. 자취와 쓰러뜨린 정예를 버린다 */
export const isOldMap = (save: DeepReadonly<SaveData>): boolean => save.stage === undefined

/** 앞의 것을 깨지 않은 스테이지에 있거나, 다른 칸과 어긋나면 고친다 */
export function inspectStage(
  root: Readonly<Record<string, unknown>>,
  save: SaveData,
  repair: (path: string) => void,
): StageSave | null {
  if (!Object.hasOwn(root, 'stage')) return null
  const raw = root.stage
  if (!isObject(raw) || !isStage(raw.now) || !Array.isArray(raw.cleared)) {
    repair('stage')
    return stageSaveOf(save)
  }
  const said = raw.cleared.filter(isStage)
  const cleared = inOrder([...said, ...clearedBy(save)])
  if (cleared.length !== raw.cleared.length) repair('stage.cleared')
  // 옛 지도에서는 차례를 건너 꺾을 수 있었다. 든 쐐기의 받침이 있는 땅에는 설 수 있다
  const isHeld = STAGES[raw.now].boss === ownerOf(save)
  const isFine = isStageOpen(raw.now, cleared) || isHeld || save.echo !== undefined
  if (!isFine) repair('stage.now')
  const now = isFine
    ? raw.now
    : (STAGE_IDS.find((id) => !cleared.includes(id)) ?? 'stage.greatFoundry')
  const away: Partial<Record<StageId, StageAway>> = {}
  const rawAway = isObject(raw.away) ? raw.away : {}
  if (!isObject(raw.away)) repair('stage.away')
  for (const id of STAGE_IDS) {
    if (!Object.hasOwn(rawAway, id)) continue
    const each = rawAway[id]
    const isGood =
      id !== now &&
      isObject(each) &&
      typeof each.trail === 'string' &&
      decodeTrail(each.trail) !== null &&
      Array.isArray(each.deadElites)
    if (!isGood) {
      repair(`stage.away.${id}`)
      continue
    }
    const listed = each.deadElites as unknown[]
    const elites = new Set(listed.filter(isSpawn))
    if (elites.size !== listed.length) repair(`stage.away.${id}`)
    away[id] = { trail: each.trail as string, deadElites: [...elites].sort((a, b) => a - b) }
  }
  if (Object.keys(rawAway).some((id) => !isStage(id))) repair('stage.away')
  return { now, cleared, away }
}
const isSpawn = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) < SPAWN_COUNT
