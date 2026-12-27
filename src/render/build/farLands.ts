// 찌끼벌과 식은 능선의 땅을 가르는 자료(02의 4.3절, 4.4절). 메인 스레드와 Worker가 같은 것을 읽는다.
// 셰이더의 짝은 shaders/farGround.glsl이다.
import type { Vec2 } from '../../shared/types.ts'

interface Disc extends Readonly<Vec2> {
  readonly radius: number
}

/** 한 지역의 땅. 대주조당의 둥근 바닥(`hole`)은 어느 쪽도 아니다 */
export interface FarLand {
  readonly polygon: readonly Readonly<Vec2>[]
  readonly hole: Disc
  /** 보스의 터. 바닥에 터의 무늬가 진다 */
  readonly yard: Disc
}

/** 지역의 경계에서 안팎으로 이만큼에 걸쳐 섞인다(m) */
const SPREAD = 9
/** 터의 가운데에서 이만큼까지의 거리를 셰이더에 넘긴다(m). 셰이더의 YARD_REACH와 같다 */
export const YARD_REACH = 32

function awayFrom(x: number, z: number, a: Readonly<Vec2>, b: Readonly<Vec2>): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const length = dx * dx + dz * dz
  const t = length === 0 ? 0 : ((x - a.x) * dx + (z - a.z) * dz) / length
  const along = Math.min(Math.max(t, 0), 1)
  return Math.hypot(x - a.x - dx * along, z - a.z - dz * along)
}

/** 경계까지의 거리(m). 안쪽이 양수다 */
export function depthInLand({ polygon, hole }: FarLand, x: number, z: number): number {
  let least = Number.POSITIVE_INFINITY
  let isInside = false
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]
    least = Math.min(least, awayFrom(x, z, a, b))
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) {
      isInside = !isInside
    }
  })
  return Math.min(isInside ? least : -least, Math.hypot(x - hole.x, z - hole.z) - hole.radius)
}

/** (x, z)가 그 지역의 땅인 정도 0~1. 경계에서 0.5다 */
export const landShare = (land: FarLand, x: number, z: number): number =>
  Math.min(Math.max(0.5 + (0.5 * depthInLand(land, x, z)) / SPREAD, 0), 1)

/** 터의 가운데까지의 거리를 0~1로. 1이면 터와 멀다 */
export const yardAway = (lands: readonly (FarLand | undefined)[], x: number, z: number): number =>
  lands.reduce(
    (least, land) =>
      land ? Math.min(least, Math.hypot(x - land.yard.x, z - land.yard.z) / YARD_REACH) : least,
    1,
  )
