// 종의 배음(06의 15.1절). 큐들이 함께 쓴다.
import type { Partial } from './dsp.ts'

/** 비율, 크기, 감쇠의 비율. 바탕과 옥타브가 음을 정하고 나머지가 쇠의 빛깔을 낸다 */
const BELL = [
  [0.5, 0.3, 1.3],
  [1, 1, 1],
  [1.2, 0.3, 0.7],
  [1.5, 0.22, 0.6],
  [2, 0.7, 0.75],
  [2.74, 0.35, 0.45],
  [3.01, 0.3, 0.4],
  [4.17, 0.25, 0.3],
  [5.43, 0.18, 0.22],
  [6.79, 0.12, 0.16],
] as const

/** 맥놀이가 있는 종. `beat`는 두 바탕음의 차이(Hz), `bright`는 높은 배음의 양 0~1 */
export function bell(
  hz: number,
  gain: number,
  decay: number,
  beat: number,
  bright: number,
  at = 0,
) {
  return BELL.flatMap(([ratio, size, hold]): Partial[] => {
    const share = gain * size * (ratio > 2 ? bright : 1)
    const each = { decay: decay * hold, at }
    // 낮은 배음만 갈라진다. 높은 배음까지 갈라지면 음이 흐려진다
    if (ratio > 2 || beat === 0) return [{ hz: hz * ratio, gain: share, ...each }]
    return [
      { hz: hz * ratio, gain: share * 0.62, ...each },
      { hz: hz * ratio + beat, gain: share * 0.38, ...each },
    ]
  })
}
