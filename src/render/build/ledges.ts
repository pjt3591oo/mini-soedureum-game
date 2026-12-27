// 지형의 턱을 충돌체와 같은 모양의 박스로 바꾼다(05의 7.5절). 종메 빛의 그림자와 벽 밑의 어둠이 이것을 읽는다.
import type { ColliderView } from '../../sim/world/world.ts'
import type { TerrainMap } from './terrainMap.ts'

/** 이웃한 격자점의 높이차가 이보다 크면 턱이다(m). 1 m로 두면 비스듬한 턱에 틈이 남아 빛이 샌다 */
const STEP = 0.7
const THICK = 0.2
/** 박스의 윗면을 땅보다 이만큼 낮춘다(m). 턱 위의 평평한 땅이 제 턱의 그림자에 걸리지 않는다 */
const UNDER = 0.05
/** 한 박스로 잇는 길이의 상한(m). 길게 이으면 오르내리는 턱의 높이가 뭉개진다 */
const LONGEST = 6
/** 걸을 수 있는 칸에서 이보다 먼 턱은 종메 빛이 닿기 전에 가까운 턱이 가린다(m) */
const NEAR_OPEN = 3

/**
 * 격자의 변을 가로지르는 턱. 같은 줄에서 잇닿은 것은 하나로 묶는다. 박스는 높은 쪽 격자점의 줄에 선다.
 * 두 줄의 가운데에 세우면 비탈의 위쪽 절반이 땅보다 높은 박스 뒤에 들어, 불빛을 받는 벽과 그 위의 땅에 모난 그림자가 진다
 */
export function ledgeBoxes({ size, heights, open }: TerrainMap): ColliderView[] {
  const row = size + 1
  const near = nearOpen(open, size)
  const boxes: ColliderView[] = []
  /** `isRow`면 x축으로 나란한 줄을 훑으며 z쪽 이웃과의 높이차를 본다 */
  const scan = (isRow: boolean) => {
    const at = (line: number, i: number) => (isRow ? line * row + i : i * row + line)
    const cellNear = (line: number, i: number) => {
      const along = Math.min(i, size - 1)
      return near[isRow ? line * size + along : along * size + line] !== 0
    }
    for (let line = 0; line < size; line++) {
      let from = -1
      let low = 0
      let high = 0
      /** 높은 쪽이 다음 줄이면 1 */
      let side = 0
      const close = (to: number) => {
        if (from < 0) return
        // 끝은 이웃한 박스에 닿게 반 칸 늘린다. 옆이 턱으로 꺼지면 가로지르는 박스가 막으므로 허공으로 내밀지 않는다
        let level = high
        const reach = (end: number, next: number) => {
          if (next < 0 || next > size) return 0.5
          const [here, beside] = [heights[at(line + side, end)], heights[at(line + side, next)]]
          if (beside < here - STEP) return THICK / 2
          level = Math.min(level, (here + beside) / 2)
          return 0.5
        }
        const start = from - reach(from, from - 1)
        const stop = to + reach(to, to + 1)
        const middle = (start + stop) / 2
        boxes.push({
          kind: 'box',
          x: isRow ? middle : line + side,
          z: isRow ? line + side : middle,
          halfX: (stop - start) / 2,
          halfZ: THICK / 2,
          facing: isRow ? 0 : Math.PI / 2,
          bottom: low,
          top: level - UNDER,
          gate: null,
        })
        from = -1
      }
      for (let i = 0; i <= size; i++) {
        const a = heights[at(line, i)]
        const b = heights[at(line + 1, i)]
        if (Math.abs(a - b) <= STEP || !cellNear(line, i)) {
          close(i - 1)
          continue
        }
        const top = Math.max(a, b)
        const bottom = Math.min(a, b)
        // 높이가 다른 턱을 이으면 낮은 쪽이 허공을 가린다
        const up = b > a ? 1 : 0
        if (from >= 0 && (i - from >= LONGEST || Math.abs(top - high) > 0.25 || up !== side)) {
          close(i - 1)
        }
        if (from < 0) {
          from = i
          low = bottom
          high = top
          side = up
        } else {
          low = Math.min(low, bottom)
          high = Math.min(high, top)
        }
      }
      close(size)
    }
  }
  scan(true)
  scan(false)
  return boxes
}

/** 걸을 수 있는 칸에서 `NEAR_OPEN`칸 안이면 1 */
function nearOpen(open: Uint8Array, size: number): Uint8Array {
  const near = new Uint8Array(open.length)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      if (open[j * size + i] === 0) continue
      const fromI = Math.max(i - NEAR_OPEN, 0)
      const toI = Math.min(i + NEAR_OPEN, size - 1)
      for (let dj = Math.max(j - NEAR_OPEN, 0); dj <= Math.min(j + NEAR_OPEN, size - 1); dj++) {
        near.fill(1, dj * size + fromI, dj * size + toI + 1)
      }
    }
  }
  return near
}
