// 못골을 지난 뒤 세 지역의 할 일(02의 4.2~4.4절). 화면과 봇이 함께 쓴다. 뷰의 `run`을 그대로 넣으면 된다.
// 지역은 어떤 순서로 돌아도 되므로 하나를 정해 주지 않고, 지역마다 남은 일과 가까운 곳을 낸다.
import type { ForemanId, PoiId, RegionId } from '../shared/ids.ts'
import type { Vec2 } from '../shared/types.ts'
import { VALLEY_LAYOUT } from './world/valleyLayout.ts'

export type JourneyRegionId = Extract<
  RegionId,
  'region.charWood' | 'region.slagFlat' | 'region.coldRidge'
>
/** `yard`는 도편수를 꺾는 일이다. 나머지는 `UsableDef.kind`와 같은 이름이다 */
export type StepUse = 'bell' | 'chest' | 'vat' | 'altar' | 'yard'

export interface JourneyStep {
  poi: PoiId
  use: StepUse
  /** 지점의 가운데가 아니라 쓰는 물건의 자리. 터는 가운데다 */
  at: Readonly<Vec2>
}
export interface JourneyRegion {
  region: JourneyRegionId
  boss: ForemanId
  /** 권하는 차례. 마지막은 도편수의 터다. 앞의 것을 지나쳐도 터에는 들어갈 수 있다 */
  steps: readonly JourneyStep[]
}

const step = (poi: PoiId, use: StepUse): JourneyStep => {
  const { usables = [], pois } = VALLEY_LAYOUT
  const found =
    use === 'yard'
      ? pois.find(({ id }) => id === poi)?.at
      : usables.find((each) => each.poi === poi && each.kind === use)
  if (!found) throw new Error(`배치에 없는 할 일이다: ${poi}`)
  return { poi, use, at: { x: found.x, z: found.z } }
}

export const JOURNEY: readonly JourneyRegion[] = [
  {
    ...{ region: 'region.charWood', boss: 'boss.charMother' },
    steps: [
      step('poi.stokeBell', 'bell'),
      step('poi.kilnCamp', 'chest'),
      step('poi.eavesVat', 'vat'),
      step('poi.charAltar', 'altar'),
      step('poi.logCamp', 'chest'),
      step('poi.ashBell', 'bell'),
      step('poi.charMotherYard', 'yard'),
    ],
  },
  {
    ...{ region: 'region.slagFlat', boss: 'boss.cauldronKeeper' },
    steps: [
      step('poi.stackBell', 'bell'),
      step('poi.ladleCamp', 'chest'),
      step('poi.mireBell', 'bell'),
      step('poi.slagAltar', 'altar'),
      step('poi.rainVat', 'vat'),
      step('poi.pipeCamp', 'chest'),
      step('poi.keeperYard', 'yard'),
    ],
  },
  {
    ...{ region: 'region.coldRidge', boss: 'boss.greatBellows' },
    steps: [
      step('poi.stepBell', 'bell'),
      step('poi.buttressCamp', 'chest'),
      step('poi.leewardBell', 'bell'),
      step('poi.ridgeAltar', 'altar'),
      step('poi.ribCamp', 'chest'),
      step('poi.cinderVat', 'vat'),
      step('poi.bellowsYard', 'yard'),
    ],
  },
]

/** 쐐기문의 받침 셋. 박은 순서대로 채운다 */
export const WEDGE_SOCKETS: readonly Readonly<Vec2>[] = VALLEY_LAYOUT.heatables
  .filter(({ kind }) => kind === 'wedge')
  .map(({ at }) => at)

/** 못골의 끝. 이 종을 울리면 세 지역을 고른다 */
const GATE_BELL: PoiId = 'poi.gateBell'

/** `RunView`가 모두 가진 칸이다 */
export interface JourneyNow {
  bells: readonly PoiId[]
  chests: readonly PoiId[]
  done: readonly PoiId[]
  wedge: 'none' | 'held' | 'seated'
  wedgesDriven: number
  wedgeFrom?: ForemanId | null
}

