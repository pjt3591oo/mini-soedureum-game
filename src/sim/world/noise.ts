// 지형에 쓰는 격자 잡음. 격자점마다 해시로 값을 정하고 5차식으로 잇는다.
import { finalize32 } from '../../shared/hash.ts'

/** 1 m보다 긴 파장으로 나눈 좌표를 넣는다. −1~1 */
export type Noise = (x: number, z: number) => number

export function createNoise(seed: number): Noise {
  const corner = (ix: number, iz: number) =>
    finalize32(seed ^ Math.imul(ix, 0x9e3779b1) ^ Math.imul(iz, 0x85ebca77)) / 0x7fff_ffff - 1
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  return (x, z) => {
    const ix = Math.floor(x)
    const iz = Math.floor(z)
    const u = ease(x - ix)
    const north = corner(ix, iz) * (1 - u) + corner(ix + 1, iz) * u
    const south = corner(ix, iz + 1) * (1 - u) + corner(ix + 1, iz + 1) * u
    const v = ease(z - iz)
    return north * (1 - v) + south * v
  }
}
