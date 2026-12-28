// 할 일과 그리로 가는 쪽(01의 17.3절). 못골은 한 줄로 이어지고, 그 뒤의 세 지역은 플레이어가 고른다.
import {
  JOURNEY,
  type JourneyNow,
  type JourneyRegionId,
  type JourneyStep,
  journeyOf,
  type RegionTask,
  WEDGE_SOCKETS,
} from '../data/journey.ts'
import { BELL_YARD } from '../data/world/courtyardTerrain.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { EchoData } from '../shared/echo.ts'
import type { PoiId } from '../shared/ids.ts'
import type { DeepReadonly, Vec2 } from '../shared/types.ts'
import type { SimView, UseView } from '../sim/view.ts'
import { CAMERA } from './bridge.ts'
import { createRoute } from './goalRoute.ts'
import type { KeyTail } from './pondStrings.ko.ts'

export type GoalId = KeyTail<'goal'>

/** 뷰의 `run`이 모두 가진 칸이다 */
export interface PondProgress extends JourneyNow {
  coldGateOpen: boolean
  rackTaken: boolean
  /** 엔딩을 본 회차에만 있다 */
  echo?: DeepReadonly<Pick<EchoData, 'tier' | 'most' | 'beaten' | 'tongueOpen' | 'cleared'>> | null
}

/** 못골의 차례(02의 4.1절). 앞의 것을 지나쳤으면 가장 멀리 간 데의 다음을 알린다. 끝났으면 null이다 */
function pondGoalOf(now: PondProgress): GoalId | null {
  const steps: readonly [GoalId, boolean][] = [
    ['coldGate', now.coldGateOpen],
    ['sluiceBell', now.bells.includes('poi.sluiceBell')],
    ['oilVat', now.done.includes('poi.oilVat')],
    ['millCamp', now.chests.includes('poi.millCamp')],
    ['pondAltar', now.done.includes('poi.pondAltar')],
    ['rack', now.rackTaken],
    ['gateBell', now.bells.includes('poi.gateBell')],
  ]
  return steps[steps.findLastIndex(([, done]) => done) + 1]?.[0] ?? null
}

/** 쐐기 셋을 박은 뒤 안뜰의 차례(02의 4.5절). 종의 혀는 엔딩을 본 뒤에도 다시 칠 수 있어 끝까지 남는다 */
function yardGoalOf(now: PondProgress): GoalId {
  if (now.done.includes('poi.bellVat')) return 'greatBell'
  return now.chests.includes('poi.frameCamp') ? 'bellVat' : 'frameCamp'
}

/** 지점의 이름이 곧 할 일의 이름이다. 글이 다 있는지는 시험이 본다 */
export const goalOfStep = ({ poi }: Pick<JourneyStep, 'poi'>) => poi.slice('poi.'.length) as GoalId

export interface RegionChoice {
  region: JourneyRegionId
  state: RegionTask['state']
  /** 그 지역에서 다음에 할 일. 도편수를 꺾었으면 null이다 */
  next: JourneyStep | null
  begun: boolean
}

export interface Aim {
  /** 지금 가리키는 할 일. 쐐기 셋을 박은 뒤에는 안뜰의 일이다 */
  goal: GoalId | null
  /** 그 할 일이 있는 지역. 못골과 쐐기의 일이면 null이다 */
  region: JourneyRegionId | null
  suggested: JourneyRegionId | null
  /** 세 지역. 못골을 지나지 않았으면 빈다 */
  regions: readonly RegionChoice[]
}

/** 권한 곳보다 이만큼은 가까워야 다른 곳을 권한다(m). 두 터의 사이에서 뒤집히지 않게 한다 */
const ECHO_SWITCH = 40

