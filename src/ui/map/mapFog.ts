// 가 본 곳만 드러내는 가림(spec/growth.md의 6.1절). 자취의 칸에서 40 m 안이 보이고 가장자리 8 m가 흐려진다.
import type { Vec2 } from '../../shared/types.ts'

/** 자취의 칸(m)과 한 변의 칸 수. sim의 `markTrail`과 같다 */
const CELL = 8
const CELLS = 128
/** 가림의 화소 하나(m)와 한 변의 화소 수 */
const GRAIN = 4
export const FOG_SIZE = (CELL * CELLS) / GRAIN
const REACH = 40
const SOFT = 8

/** 칸의 가운데에서 이만큼 떨어진 곳이 얼마나 드러나는가. 0~255 */
const shownAt = (far: number) => Math.round(255 * Math.min(Math.max((REACH - far) / SOFT, 0), 1))

/** 한 칸이 드러내는 화소들. 칸의 가운데가 화소의 모서리에 있어 모든 칸이 같은 모양이다 */
const STAMP: readonly (readonly [x: number, y: number, shown: number])[] = (() => {
  const reach = REACH / GRAIN
  const found: [number, number, number][] = []
  for (let y = -reach; y < reach; y++) {
    for (let x = -reach; x < reach; x++) {
      const shown = shownAt(Math.hypot(x + 0.5, y + 0.5) * GRAIN)
      if (shown > 0) found.push([x, y, shown])
    }
  }
  return found
})()

export interface Fog {
  /** 화소마다 드러난 정도 0~255. 행이 z, 열이 x다 */
  readonly shown: Uint8ClampedArray
  /** 새로 드러난 것이 있으면 true. 자취는 늘기만 하므로 새 칸만 찍는다 */
  update(trail: readonly number[]): boolean
  /** 그 자리가 반 넘게 드러났다 */
  isShown(at: Readonly<Vec2>): boolean
}

export function createFog(): Fog {
  const shown = new Uint8ClampedArray(FOG_SIZE * FOG_SIZE)
  const known = new Uint8Array((CELLS * CELLS) / 8)

  const stamp = (cell: number) => {
    const at = CELL / GRAIN
    const centerX = (cell % CELLS) * at + at / 2
    const centerY = Math.floor(cell / CELLS) * at + at / 2
    for (const [dx, dy, value] of STAMP) {
      const [x, y] = [centerX + dx, centerY + dy]
      if (x < 0 || y < 0 || x >= FOG_SIZE || y >= FOG_SIZE) continue
      const i = y * FOG_SIZE + x
      if (value > shown[i]) shown[i] = value
    }
  }

  return {
    shown,
    update(trail) {
      let changed = false
      for (let byte = 0; byte < known.length; byte++) {
        const fresh = (trail[byte] ?? 0) & ~known[byte]
        if (fresh === 0) continue
        for (let bit = 0; bit < 8; bit++) if (fresh & (1 << bit)) stamp(byte * 8 + bit)
        known[byte] |= fresh
        changed = true
      }
      return changed
    },
    isShown({ x, z }) {
      const [column, row] = [Math.floor(x / GRAIN), Math.floor(z / GRAIN)]
      if (column < 0 || row < 0 || column >= FOG_SIZE || row >= FOG_SIZE) return false
      return shown[row * FOG_SIZE + column] > 127
    },
  }
}

/** 드러난 만큼만 불투명한 그림. 넓혀 그려 위에 겹치면 그 모양으로 남는다 */
export function paintFog(canvas: HTMLCanvasElement, { shown }: Fog): void {
  canvas.width = FOG_SIZE
  canvas.height = FOG_SIZE
  const ink = canvas.getContext('2d')
  if (!ink) return
  const image = ink.createImageData(FOG_SIZE, FOG_SIZE)
  for (let i = 0; i < shown.length; i++) image.data[i * 4 + 3] = shown[i]
  ink.putImageData(image, 0, 0)
}
