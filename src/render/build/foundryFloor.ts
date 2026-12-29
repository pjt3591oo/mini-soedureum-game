// 대주조당 안뜰의 바닥을 가르는 자료(02의 4.5절). 메인 스레드와 Worker가 같은 것을 읽는다.
// 셰이더의 짝은 shaders/foundryGround.glsl이다.
import type { Vec2 } from '../../shared/types.ts'

export interface FoundryFloor {
  /** 담장 안의 둥근 마당 */
  readonly yard: Readonly<Vec2> & { readonly radius: number }
  /** 먼동종. 판석의 줄눈과 쇳물 줄기가 여기로 모인다 */
  readonly bell: Readonly<Vec2>
  /** 굳은 쇳물 줄기의 한가운데를 잇는 선 */
  readonly runs: readonly (readonly Readonly<Vec2>[])[]
  /** 담장 밖이 모두 주조 도시면, 쇳물이 흐르던 큰 물길의 한가운데를 잇는 선 */
  readonly channel?: readonly Readonly<Vec2>[]
}

/** 줄기에서 이보다 먼 거리는 재지 않는다(m). 셰이더의 RUN_REACH와 같다 */
export const RUN_REACH = 4
/** 0은 안뜰의 밖이라는 뜻이라 가장 먼 거리도 이만큼은 남긴다. 셰이더의 RUN_LEAST와 같다 */
export const RUN_LEAST = 0.1
/** 큰 물길에서 이보다 먼 거리는 재지 않는다(m). 셰이더의 CHANNEL_REACH와 같다 */
export const CHANNEL_REACH = 14
/** 마당의 가장자리에서 이만큼 밖까지 적어 둔다(m). 셰이더가 섞는 폭보다 넓다 */
const MARGIN = 8

function awayFrom(x: number, z: number, a: Readonly<Vec2>, b: Readonly<Vec2>): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const along = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)
  const t = Math.min(Math.max(along, 0), 1)
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
}

/** 가장 가까운 줄기의 한가운데까지의 거리를 담은 값. 가까울수록 크고 안뜰의 밖은 0이다. 주조 도시에서는 큰 물길까지다 */
export function runShare({ yard, runs, channel }: FoundryFloor, x: number, z: number): number {
  const away = Math.hypot(x - yard.x, z - yard.z)
  if (channel && away > yard.radius) {
    let least = CHANNEL_REACH
    for (let i = 1; i < channel.length; i++)
      least = Math.min(least, awayFrom(x, z, channel[i - 1], channel[i]))
    return 1 - ((1 - RUN_LEAST) * least) / CHANNEL_REACH
  }
  if (away > yard.radius + MARGIN) return 0
  let least = RUN_REACH
  for (const run of runs) {
    for (let i = 1; i < run.length; i++) least = Math.min(least, awayFrom(x, z, run[i - 1], run[i]))
  }
  return 1 - ((1 - RUN_LEAST) * least) / RUN_REACH
}

/** (x, z)가 안뜰인 정도 0~1. 담장 밑에서 섞인다 */
export const yardShare = ({ yard }: FoundryFloor, x: number, z: number): number =>
  Math.min(Math.max(0.5 + (yard.radius - Math.hypot(x - yard.x, z - yard.z)) / 4, 0), 1)
