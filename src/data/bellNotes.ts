// 곁종의 음(02의 15.1절). 음은 아홉이고 모두 D 단조 5음계 안이라 어느 조합이 울려도 어긋나지 않는다.
import type { PoiId } from '../shared/ids.ts'

/** 낮은 것부터다(Hz): D3 F3 G3 A3 C4 D4 F4 G4 A4. `cue.sideBellHum`과 `cue.sideBellRing`의 `bell`은 이 배열의 순번이다 */
export const BELL_NOTES = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440] as const

/**
 * 종마다의 음. 한 땅 안에서는 겹치지 않아 울음만 듣고도 어느 종인지 갈린다. 마을 종은 그 땅의 바탕이라 낮은 쪽에
 * 두되, 처음 울리는 물목 종만 가운데 A3이다. 엔딩의 화음도 낮은 것부터 이 차례로 쌓는다
 */
const NOTE_OF: Readonly<Record<string, number>> = {
  // 못골
  ...{ 'poi.sluiceBell': 3, 'poi.paddyBell': 4, 'poi.jettyBell': 6, 'poi.millBell': 1 },
  // 숯막 숲
  ...{ 'poi.kilnTownBell': 0, 'poi.stokeBell': 1, 'poi.haulBell': 2, 'poi.ashBell': 4 },
  'poi.giantBell': 6,
  // 찌끼벌
  ...{ 'poi.heapTownBell': 1, 'poi.stackBell': 2, 'poi.ladleFieldBell': 3, 'poi.mireBell': 5 },
  'poi.pipeFieldBell': 7,
  // 식은 능선
  ...{ 'poi.leeTownBell': 3, 'poi.galeBell': 5, 'poi.icicleBell': 6, 'poi.stepBell': 7 },
  'poi.leewardBell': 8,
  // 가라앉은 거리
  ...{ 'poi.lampTownBell': 2, 'poi.oldMarketBell': 0, 'poi.brokenSpireBell': 5 },
  'poi.lastCourtBell': 8,
  // 대주조당
  ...{ 'poi.gateTownBell': 1, 'poi.gateBell': 0, 'poi.foundryHallBell': 3 },
  ...{ 'poi.foundryParadeBell': 4, 'poi.foundryCraneBell': 7 },
}

/** 곁종 모두. 낮은 것부터이고, 음이 같으면 걸어온 차례다 */
export const SIDE_BELLS: readonly { poi: PoiId; note: number }[] = Object.entries(NOTE_OF)
  .map(([poi, note]) => ({ poi: poi as PoiId, note }))
  .sort((a, b) => a.note - b.note)

/** 그 종의 음. 모르는 종이면 바탕음이다 */
export const bellOf = (poi: PoiId): number => NOTE_OF[poi] ?? 0

/** 먼동종의 울음에 쌓이는 음(Hz): 바탕 D2. 쐐기를 박을 때마다 A2, C3, F3을 더한다. 음악의 쐐기 겹도 이 음이다 */
export const DRONE_NOTES = [73.42, 110, 130.81, 174.61] as const

/**
 * 엔딩의 화음(01의 15.2절, 04의 15.1절). 단위는 초이고 `endingStep`의 `done`부터 잰다. 도면으로 물러난 뒤
 * 울린 곁종이 낮은 것부터 하나씩 화답하고, `together`에 모두 함께 운다. 도면의 등도 이 때에 맞춘다
 */
export const ENDING_CHORD = { start: 2, together: 10 } as const

/** 울린 종마다 화답하는 때(초). 낮은 것부터다 */
export function chordTimes(rung: readonly PoiId[]): { poi: PoiId; bell: number; at: number }[] {
  const answers = SIDE_BELLS.filter(({ poi }) => rung.includes(poi))
  const { start, together } = ENDING_CHORD
  const step = (together - start) / (answers.length + 1)
  return answers.map(({ poi, note }, i) => ({ poi, bell: note, at: start + step * (i + 1) }))
}
