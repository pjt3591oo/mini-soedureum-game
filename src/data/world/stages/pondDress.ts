// 넓힌 못골의 길섶 나무와 갈대. 배치를 읽어 늘 같은 자리에 놓는다. 나무는 가는 줄기가 막고 갈대는 막지 않는다.
import { hash } from '../../../shared/hash.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { distanceToStrip, strip } from '../landStrips.ts'
import { moduleAt, type Structure } from '../structures.ts'
import { WAY_TREES } from '../wayTrees.ts'
import type { RoadDef } from '../worldDef.ts'
import { inMarsh, inPaddies, roughLand } from './pondTerrain.ts'

type Disc = Readonly<Vec2 & { radius: number }>

const chance = (name: string, i: number, j: number, salt: number) =>
  (hash('pondDress', name, i, j, salt) % 4096) / 4096
const cm = (value: number) => Math.round(value * 100) / 100

/** 옛 못골의 나무. 찌끼벌과 숯막 숲의 것은 옛 경계의 바깥이다 */
export const OLD_TREES: readonly Structure[] = WAY_TREES.filter(
  ({ x, z }) => z > 719 && x > 320 && x - 672 < (z - 712) * 0.8,
)

/** 격자의 간격(m)과 길, 물가에서 띄우는 거리(m) */
const TREE = { gap: 8.5, chance: 0.5, road: 2.2, shore: 4, from: 700 }
const REED = { gap: 2.1, road: 1.6, from: 712 }

interface Around {
  roads: readonly RoadDef[]
  /** 비우는 자리: 무리, 지점, 문 */
  clear: readonly Disc[]
  /** 이미 선 구조물 */
  built: readonly Vec2[]
}

/** 길의 가장자리까지의 거리. 길 안이 음수다 */
const roadsOf = (roads: readonly RoadDef[]) => {
  const parts = roads.flatMap(({ points, width }) =>
    points.slice(1).map((to, i) => strip([points[i].x, points[i].z], [to.x, to.z], width / 2 + 5)),
  )
  return (x: number, z: number) =>
    parts.reduce((least, each) => {
      const { left, right, top, bottom, half } = each
      if (x < left || x > right || z < top || z > bottom) return least
      return Math.min(least, distanceToStrip(x, z, each) - (half - 5))
    }, 5)
}

/** 새 땅의 나무. 논과 갈대밭은 트여 있어 드물다 */
export function newTrees({ roads, clear, built }: Around): Structure[] {
  const toRoad = roadsOf(roads)
  const found: Structure[] = []
  const cells = Math.floor(TREE.from / TREE.gap)
  for (let j = 18; j < cells; j++) {
    for (let i = 20; i < 108; i++) {
      const x = cm((i + 0.15 + 0.7 * chance('tree', i, j, 1)) * TREE.gap)
      const z = cm((j + 0.15 + 0.7 * chance('tree', i, j, 2)) * TREE.gap)
      const share = inPaddies(x, z) || inMarsh(x, z) ? 0.22 : TREE.chance
      if (chance('tree', i, j, 3) > share || roughLand(x, z) < TREE.shore) continue
      if (toRoad(x, z) < TREE.road) continue
      if (clear.some((each) => Math.hypot(each.x - x, each.z - z) < each.radius + 0.5)) continue
      if (built.some((each) => Math.hypot(each.x - x, each.z - z) < 4)) continue
      const state = chance('tree', i, j, 4) < 0.45 ? 'leaf' : 'bare'
      const facing = chance('tree', i, j, 5) * 6.28
      found.push({ ...moduleAt('wayTree', { x, z }, facing), state })
    }
  }
  return found
}

/** 갈대밭은 무더기로 빽빽하고, 다른 물가는 가장자리에만 띄엄띄엄 난다 */
export function newReeds({ roads, built }: Around): Structure[] {
  const toRoad = roadsOf(roads)
  const found: Structure[] = []
  const cells = Math.floor(REED.from / REED.gap)
  for (let j = 85; j < cells; j++) {
    for (let i = 85; i < 425; i++) {
      const x = cm((i + 0.1 + 0.8 * chance('reed', i, j, 1)) * REED.gap)
      const z = cm((j + 0.1 + 0.8 * chance('reed', i, j, 2)) * REED.gap)
      const land = roughLand(x, z)
      if (land < -4 || land > 26) continue
      const marsh = inMarsh(x, z)
      // 무더기의 굵기. 네 칸씩 같은 값을 나눠 갖는다
      const clump = chance('clump', Math.floor(x / 8), Math.floor(z / 8), 1)
      const share = marsh ? (clump > 0.52 ? 0.5 : 0.05) : land < 3 && clump > 0.6 ? 0.3 : 0
      if (chance('reed', i, j, 3) >= share) continue
      if (toRoad(x, z) < REED.road) continue
      if (built.some((each) => Math.hypot(each.x - x, each.z - z) < 1.6)) continue
      found.push(moduleAt('waterReed', { x, z }, chance('reed', i, j, 4) * 6.28))
    }
  }
  return found
}
