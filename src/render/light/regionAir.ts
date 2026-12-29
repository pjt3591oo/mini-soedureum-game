// 스테이지마다 다른 공기의 색(04의 9.3절). 하늘빛과 달빛과 안개가 땅의 색에서 마을의 색으로 풀린다.
// 밝기(휘도)는 frame/smooth.ts가 정한 것을 지키므로 땅과 적과 예고는 어느 지역에서나 같은 밝기로 읽힌다.
import { stageRegion, villageShare } from '../../data/world/stages/here.ts'
import { stageHere } from '../../data/world/stages/index.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { REGION_AIR, type RegionAirColor, VILLAGE_AIR } from '../materials/palette.ts'
import { luminance } from '../post/toneMap.ts'
import type { RenderView, RenderWorld } from '../types.ts'

/** 마을을 드나들 때 색이 따라오는 시간 상수(초). 마을이 풀리는 폭과 겹쳐 몇 초에 걸쳐 옮는다 */
const SETTLE = 2.2

export interface RegionAir {
  /** 프레임의 빛(frame.ts)을 정한 뒤, 되울림의 하늘(vfx/echoAir.ts) 앞에서 부른다 */
  update(view: RenderView, alpha: number): void
}

const PARTS = ['sky', 'moon', 'fog'] as const satisfies readonly (keyof RegionAirColor)[]

export function createRegionAir(
  shared: Pick<SharedUniforms, 'uAmbient' | 'uMoon' | 'uFogColor'>,
  { terrain }: Pick<RenderWorld, 'terrain'>,
): RegionAir {
  const now = { sky: new Float32Array(3), moon: new Float32Array(3), fog: new Float32Array(3) }
  const ambient = new Float32Array(3)
  const moon = new Float32Array(3)
  let last = Number.NaN
  /** `from`의 휘도를 지키며 `hue`의 색을 입힌다. `keep`이면 `from`의 색조도 곱으로 남긴다 */
  const dress = (
    from: ArrayLike<number>,
    hue: Float32Array,
    keep: boolean,
    out: Float32Array<ArrayBuffer>,
  ) => {
    const want = luminance([from[0], from[1], from[2]])
    for (let c = 0; c < 3; c++) out[c] = hue[c] * (keep ? from[c] : 1)
    const scale = want / Math.max(luminance([out[0], out[1], out[2]]), 1e-6)
    for (let c = 0; c < 3; c++) out[c] *= scale
    return out
  }
  return {
    update({ player: { x, z }, time }, alpha) {
      const at = (time.tick + alpha) / TICKS_PER_SEC
      // 처음이거나 시계가 되돌아갔으면 곧바로 맞춘다
      const seconds = at >= last ? at - last : Number.POSITIVE_INFINITY
      last = at
      const step = 1 - Math.exp(-seconds / SETTLE)
      // 땅이 없는 방과 룩 장면은 못골의 공기를 쓴다
      const land = REGION_AIR[terrain ? stageRegion() : 'region.pondVillage']
      const village = VILLAGE_AIR[stageHere().id]
      const inside = terrain ? villageShare(x, z) : 0
      for (const part of PARTS) {
        for (let c = 0; c < 3; c++) {
          const goal = land[part][c] + (village[part][c] - land[part][c]) * inside
          now[part][c] += (goal - now[part][c]) * step
        }
      }
      // 그을음 단의 색조(짙을수록 차다)는 지역의 하늘빛 위에 얹힌다
      shared.uAmbient.value = dress(shared.uAmbient.value, now.sky, true, ambient)
      shared.uMoon.value = dress(shared.uMoon.value, now.moon, false, moon)
      shared.uFogColor.value.set(now.fog[0], now.fog[1], now.fog[2])
    },
  }
}
