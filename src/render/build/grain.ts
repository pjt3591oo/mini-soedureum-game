// 돌 표면의 잔결 텍스처. 이어 붙일 수 있는 잡음을 만들 뿐 외부 이미지를 쓰지 않는다(05의 5.7절).
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'

export const GRAIN_SIZE = 256
/** 표준편차가 8비트의 이만큼(−1~1에서)이 되게 맞춘다 */
const SPREAD = 0.25

/** 한 변을 `cells`칸으로 나눈 기울기 잡음을 더한다. 반대편 변과 이어진다 */
function addNoise(into: Float64Array, cells: number, weight: number, purpose: string): void {
  const rng = createRng(hash('grain', purpose, cells))
  const angles = Float64Array.from({ length: cells * cells }, () => 2 * Math.PI * nextFloat(rng))
  const step = cells / GRAIN_SIZE
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  for (let y = 0; y < GRAIN_SIZE; y++) {
    for (let x = 0; x < GRAIN_SIZE; x++) {
      const [i, j] = [Math.floor(x * step), Math.floor(y * step)]
      const [u, v] = [x * step - i, y * step - j]
      const corner = (di: number, dj: number) => {
        const angle = angles[((j + dj) % cells) * cells + ((i + di) % cells)]
        return Math.cos(angle) * (u - di) + Math.sin(angle) * (v - dj)
      }
      into[y * GRAIN_SIZE + x] +=
        weight *
        lerp(
          lerp(corner(0, 0), corner(1, 0), fade(u)),
          lerp(corner(0, 1), corner(1, 1), fade(u)),
          fade(v),
        )
    }
  }
}

/** 둥글게 패인 자국 */
function addPits(into: Float64Array): void {
  const rng = createRng(hash('grain', 'pits'))
  for (let k = 0; k < 230; k++) {
    const [cx, cy] = [nextFloat(rng) * GRAIN_SIZE, nextFloat(rng) * GRAIN_SIZE]
    const radius = 2 + 9 * nextFloat(rng) ** 3
    const deep = (0.3 + 0.7 * nextFloat(rng)) * radius * 0.08
    const reach = Math.ceil(radius)
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const d = Math.hypot(dx, dy) / radius
        if (d >= 1) continue
        const x = (Math.floor(cx) + dx + GRAIN_SIZE) % GRAIN_SIZE
        const y = (Math.floor(cy) + dy + GRAIN_SIZE) % GRAIN_SIZE
        into[y * GRAIN_SIZE + x] -= deep * (1 - d * d)
      }
    }
  }
}

/** 평균이 0, 표준편차가 `SPREAD`가 되게 한다 */
function normalize(values: Float64Array): void {
  const mean = values.reduce((sum, each) => sum + each, 0) / values.length
  const variance = values.reduce((sum, each) => sum + (each - mean) ** 2, 0) / values.length
  const scale = SPREAD / Math.sqrt(variance)
  for (let i = 0; i < values.length; i++) values[i] = (values[i] - mean) * scale
}

/** RG 높이의 기울기, B 높이, A 넓은 얼룩. 모두 −1~1을 0~255에 담는다 */
export function buildGrain(): Uint8Array<ArrayBuffer> {
  const area = GRAIN_SIZE * GRAIN_SIZE
  const height = new Float64Array(area)
  for (const [cells, weight] of [
    [8, 1],
    [16, 0.7],
    [32, 0.5],
    [64, 0.32],
  ])
    addNoise(height, cells, weight, 'height')
  addPits(height)

  const blot = new Float64Array(area)
  for (const [cells, weight] of [
    [4, 1],
    [8, 0.6],
    [16, 0.36],
    [32, 0.22],
    [64, 0.13],
  ])
    addNoise(blot, cells, weight, 'blot')

  const slopeX = new Float64Array(area)
  const slopeY = new Float64Array(area)
  const at = (x: number, y: number) =>
    height[((y + GRAIN_SIZE) % GRAIN_SIZE) * GRAIN_SIZE + ((x + GRAIN_SIZE) % GRAIN_SIZE)]
  for (let y = 0; y < GRAIN_SIZE; y++) {
    for (let x = 0; x < GRAIN_SIZE; x++) {
      slopeX[y * GRAIN_SIZE + x] = at(x + 1, y) - at(x - 1, y)
      slopeY[y * GRAIN_SIZE + x] = at(x, y + 1) - at(x, y - 1)
    }
  }

  const out = new Uint8Array(area * 4)
  ;[slopeX, slopeY, height, blot].forEach((values, channel) => {
    normalize(values)
    values.forEach((value, i) => {
      out[i * 4 + channel] = Math.round(127.5 + 127.5 * Math.min(Math.max(value, -1), 1))
    })
  })
  return out
}
