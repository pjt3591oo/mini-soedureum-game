// 도면으로 물러나는 연출의 시간표(04의 15.1절 6~9번). 단위는 초이고 도면을 연 때부터 잰다. DOM을 모르는 함수만 둔다.
import { chordTimes, ENDING_CHORD, SIDE_BELLS } from '../../data/bellNotes.ts'
import { findPoi } from '../../data/world/stages/index.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import type { PoiId } from '../../shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../shared/stages.ts'
import type { Vec2 } from '../../shared/types.ts'

/** 엔딩: 2초 물러나고, 8초 동안 고리가 퍼지고, 6초 동안 새벽빛이 오른다. 앞의 둘은 화음의 때와 같다 */
export const ENDING_TIMES = {
  out: ENDING_CHORD.start,
  swept: ENDING_CHORD.together,
  dawned: ENDING_CHORD.together + 6,
} as const
/** 쐐기 의식: 같은 방법으로 물러나 둑의 빗금만 지우고 돌아온다 */
export const RITUAL_TIMES = { out: 2, swept: 5, back: 5.6, end: 6.8 } as const

/** 여섯 땅의 곁종 모두 */
export const ALL_BELLS = SIDE_BELLS.length
/** 새벽빛의 불투명도. 울린 곁종 0구면 20%, 모두면 80%이고 사이는 고르다 */
export const dawnOf = (bells: number): number =>
  0.2 + (0.6 * Math.min(Math.max(bells, 0), ALL_BELLS)) / ALL_BELLS

const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)
export const smooth = (t: number): number => {
  const at = clamp01(t)
  return at * at * (3 - 2 * at)
}
/** `from`초에 0, `to`초에 1 */
export const during = (seconds: number, from: number, to: number): number =>
  clamp01((seconds - from) / (to - from))

const { size } = WORLD_DEF
const far = (a: Readonly<Vec2>, b: Readonly<Vec2>) => Math.hypot(a.x - b.x, a.z - b.z)

/** 지나온 다섯 땅이 엔딩의 도면에 놓이는 크기. 가운데의 대주조당이 1이다 */
export const PASSED = 0.5
/**
 * 가운데에서 비킨 자리. 화면의 방향이고 1은 마름모의 반 너비다. 마름모의 변에 둘씩 맞닿으므로, 아래에서 왼쪽을
 * 돌아 위까지 걸어온 차례로 두른다
 */
const ROUND: Readonly<Partial<Record<StageId, readonly [x: number, y: number]>>> = {
  ...{ 'stage.pond': [0.5, 1], 'stage.charWood': [-0.5, 1], 'stage.slagFlat': [-1, 0.5] },
  ...{ 'stage.coldRidge': [-1, -0.5], 'stage.sunkenStreet': [-0.5, -1] },
}
/** 맞닿은 땅 사이의 틈 */
const GAP = 1.09
/** 마름모로 놓인 땅의 반 너비(m) */
const HALF = size * Math.SQRT1_2
/** 가운데에서 도면의 끝까지(m) */
export const PLAN_REACH = HALF * GAP + HALF * PASSED * 0.92

/** 그 스테이지의 점이 엔딩의 도면에서 놓이는 곳. 대주조당의 좌표다 */
export function onPlan(stage: StageId, { x, z }: Readonly<Vec2>): Vec2 {
  const spot = ROUND[stage]
  if (!spot) return { x, z }
  const [right, down] = spot.map((each) => each * HALF * GAP * Math.SQRT1_2)
  const middle = size / 2
  return {
    x: middle + right - down + (x - middle) * PASSED,
    z: middle + right + down + (z - middle) * PASSED,
  }
}
const corners = [0, size].flatMap((x) => [0, size].map((z) => ({ x, z })))
/** 고리가 닿아야 하는 곳 모두 */
export const PLAN_CORNERS = STAGE_IDS.flatMap((id) => corners.map((at) => onPlan(id, at)))

export interface LitBell {
  poi: PoiId
  at: Readonly<Vec2>
  /** 제 음으로 켜지는 때 */
  seconds: number
}
/** 울린 곁종이 켜지는 때. 저마다 도면에 놓인 제 땅의 자리에서 켜진다. 소리의 화음과 같은 표를 읽는다 */
export const litBells = (rung: readonly PoiId[]): LitBell[] =>
  chordTimes(rung).flatMap(({ poi, at: seconds }) => {
    const found = findPoi(poi)
    return found ? [{ poi, at: onPlan(found.stage, found.poi.at), seconds }] : []
  })

/**
 * 고리의 반경(m). 처음에 빠르고 갈수록 느려진다. 화음은 낮은 음부터라 먼 종이 먼저 울 수 있는데, 고리가 지나기
 * 전에 켜지는 종이 없을 만큼 처음을 빠르게 한다
 */
export function createRing(
  origin: Readonly<Vec2>,
  { out, swept }: { out: number; swept: number },
  lit: readonly LitBell[] = [],
  ends: readonly Readonly<Vec2>[] = corners,
): (seconds: number) => number {
  const whole = Math.max(...ends.map((corner) => far(origin, corner)))
  const power = lit.reduce((most, { at, seconds }) => {
    const passed = during(seconds, out, swept)
    if (passed <= 0 || passed >= 1) return most
    return Math.max(most, Math.log(1 - far(origin, at) / whole) / Math.log(1 - passed))
  }, 1.6)
  return (seconds) => whole * (1 - (1 - during(seconds, out, swept)) ** power)
}
