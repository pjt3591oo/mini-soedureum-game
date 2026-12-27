// 안이 빈 고리 예고(02의 10.5절 모루등). `light/shapes.ts`가 비워 둔 B의 넷째 칸에 안쪽 반경을 적는다.
// 셰이더(shapes.glsl, marker.frag)는 원일 때만 이 칸을 읽는다.
import type { HazardView } from '../../sim/view.ts'

/** 담긴 예고 `count`개에 안쪽 반경을 적는다. 고리가 아니면 0이다 */
export function writeInner(
  hazards: readonly HazardView[],
  a: Float32Array,
  b: Float32Array,
  count: number,
): void {
  for (let i = 0; i < count; i++) b[i * 4 + 3] = 0
  for (const { alive, ground, inner, shape, x, z } of hazards) {
    if (!alive || !ground || !inner || shape?.kind !== 'circle') continue
    for (let i = 0; i < count; i++) {
      const o = i * 4
      // 두 고리는 가운데가 같고 바깥 반경이 다르다. 배열은 32비트라 그만큼 뭉갠 값과 견준다
      const same =
        a[o] === Math.fround(x) &&
        a[o + 1] === Math.fround(z) &&
        a[o + 2] === 0 &&
        b[o] === Math.fround(shape.radius)
      if (same) b[o + 3] = inner
    }
  }
}
