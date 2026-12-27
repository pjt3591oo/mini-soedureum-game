// 곁종의 음(02의 15.1절). 아홉 음은 모두 D 단조 5음계 안이라 어느 조합이 울려도 어긋나지 않는다.
import type { PoiId } from '../shared/ids.ts'

/** 낮은 것부터다. 엔딩의 화음도 이 차례로 쌓는다. `cue.sideBellHum`과 `cue.sideBellRing`의 `bell`은 이 배열의 순번이다 */
export const SIDE_BELLS = [
  /** 쐐기문 종 D3 */
  { poi: 'poi.gateBell', hz: 146.83 },
  /** 아궁이 종 F3 */
  { poi: 'poi.stokeBell', hz: 174.61 },
  /** 굴뚝 종 G3 */
  { poi: 'poi.stackBell', hz: 196 },
  /** 물목 종 A3 */
  { poi: 'poi.sluiceBell', hz: 220 },
  /** 잿골 종 C4 */
  { poi: 'poi.ashBell', hz: 261.63 },
  /** 수렁 종 D4 */
  { poi: 'poi.mireBell', hz: 293.66 },
  /** 잔교 종 F4 */
  { poi: 'poi.jettyBell', hz: 349.23 },
  /** 돌층 종 G4 */
  { poi: 'poi.stepBell', hz: 392 },
  /** 바람받이 종 A4 */
  { poi: 'poi.leewardBell', hz: 440 },
] as const satisfies readonly { poi: PoiId; hz: number }[]

/** 모르는 종이면 바탕음이다 */
export const bellOf = (poi: PoiId): number =>
  Math.max(
    0,
    SIDE_BELLS.findIndex((bell) => bell.poi === poi),
  )

/** 먼동종의 울음에 쌓이는 음(Hz): 바탕 D2. 쐐기를 박을 때마다 A2, C3, F3을 더한다. 음악의 쐐기 겹도 이 음이다 */
export const DRONE_NOTES = [73.42, 110, 130.81, 174.61] as const

/**
 * 엔딩의 화음(01의 15.2절, 04의 15.1절). 단위는 초이고 `endingStep`의 `done`부터 잰다. 도면으로 물러난 뒤
 * 울린 곁종이 낮은 것부터 하나씩 화답하고, `together`에 모두 함께 운다. 도면의 등도 이 때에 맞춘다
 */
export const ENDING_CHORD = { start: 2, together: 10 } as const

/** 울린 종마다 화답하는 때(초). 낮은 것부터다 */
export function chordTimes(rung: readonly PoiId[]): { poi: PoiId; bell: number; at: number }[] {
  const answers = SIDE_BELLS.map(({ poi }, bell) => ({ poi, bell })).filter(({ poi }) =>
    rung.includes(poi),
  )
  const { start, together } = ENDING_CHORD
  const step = (together - start) / (answers.length + 1)
  return answers.map((each, i) => ({ ...each, at: start + step * (i + 1) }))
}