export interface RegionTask extends JourneyRegion {
  /**
   * `closed`는 못골을 아직 지나지 않았다. `open`은 도편수가 남았다. `wedge`는 도편수를 꺾고 쐐기를 아직 박지 않았다.
   * `done`은 쐐기까지 박았다. 끝낸 지역에도 `left`가 남을 수 있다
   */
  state: 'closed' | 'open' | 'wedge' | 'done'
  /** 아직 하지 않은 일. 차례대로다 */
  left: readonly JourneyStep[]
  /** 다음에 알릴 일. 가장 멀리 간 데의 다음이다. 도편수를 꺾었으면 null이다 */
  next: JourneyStep | null
  /** 다른 도편수의 쐐기를 들고 있어 터의 문이 닫혀 있다. 까닭을 보일 때 쓴다 */
  yardShut: boolean
  /** 하나라도 했다 */
  begun: boolean
}

export interface Journey {
  /** 쐐기를 들었으면 이것이 먼저다. 받침의 자리와 순번(0~2)이다. 들지 않았으면 null이다 */
  wedge: {
    task: 'seat' | 'drive'
    index: number
    at: Readonly<Vec2>
    boss: ForemanId | null
  } | null
  /** 늘 셋이고 차례는 `JOURNEY`와 같다 */
  regions: readonly RegionTask[]
  /** 권하는 지역. 하던 지역이 먼저이고 그 안에서 가깝다. 고를 것이 없거나 쐐기를 들었으면 null이다 */
  suggested: JourneyRegionId | null
  /** 쐐기 셋을 모두 박았다 */
  finished: boolean
}

const straight = (a: Readonly<Vec2>, b: Readonly<Vec2>) => Math.hypot(a.x - b.x, a.z - b.z)

/** 권한 곳보다 이만큼은 가까워야 다른 곳을 권한다(m). 두 지역의 사이에서 몇 걸음에 뒤집히지 않게 한다 */
const SWITCH_NEARER = 40

/** `from`은 플레이어의 자리다. `far`는 그 자리에서 할 일까지의 거리로, 빼면 직선이다. 화면은 길을 따라 잰 것을 넣는다. `kept`는 앞서 권한 지역이다 */
export function journeyOf(
  now: JourneyNow,
  from: Readonly<Vec2>,
  far: (from: Readonly<Vec2>, to: Readonly<Vec2>) => number = straight,
  kept: JourneyRegionId | null = null,
): Journey {
  const isDone = ({ poi, use }: JourneyStep) =>
    (use === 'bell' ? now.bells : use === 'chest' ? now.chests : now.done).includes(poi)
  const holding = now.wedge !== 'none'
  const isOut = now.bells.includes(GATE_BELL)
  const regions = JOURNEY.map((each): RegionTask => {
    const { steps, boss } = each
    const beaten = isDone(steps[steps.length - 1])
    const begun = steps.some(isDone)
    const own = holding && now.wedgeFrom === boss
    const open = isOut || begun ? 'open' : 'closed'
    return {
      ...each,
      state: beaten ? (own ? 'wedge' : 'done') : open,
      left: steps.filter((it) => !isDone(it)),
      next: beaten ? null : steps[steps.findLastIndex(isDone) + 1],
      yardShut: holding && !beaten,
      begun,
    }
  })
  const choices = regions.flatMap(({ state, next, region, begun }) =>
    state === 'open' && next ? [{ region, begun, away: far(from, next.at) }] : [],
  )
  choices.sort((a, b) => Number(b.begun) - Number(a.begun) || a.away - b.away)
  const [best] = choices
  const last = choices.find(({ region }) => region === kept)
  const holds = last && last.begun === best.begun && last.away - best.away < SWITCH_NEARER
  const index = now.wedgesDriven
  const finished = index === WEDGE_SOCKETS.length
  return {
    wedge:
      holding && WEDGE_SOCKETS[index]
        ? {
            ...{ task: now.wedge === 'seated' ? 'drive' : 'seat', index },
            ...{ at: WEDGE_SOCKETS[index], boss: now.wedgeFrom ?? null },
          }
        : null,
    regions,
    suggested: holding ? null : ((holds ? last : best)?.region ?? null),
    finished,
  }
}
