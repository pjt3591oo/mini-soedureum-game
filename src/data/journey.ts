// 스테이지마다 한 줄로 이어지는 할 일(01의 14절). 화면과 봇이 함께 쓴다. 뷰의 `run`을 그대로 넣으면 된다.
// 배치의 `main` 지점이 적힌 차례가 곧 권하는 차례다. 끝 보스를 꺾고, 쐐기가 있으면 출구에 박고, 다음 스테이지로 나간다.
import type { ForemanId, PoiId, RegionId } from '../shared/ids.ts'
import type { StageId } from '../shared/stages.ts'
import type { Vec2 } from '../shared/types.ts'
import { isReadyBoss, YARDS } from './bosses.ts'
import { STAGES } from './stages.ts'
import { STREET_GATE } from './street.ts'
import type { StageMap } from './world/stages/stageMap.ts'
import type { PoiKind } from './world/worldDef.ts'

/** 쐐기를 가진 도편수의 스테이지 셋. 기록과 되울림이 이 차례로 보인다 */
export const STORY_BOSSES = [
  storyOf('stage.charWood', 'boss.charMother', 'region.charWood'),
  storyOf('stage.slagFlat', 'boss.cauldronKeeper', 'region.slagFlat'),
  storyOf('stage.coldRidge', 'boss.greatBellows', 'region.coldRidge'),
] as const

function storyOf<R extends RegionId>(stage: StageId, boss: ForemanId, region: R) {
  return { stage, boss, region, yard: STAGES[stage].yard }
}

/** `yard`는 보스를 꺾는 일, `stair`는 가라앉은 거리로 내려가는 일이다. 나머지는 `UsableDef.kind`와 같은 이름이다 */
export type StepUse = 'coldGate' | 'bell' | 'chest' | 'vat' | 'altar' | 'rack' | 'yard' | 'stair'

export interface JourneyStep {
  /** 할 일의 이름. 지점의 일이면 지점의 이름이다 */
  goal: string
  use: StepUse
  /** 식은 쇠문에는 없다 */
  poi: PoiId | null
  /** 지점의 가운데가 아니라 쓰는 물건의 자리. 터는 가운데다 */
  at: Readonly<Vec2>
}

export interface Journey {
  stage: StageId
  /** 권하는 차례. 앞의 것을 지나쳐도 된다. 마지막은 끝 보스다 */
  steps: readonly JourneyStep[]
  /** 쐐기를 박는 받침 */
  socket: Readonly<Vec2> | null
  exit: Readonly<Vec2> | null
}

const USES: Partial<Record<PoiKind, StepUse>> = {
  sideBell: 'bell',
  camp: 'chest',
  moldPit: 'chest',
  quenchVat: 'vat',
  anvilAltar: 'altar',
  foremanYard: 'yard',
  greatBell: 'yard',
}
const spotOf = ({ x, z }: Readonly<Vec2>): Vec2 => ({ x, z })

const made = new WeakMap<StageMap, Journey>()

export function journeyOf(map: StageMap): Journey {
  const known = made.get(map)
  if (known) return known
  const { pois, usables = [], gates, heatables } = map.layout
  const cold = gates.find(({ kind }) => kind === 'coldGate')
  const steps: JourneyStep[] = cold
    ? [{ goal: 'coldGate', use: 'coldGate', poi: null, at: spotOf(cold.at) }]
    : []
  for (const { id, kind, main, at, boss, facing } of pois) {
    const use = USES[kind]
    if (!main || !use) continue
    const find = (wanted: string) =>
      usables.find((each) => each.poi === id && each.kind === wanted) ?? null
    const goal = id.slice('poi.'.length)
    // 먼동종의 싸움터는 종이 아니라 그 앞마당이다
    const ahead = boss && isReadyBoss(boss) ? (YARDS[boss].ahead ?? 0) : 0
    const yard = { x: at.x + ahead * Math.cos(facing), z: at.z + ahead * Math.sin(facing) }
    steps.push({ goal, use, poi: id, at: spotOf(find(use) ?? yard) })
    const rack = use === 'altar' ? find('rack') : null
    if (rack) steps.push({ goal: 'rack', use: 'rack', poi: id, at: spotOf(rack) })
  }
  if (map.id === 'stage.sunkenStreet') {
    steps.push({ goal: 'ringerYard', use: 'stair', poi: 'poi.ringerYard', at: spotOf(STREET_GATE) })
  }
  const socket = heatables.find(({ kind }) => kind === 'wedge')
  const journey = {
    ...{ stage: map.id, steps },
    socket: socket ? spotOf(socket.at) : null,
    exit: map.exit && spotOf(map.exit),
  }
  made.set(map, journey)
  return journey
}

/** `RunView`가 모두 가진 칸이다 */
export interface JourneyNow {
  bells: readonly PoiId[]
  chests: readonly PoiId[]
  done: readonly PoiId[]
  coldGateOpen: boolean
  rackTaken: boolean
  wedge: 'none' | 'held' | 'seated'
  wedgeFrom?: ForemanId | null
  stage?: { cleared: readonly StageId[] } | null
}

const isDone =
  ({ bells, chests, done, coldGateOpen, rackTaken }: JourneyNow) =>
  ({ poi, use }: JourneyStep): boolean => {
    if (use === 'coldGate') return coldGateOpen
    if (use === 'rack') return rackTaken
    const list = use === 'bell' ? bells : use === 'chest' ? chests : done
    return poi !== null && list.includes(poi)
  }

export interface Task {
  /** 할 일의 이름. `JourneyStep.goal`이거나 `seatWedge`, `driveWedge`, `stageExit`이다 */
  goal: string
  at: Readonly<Vec2>
}

/** 지금 할 일. 가장 멀리 간 데의 다음이다. 마지막 스테이지까지 깼으면 null이다 */
export function taskOf({ stage, steps, socket, exit }: Journey, now: JourneyNow): Task | null {
  if (now.stage?.cleared.includes(stage)) return exit && { goal: 'stageExit', at: exit }
  // 다른 스테이지의 쐐기는 여기에 박지 못한다
  const isOwn = !now.wedgeFrom || now.wedgeFrom === STAGES[stage].boss
  if (socket && now.wedge !== 'none' && isOwn) {
    return { goal: now.wedge === 'seated' ? 'driveWedge' : 'seatWedge', at: socket }
  }
  // 끝 보스를 꺾기 전에는 그 일이 남는다
  const last = steps.length - 1
  const next = steps[Math.min(steps.findLastIndex(isDone(now)) + 1, last)]
  return next ? { goal: next.goal, at: next.at } : null
}
