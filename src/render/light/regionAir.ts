// 지역마다 다른 공기의 색(04의 9.3절). 하늘빛과 달빛과 안개의 색을 플레이어가 선 땅에서 끌어낸다.
// 밝기(휘도)는 frame/smooth.ts가 정한 것을 지키므로 땅과 적과 예고는 어느 지역에서나 같은 밝기로 읽힌다.
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { RegionId } from '../../shared/ids.ts'
import { landShare } from '../build/farLands.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { REGION_AIR, type RegionAirColor } from '../materials/palette.ts'
import { luminance } from '../post/toneMap.ts'
import type { RenderView, RenderWorld } from '../types.ts'

/** 지역을 넘을 때 색이 따라오는 시간 상수(초). 땅의 경계에서 섞이는 폭과 겹쳐 몇 초에 걸쳐 옮는다 */
const SETTLE = 2.2
/** 물목 마을. 한가운데 `near`까지는 온전하고 `far`에서 못골의 색으로 풀린다(m) */
const VILLAGE = { x: 374, z: 877, near: 15, far: 34 }
/** 대주조당의 둥근 땅은 경계의 안팎으로 이만큼에 걸쳐 섞인다(m) */
const FOUNDRY_SPREAD = 14

const FOUNDRY = VALLEY_LAYOUT.regions.find(({ id }) => id === 'region.greatFoundry')?.area
const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1)

export type AirPlace = Exclude<RegionId, 'region.sunkenStreet'> | 'village'
export type AirShares = Record<AirPlace, number>

/** (x, z)의 공기에 각 지역이 드는 몫. 다 더하면 1이고 남는 몫은 못골이다 */
export function airShares(
  terrain: RenderWorld['terrain'],
  wood: number,
  x: number,
  z: number,
): AirShares {
  const { slag, ridge, foundry } = terrain ?? {}
  const round =
    foundry && FOUNDRY && 'circle' in FOUNDRY
      ? 0.5 +
        (FOUNDRY.radius - Math.hypot(x - FOUNDRY.circle.x, z - FOUNDRY.circle.z)) /
          (2 * FOUNDRY_SPREAD)
      : 0
  const outer = {
    'region.charWood': clamp01(wood),
    'region.slagFlat': slag ? landShare(slag, x, z) : 0,
    'region.coldRidge': ridge ? landShare(ridge, x, z) : 0,
    'region.greatFoundry': clamp01(round),
  }
  const sum = Object.values(outer).reduce((total, share) => total + share, 0)
  const over = Math.max(sum, 1)
  const rest = 1 - sum / over
  const away = Math.hypot(x - VILLAGE.x, z - VILLAGE.z)
  const near = terrain ? clamp01((VILLAGE.far - away) / (VILLAGE.far - VILLAGE.near)) : 0
  return {
    'region.charWood': outer['region.charWood'] / over,
    'region.slagFlat': outer['region.slagFlat'] / over,
    'region.coldRidge': outer['region.coldRidge'] / over,
    'region.greatFoundry': outer['region.greatFoundry'] / over,
    'region.pondVillage': rest * (1 - near),
    village: rest * near,
  }
}

export interface RegionAir {
  /** 프레임의 빛(frame.ts)을 정한 뒤, 되울림의 하늘(vfx/echoAir.ts) 앞에서 부른다 */
  update(view: RenderView, alpha: number): void
}

const PARTS = ['sky', 'moon', 'fog'] as const satisfies readonly (keyof RegionAirColor)[]

export function createRegionAir(
  shared: Pick<SharedUniforms, 'uAmbient' | 'uMoon' | 'uFogColor' | 'uWood'>,
  { terrain }: Pick<RenderWorld, 'terrain'>,
): RegionAir {
  const now = { sky: new Float32Array(3), moon: new Float32Array(3), fog: new Float32Array(3) }
  const goal = new Float32Array(3)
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
      const shares = Object.entries(airShares(terrain, shared.uWood.value, x, z))
      for (const part of PARTS) {
        goal.fill(0)
        for (const [place, share] of shares) {
          const color = REGION_AIR[place as AirPlace][part]
          for (let c = 0; c < 3; c++) goal[c] += share * color[c]
        }
        for (let c = 0; c < 3; c++) now[part][c] += (goal[c] - now[part][c]) * step
      }
      // 그을음 단의 색조(짙을수록 차다)는 지역의 하늘빛 위에 얹힌다
      shared.uAmbient.value = dress(shared.uAmbient.value, now.sky, true, ambient)
      shared.uMoon.value = dress(shared.uMoon.value, now.moon, false, moon)
      shared.uFogColor.value.set(now.fog[0], now.fog[1], now.fog[2])
    },
  }
}
