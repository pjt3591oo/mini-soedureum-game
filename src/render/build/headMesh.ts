// 얼굴 가리개와 두건(04의 10.1절, 10.2절). 원점은 목의 끝이고 +x가 앞이다. 넷 다 얼굴을 가린다.
import { type Loop, plate, rings, skinAt, tube } from './bodyKit.ts'
import { times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

/** 얼굴의 가로 단면: 높이, 앞과 옆의 반경, 가운데가 솟은 정도, 명암 */
const FACE = [
  { y: -0.012, f: 0.05, s: 0.04, nose: 0, tone: 0.35 },
  { y: 0.004, f: 0.082, s: 0.05, nose: 0.006, tone: 0.8 },
  { y: 0.026, f: 0.092, s: 0.06, nose: 0.007, tone: 1.15 },
  { y: 0.05, f: 0.09, s: 0.067, nose: 0.001, tone: 0.85 },
  { y: 0.074, f: 0.092, s: 0.072, nose: 0.012, tone: 0.9 },
  { y: 0.088, f: 0.094, s: 0.074, nose: 0.025, tone: 1.25 },
  { y: 0.117, f: 0.096, s: 0.076, nose: 0.015, tone: 1.6 },
  { y: 0.124, f: 0.08, s: 0.07, nose: 0.012, tone: 0 },
  { y: 0.146, f: 0.08, s: 0.07, nose: 0.01, tone: 0 },
  { y: 0.151, f: 0.103, s: 0.078, nose: 0.004, tone: 1.35 },
  { y: 0.185, f: 0.101, s: 0.078, nose: 0, tone: 0.9 },
  { y: 0.222, f: 0.086, s: 0.07, nose: 0, tone: 0.5 },
] as const
const SLIT = [6, 7, 8]

/** 코와 턱이 있는 휜 가리개와 좁은 눈 틈. `lower`는 눈 틈 아래의 재질이다 */
export function mask(
  part: PartBuilder,
  colors: PartPalette,
  upper: Finish,
  lower: Finish = upper,
): void {
  const columns = part.detail === 'shell' ? 6 : 12
  const at = (row: number, c: number): Point => {
    const { y, f, s, nose } = FACE[row]
    const angle = ((c / columns) * 2 - 1) * 1.45
    const ridge = Math.max(1 - Math.abs(angle) / 0.42, 0)
    const cheek = 0.005 * Math.sin(Math.min(Math.abs(angle) / 0.9, 1) * Math.PI)
    // 눈 틈은 옆으로 갈수록 살짝 처진다
    const droop = row > 5 && row < 10 ? 0.012 * angle * angle : 0
    return [
      (f + nose * ridge + (row === 3 || row === 4 ? cheek : 0)) * Math.cos(angle),
      y - droop,
      (s + cheek) * Math.sin(angle),
    ]
  }
  const dark: Finish = { color: times(colors.iron, 0.08), rough: 0.95 }
  for (let row = 0; row + 1 < FACE.length; row++) {
    for (let c = 0; c < columns; c++) {
      const side = Math.abs(((c + 0.5) / columns) * 2 - 1)
      const isSlit = SLIT.includes(row) && side < 0.72
      part.use(isSlit ? dark : row < 7 ? lower : upper)
      const tone = isSlit ? 1 : Math.max(FACE[row].tone, FACE[row + 1].tone) * (1 - 0.6 * side ** 2)
      part.face([at(row, c), at(row + 1, c), at(row + 1, c + 1), at(row, c + 1)], tone)
    }
  }
}

/** 얼굴을 따라 휜 띠. 이마의 테와 볼의 끈이다 */
export function browBand(
  part: PartBuilder,
  low: number,
  high: number,
  spread: number,
  lift: number,
  thick = 0.008,
): void {
  const skin = rings(FACE.map(({ y, f, s }) => ({ y, f, s })))
  plate(
    part,
    (u, v, up) => {
      const angle = (u * 2 - 1) * spread
      return skinAt(skin, low + (high - low) * v - 0.012 * angle * angle, angle, lift + up)
    },
    { columns: 8, rows: 2, thick, edge: 1.5, backed: true },
  )
}

/** 앞에서 뒤로 이은 두건의 단면: 자리, 위아래와 옆의 반경, 위쪽이 앞으로 기운 거리 */
export type Cowl = readonly [
  x: number,
  y: number,
  up: number,
  down: number,
  side: number,
  lean: number,
  tone?: number,
]
/** 천 두건. 앞이 트였고 테가 도톰하게 말렸다. 주름은 테에서 뒤로 흐른다 */
export function hood(
  part: PartBuilder,
  finish: Finish,
  rows: readonly Cowl[],
  options: { folds?: number; sides?: number } = {},
): void {
  const { folds = 0.008, sides = 18 } = options
  const loops = rows.map(
    ([x, y, up, down, side, lean, tone]): Loop => ({
      at: [x, y, 0],
      a: [lean, up, 0],
      b: [0, 0, side],
      back: down / up,
      tone,
    }),
  )
  const crease = (angle: number, t: number) =>
    t < 2 ? 0 : Math.sin(5 * angle + 0.9 * t) * 0.6 + Math.sin(3 * angle - 1.7 * t + 1) * 0.6
  part.use(finish)
  tube(part, loops, {
    sides,
    openStart: true,
    bump: (angle, t) => folds * Math.min((t - 1) / 3, 1) * crease(angle, t),
    // 트인 자리는 옆에서 물러나고 이마 위가 앞으로 내민다
    shift: (angle, t) => -0.034 * Math.sin(angle) ** 2 * Math.max(1 - t / 5, 0),
    tone: (angle, t) => 1 + 0.2 * crease(angle, t) - 0.22 * Math.max(-Math.cos(angle), 0),
  })
}
/** 두건 테의 안쪽 세 단. 그늘진 속에서 밖으로 말려 나온다 */
export const brim = (
  x: number,
  y: number,
  up: number,
  down: number,
  side: number,
  lean: number,
): readonly Cowl[] => [
  [x - 0.075, y, up - 0.03, down - 0.02, side - 0.022, lean, 0.16],
  [x - 0.012, y, up - 0.016, down - 0.012, side - 0.012, lean, 0.45],
  [x, y, up, down, side, lean, 1.15],
]
