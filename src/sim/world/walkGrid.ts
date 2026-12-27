// 1 m 칸의 보행 격자와 여유 거리(06의 9.2절 6·7단계).
import type { WorldDef } from '../../data/world/worldDef.ts'
import { distanceToCollider } from './collide.ts'
import type { Collider } from './world.ts'

export interface WalkGrid {
  /** 격자의 서북 모서리와 한 변의 칸 수 */
  readonly x: number
  readonly z: number
  readonly size: number
  /**
   * 월드 좌표가 든 칸에서 가장 가까운 막힘까지의 칸 수(대각선도 1). 막힌 칸과 격자 밖은 0이다.
   * 반경 0.65 m 이하의 적은 1 이상, 그보다 큰 적은 2 이상인 칸을 지난다.
   */
  clearanceAt(x: number, z: number): number
}

/** 칸의 가운데에 이 반경의 몸이 설 수 없으면 막힌 칸이다 */
const BODY = 0.5

export function buildWalkGrid(
  def: Readonly<WorldDef>,
  colliders: readonly Collider[],
  area: Readonly<{ x: number; z: number; size: number }>,
): WalkGrid {
  const x = Math.floor(area.x)
  const z = Math.floor(area.z)
  const size = Math.ceil(area.x + area.size) - x
  const cells = new Uint8Array(size * size).fill(255)

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const low = Math.min(x + i, z + j)
      const high = Math.max(x + i, z + j) + 1
      if (low < def.edgeBand || high > def.size - def.edgeBand) cells[j * size + i] = 0
    }
  }
  eachSolidCell({ x, z, size }, colliders, (cell) => {
    cells[cell] = 0
  })
  spread(cells, size)
  return walkGridOver(cells, { x, z, size })
}

interface Area {
  x: number
  z: number
  size: number
}

export function walkGridOver(cells: Uint8Array, { x, z, size }: Readonly<Area>): WalkGrid {
  return {
    x,
    z,
    size,
    clearanceAt(px, pz) {
      const i = Math.floor(px) - x
      const j = Math.floor(pz) - z
      return i < 0 || j < 0 || i >= size || j >= size ? 0 : cells[j * size + i]
    },
  }
}

/** 충돌체 때문에 가운데에 몸이 설 수 없는 칸을 모두 부른다. 같은 칸을 여러 번 부를 수 있다 */
export function eachSolidCell(
  { x, z, size }: Readonly<Area>,
  colliders: readonly Collider[],
  visit: (cell: number) => void,
): void {
  for (const collider of colliders) {
    const reach = Math.hypot(collider.halfX, collider.halfZ) + BODY + 1
    const [fromI, toI] = [collider.x - reach - x, collider.x + reach - x].map(Math.floor)
    const [fromJ, toJ] = [collider.z - reach - z, collider.z + reach - z].map(Math.floor)
    for (let j = Math.max(fromJ, 0); j <= Math.min(toJ, size - 1); j++) {
      for (let i = Math.max(fromI, 0); i <= Math.min(toI, size - 1); i++) {
        const center = { x: x + i + 0.5, z: z + j + 0.5 }
        if (distanceToCollider(center, collider) < BODY) visit(j * size + i)
      }
    }
  }
}

/** 앞뒤로 한 번씩 훑어 막힘까지의 칸 수를 채운다. 격자 밖은 막힌 것으로 본다 */
export function spread(cells: Uint8Array, size: number): void {
  const at = (i: number, j: number) =>
    i < 0 || j < 0 || i >= size || j >= size ? 0 : cells[j * size + i]
  const relax = (i: number, j: number, side: 1 | -1) => {
    const least = Math.min(
      at(i - side, j),
      at(i - 1, j - side),
      at(i, j - side),
      at(i + 1, j - side),
    )
    const cell = j * size + i
    cells[cell] = Math.min(cells[cell], least + 1)
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) relax(i, j, 1)
  for (let j = size - 1; j >= 0; j--) for (let i = size - 1; i >= 0; i--) relax(i, j, -1)
}