/** 되울림에서는 도편수 셋을 아무 차례로나 꺾고, 그 뒤에 종의 혀다. 지역의 다른 일은 권하지 않는다 */
function echoAimOf(
  { tier, most, beaten, tongueOpen, cleared }: NonNullable<PondProgress['echo']>,
  from: Readonly<Vec2>,
  picked: JourneyRegionId | null,
  kept: JourneyRegionId | null,
): Aim {
  const regions = JOURNEY.map(({ region, boss, steps }): RegionChoice => {
    const isBeaten = beaten.includes(boss)
    const next = isBeaten ? null : steps[steps.length - 1]
    return { region, state: isBeaten ? 'done' : 'open', next, begun: false }
  })
  const none = { region: null, suggested: null, regions }
  if (cleared) return { goal: tier === most ? 'echoLast' : 'echoNext', ...none }
  if (tongueOpen) return { goal: 'greatBell', ...none }
  const left = regions
    .flatMap(({ region, next }) =>
      next ? [{ region, next, far: routeTo(next.at)(from).left }] : [],
    )
    .sort((a, b) => a.far - b.far)
  const stay = left.find(({ region }) => region === kept)
  const suggested = stay && stay.far <= left[0].far + ECHO_SWITCH ? stay : left[0]
  const aimed = left.find(({ region }) => region === picked) ?? suggested
  if (!aimed) return { goal: null, ...none }
  return {
    goal: goalOfStep(aimed.next),
    ...{ region: aimed.region, suggested: suggested.region, regions },
  }
}

/** `picked`는 플레이어가 고른 지역이다. 고르지 않았거나 이미 끝냈으면 권하는 곳을 가리킨다. `kept`는 앞서 권한 곳이다 */
export function aimOf(
  now: PondProgress,
  from: Readonly<Vec2>,
  picked: JourneyRegionId | null = null,
  kept: JourneyRegionId | null = null,
): Aim {
  if (now.echo && now.echo.tier > 0) return echoAimOf(now.echo, from, picked, kept)
  const journey = journeyOf(now, from, (at, to) => routeTo(to)(at).left, kept)
  const { wedge, suggested, finished } = journey
  const isOut = journey.regions.some(({ state }) => state !== 'closed')
  if (!isOut) return { goal: pondGoalOf(now), region: null, suggested: null, regions: [] }
  const regions = journey.regions.map(({ region, state, next, begun }) => ({
    ...{ region, state, next, begun },
  }))
  if (wedge) {
    const goal = wedge.task === 'seat' ? 'seatWedge' : 'driveWedge'
    return { goal, region: null, suggested: null, regions }
  }
  // 엔딩을 보았으면 안뜰을 다시 권하지 않고 되울림을 알린다
  if (finished && now.echo) return { goal: 'echoFirst', region: null, suggested: null, regions }
  if (finished) return { goal: yardGoalOf(now), region: null, suggested: null, regions }
  const wanted = regions.find(({ region, state }) => region === picked && state === 'open')
  // 쐐기문 종을 지나쳐 첫 쐐기부터 박았으면 고를 지역이 없다. 그 종을 울려야 나머지가 열린다
  if (!suggested) return { goal: 'gateBell', region: null, suggested, regions }
  const aimed = wanted ?? regions.find(({ region }) => region === suggested)
  return {
    goal: aimed?.next ? goalOfStep(aimed.next) : null,
    region: aimed?.region ?? null,
    ...{ suggested, regions },
  }
}

/** 못골과 안뜰에서 할 일이 있는 자리. 지점의 가운데가 아니라 쓰는 물건을 가리킨다 */
const POND_USES: Partial<Record<GoalId, [PoiId, UseView['kind']]>> = {
  sluiceBell: ['poi.sluiceBell', 'bell'],
  oilVat: ['poi.oilVat', 'vat'],
  millCamp: ['poi.millCamp', 'chest'],
  pondAltar: ['poi.pondAltar', 'altar'],
  rack: ['poi.pondAltar', 'rack'],
  gateBell: ['poi.gateBell', 'bell'],
  frameCamp: ['poi.frameCamp', 'chest'],
  bellVat: ['poi.bellVat', 'vat'],
}
const STEP_SPOTS = new Map(
  JOURNEY.flatMap(({ steps }) => steps.map((each) => [goalOfStep(each), each.at] as const)),
)
function placeOf(goal: GoalId, wedgesDriven: number): Readonly<Vec2> | undefined {
  if (goal === 'seatWedge' || goal === 'driveWedge') return WEDGE_SOCKETS[wedgesDriven]
  if (goal === 'coldGate') return VALLEY_LAYOUT.gates.find(({ kind }) => kind === 'coldGate')?.at
  if (goal === 'greatBell') return BELL_YARD
  const [poi, use] = POND_USES[goal] ?? []
  const spot = VALLEY_LAYOUT.usables?.find((each) => each.poi === poi && each.kind === use)
  return spot ?? STEP_SPOTS.get(goal)
}

/** 이 안이면 화면에 보이므로 가리키지 않는다(m) */
const GOAL_SEEN = 8

