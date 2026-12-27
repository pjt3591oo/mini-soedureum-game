// 옛 종지기의 박자를 세는 법(02의 10.8절). 동작의 틀(bossMoves.ts)과 뷰와 시험이 함께 쓴다.
import { OLD_RINGER, RINGER_ATTACKS } from '../../data/oldRinger.ts'
import type { RingerState } from './foremanState.ts'

const { windupTicks } = RINGER_ATTACKS['attack.tollRing']

/** `beat`번째(0부터) 고리의 예고가 차는 틱 */
export const tollTicks = (beat: number, gap: number): number => windupTicks + beat * gap
/** 박자 고리의 예고가 가질 수 있는 틱 */
export const TOLL_TICKS: readonly number[] = OLD_RINGER.tolls.flatMap(({ order, gap }) =>
  order.map((_, beat) => tollTicks(beat, gap)),
)

/** 10단계. 고리 하나가 판정했다 */
export function countBeat(ringer: RingerState): void {
  ringer.beat += 1
  ringer.sinceBeat = 0
}

/** 다음 박까지의 비율 */
export function beat01({ order, beat, gap, sinceBeat }: RingerState): number {
  if (beat >= order.length) return 0
  return Math.min(sinceBeat / (beat === 0 ? windupTicks : gap), 1)
}
