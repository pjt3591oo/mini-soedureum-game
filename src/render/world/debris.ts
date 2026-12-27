// 보행 경계 밖에 흩는 무너진 돌. 마당이 자로 자른 듯 끝나지 않게 한다. 막는 자리가 아니라 그림일 뿐이다.
import { hash } from '../../shared/hash.ts'

export interface DebrisSpot {
  kind: 'debris'
  x: number
  z: number
  facing: number
  width: number
  height: number
  depth: number
}

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const
/** 경계의 격자점 하나에 무더기가 놓일 확률과, 경계에서 물러나는 거리(m) */
const CHANCE = 0.6
const AWAY = { min: 0.9, max: 3.4 }
/** 안개가 다 덮는 거리 밖에는 놓지 않는다(m) */
const REACH = 45

/** (x, z)의 둘레에서 경계를 찾는다. 자리마다 늘 같다 */
export function debrisSpots(
  isWalkable: (x: number, z: number) => boolean,
  x: number,
  z: number,
): DebrisSpot[] {
  const spots: DebrisSpot[] = []
  for (let j = Math.round(z) - REACH; j <= z + REACH; j++) {
    for (let i = Math.round(x) - REACH; i <= x + REACH; i++) {
      if (!isWalkable(i, j)) continue
      for (const [dx, dz] of SIDES) {
        if (isWalkable(i + dx, j + dz)) continue
        const random = (k: number) => (hash('debris', i, j, dx, dz, k) % 4096) / 4096
        if (random(0) >= CHANCE) continue
        // 가까운 데 몰리고 멀수록 드물다
        const away = AWAY.min + (AWAY.max - AWAY.min) * random(1) ** 2
        const along = random(2) - 0.5
        const at = { x: i + dx * away - dz * along, z: j + dz * away + dx * along }
        if (isWalkable(at.x, at.z)) continue
        const size = 0.55 + 0.75 * random(3)
        spots.push({
          kind: 'debris',
          ...at,
          facing: 2 * Math.PI * random(4),
          width: size,
          height: size * (0.8 + 0.4 * random(5)),
          depth: size,
        })
      }
    }
  }
  return spots
}