/** 길에서 곧장 가면 벽에 막히는 곳의 오솔길 */
const GOAL_PATHS: readonly (readonly Vec2[])[] = [
  // 등잔집은 북쪽과 동쪽이 벽이라 트인 서쪽으로 든다
  [
    { x: 492, z: 895 },
    { x: 492, z: 904 },
    { x: 497, z: 908 },
  ],
  // 제단의 동쪽 벽을 북쪽으로 돈다
  [
    { x: 513, z: 755 },
    { x: 512, z: 762 },
    { x: 504, z: 765 },
    { x: 496, z: 765 },
  ],
  // 숯마당 제단은 동쪽에 선 더미의 북쪽으로 드나든다
  [
    { x: 146, z: 592 },
    { x: 134, z: 594 },
    { x: 119, z: 595 },
  ],
  // 장작 야영지는 북쪽과 동쪽이 장작 벽이라 서쪽으로 트인 틈으로 드나든다
  [
    { x: 198.5, z: 664 },
    { x: 198.5, z: 674 },
    { x: 205, z: 679 },
  ],
  // 버팀벽 야영지는 북쪽이 벽이라 동쪽의 길로 드나든다
  [
    { x: 415, z: 243 },
    { x: 399, z: 243 },
  ],
  // 재받이 담금통은 바로 북쪽에 낮은 벽이 있어 서쪽으로 돈다
  [
    { x: 651, z: 180 },
    { x: 653, z: 187 },
    { x: 660, z: 190 },
  ],
  // 기름 관 야영지는 북쪽이 끊긴 관이라 고개에서 와도 남쪽의 길로 돌아든다
  [
    { x: 815, z: 338 },
    { x: 801, z: 334 },
    { x: 796, z: 326 },
  ],
  // 안뜰의 담금통은 북쪽이 무너진 벽이라 서쪽의 길에서 곧게 든다
  [
    { x: 512, z: 562 },
    { x: 556, z: 563 },
    { x: 563, z: 563 },
  ],
]

/** 이만큼 앞의 길을 가리킨다(m). 짧으면 굽이마다 흔들리고, 길면 물을 가로지른다 */
const GOAL_AHEAD = 12

const routes = new Map<string, ReturnType<typeof createRoute>>()
function routeTo(at: Readonly<Vec2>) {
  const key = `${at.x}:${at.z}`
  const route = routes.get(key) ?? createRoute(VALLEY_LAYOUT.roads, GOAL_PATHS, at, GOAL_AHEAD)
  routes.set(key, route)
  return route
}

/**
 * 화살표의 눈금을 끊는 비. 길(roads, GOAL_PATHS)을 이 눈금으로 걸어 보며 맞췄다(tools/checks/goalWay.test.ts).
 * 카메라의 각을 따라 바꾸면 비스듬한 길에서 벽과 물에 걸린다
 */
export const WAY_FLAT = 0.788
const WAY_STEP = Math.PI / 12

/** 그 자리로 걷는 쪽. 화면의 각도(스물네 눈금, 오른쪽이 0이고 시계 방향)와 걸을 거리(5 m 단위)다 */
export function wayTo(at: Readonly<Vec2>, player: Readonly<Vec2>): string {
  if (Math.hypot(at.x - player.x, at.z - player.z) < GOAL_SEEN) return ''
  const { toward, left } = routeTo(at)(player)
  const [dx, dz] = [toward.x - player.x, toward.z - player.z]
  const step = Math.round(Math.atan2((dz - dx) * WAY_FLAT, dx + dz) / WAY_STEP) * WAY_STEP
  // 위아래는 내려다보는 각만큼 눌려 보인다
  const seen = Math.sin(CAMERA.pitch) / WAY_FLAT
  const angle = Math.atan2(Math.sin(step) * seen, Math.cos(step))
  return `${Math.round((angle * 180) / Math.PI)}:${Math.round(left / 5) * 5}`
}

/** 할 일이 있는 자리. 큰 지도가 찍는다 */
export const goalSpot = (goal: GoalId, wedgesDriven: number): Readonly<Vec2> | null =>
  placeOf(goal, wedgesDriven) ?? null

export function goalWay(goal: GoalId | null, { player, run }: SimView): string {
  const at = goal && placeOf(goal, run?.wedgesDriven ?? 0)
  return at ? wayTo(at, player) : ''
}
