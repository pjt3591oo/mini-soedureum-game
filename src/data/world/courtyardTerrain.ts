// 대주조당 안뜰의 땅(02의 2.3·4.5절): 평평한 판석과, 담장 밑에서 먼동종으로 모이는 굳은 쇳물 줄기.
// 종의 혀 터의 자리도 여기서 정한다. 땅, 배치, 규칙, 그림이 같은 값을 읽는다.
import type { Vec2 } from '../../shared/types.ts'

const at = (x: number, z: number): Readonly<Vec2> => ({ x, z })

/** 먼동종. 남쪽으로 기울어 터를 내려다본다 */
export const GREAT_BELL = { x: 512, z: 460, radius: 4.5 } as const
/** 종의 혀 터. 종의 아래가 아니라 종 앞의 마당이다 */
export const BELL_YARD = { x: 512, z: 495, radius: 40 } as const
/** 어귀. 종의 혀에게 쓰러지면 여기서 일어난다 */
export const BELL_YARD_MOUTH = at(512, 535)
/** 금 간 종판 여섯. 2막에 두드려 달군다. 배열의 순서가 종판의 번호다 */
export const BELL_PLATES: readonly Readonly<Vec2>[] = [
  at(503, 462),
  at(510, 469),
  at(486, 474),
  at(494, 494),
  at(534, 472),
  at(528, 494),
]

/** 굳은 쇳물 줄기의 반폭과 높이(m). 경사가 보행 한계의 3분의 1이라 걸음을 바꾸지 않는다 */
export const CASTING_RUN = { half: 1.6, height: 0.2 } as const

/**
 * 담장 밑의 쇳물 구멍에서 종으로 모이는 줄기 여덟. 길이 지나는 남쪽만 비운다. 먼동종의 반경 40 m 안은 땅을
 * 고르므로 솟지 않는다. 거기서는 그리는 쪽이 이 선을 따라 결을 잇는다
 */
export const CASTING_RUNS: readonly (readonly Readonly<Vec2>[])[] = [
  [at(478, 598), at(484, 552), at(500, 508), at(509, 466)],
  [at(432, 560), at(458, 530), at(486, 494), at(506, 464)],
  [at(419, 508), at(448, 490), at(480, 477), at(506, 462)],
  [at(442, 450), at(470, 455), at(490, 456), at(506, 459)],
  [at(588, 456), at(560, 452), at(536, 457), at(518, 459)],
  [at(605, 515), at(574, 494), at(546, 474), at(518, 462)],
  [at(588, 566), at(566, 532), at(540, 500), at(518, 464)],
  [at(544, 599), at(536, 556), at(524, 512), at(515, 466)],
]

/** 줄기의 한가운데에서 `half`까지 부드럽게 내려간다. 줄기가 만나도 더 높아지지 않는다(m) */
export function runHeight(x: number, z: number): number {
  let nearest: number = CASTING_RUN.half
  for (const run of CASTING_RUNS) {
    for (let i = 1; i < run.length; i++) {
      const [a, b] = [run[i - 1], run[i]]
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const t = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0), 1)
      nearest = Math.min(nearest, Math.hypot(x - a.x - t * dx, z - a.z - t * dz))
    }
  }
  return (CASTING_RUN.height * (1 + Math.cos((Math.PI * nearest) / CASTING_RUN.half))) / 2
}
