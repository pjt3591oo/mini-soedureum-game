// 지형 메시와 그 위의 높이(05의 12.1절). 표식 판의 정점도 같은 함수로 높이를 구한다.
import { CHUNK_SIZE } from '../../shared/constants.ts'

const VERTS = CHUNK_SIZE + 1

export type HeightAt = (x: number, z: number) => number

export interface TerrainMeshData {
  /** 청크의 지역 좌표(m). y는 월드 높이다 */
  position: Float32Array
  /** 넷째 성분은 보행 경계까지의 거리. 0.5가 경계이고 바깥이 크다. 1 m가 1/8이다 */
  normal: Int8Array
  index: Uint16Array
}

/** 1 m 격자점의 높이만 읽어 메시와 같은 삼각형 위의 높이를 낸다. 셰이더의 짝은 common.glsl의 terrainY다 */
export function terrainY(heightAt: HeightAt, x: number, z: number): number {
  const i = Math.floor(x)
  const j = Math.floor(z)
  const fx = x - i
  const fz = z - j
  const a = heightAt(i, j)
  const d = heightAt(i + 1, j + 1)
  if (fx >= fz) {
    const b = heightAt(i + 1, j)
    return a + (b - a) * fx + (d - b) * fz
  }
  const c = heightAt(i, j + 1)
  return a + (c - a) * fz + (d - c) * fx
}

/** 경계에서 이만큼까지만 거리를 담는다(m) */
const EDGE_REACH = 4
/** 가까운 격자점부터 본다 */
const AROUND = Array.from({ length: (2 * EDGE_REACH + 1) ** 2 }, (_, i) => {
  const dx = (i % (2 * EDGE_REACH + 1)) - EDGE_REACH
  const dz = Math.floor(i / (2 * EDGE_REACH + 1)) - EDGE_REACH
  return { dx, dz, away: Math.hypot(dx, dz) }
})
  .filter(({ away }) => away > 0 && away <= EDGE_REACH)
  .sort((a, b) => a.away - b.away)

/** 보행 경계까지의 부호 거리(m). 걸을 수 있는 쪽이 0 이하이고 ±4에서 자른다 */
export function walkEdge(
  isWalkable: (x: number, z: number) => boolean,
  x: number,
  z: number,
): number {
  const inside = isWalkable(x, z)
  const across = AROUND.find(({ dx, dz }) => isWalkable(x + dx, z + dz) !== inside)
  const away = across?.away ?? EDGE_REACH + 1
  // 경계선은 걸을 수 있는 마지막 격자점에 놓인다
  return inside ? Math.max(1 - away, -EDGE_REACH) : Math.min(away, EDGE_REACH)
}

/** 65×65 정점. 칸마다 대각선은 (x, z)에서 (x+1, z+1)로 긋는다 */
export function buildTerrainMesh(
  originX: number,
  originZ: number,
  heightAt: HeightAt,
  isWalkable: (x: number, z: number) => boolean,
): TerrainMeshData {
  const position = new Float32Array(VERTS * VERTS * 3)
  const normal = new Int8Array(VERTS * VERTS * 4)
  for (let j = 0; j < VERTS; j++) {
    for (let i = 0; i < VERTS; i++) {
      const at = j * VERTS + i
      const x = originX + i
      const z = originZ + j
      position.set([i, heightAt(x, z), j], at * 3)
      const nx = (heightAt(x - 1, z) - heightAt(x + 1, z)) / 2
      const nz = (heightAt(x, z - 1) - heightAt(x, z + 1)) / 2
      const scale = 127 / Math.hypot(nx, 1, nz)
      normal.set(
        [
          Math.round(nx * scale),
          Math.round(scale),
          Math.round(nz * scale),
          Math.round(127 * (0.5 + walkEdge(isWalkable, x, z) / 8) - 0.5),
        ],
        at * 4,
      )
    }
  }
  return { position, normal, index: buildTerrainIndex() }
}

/** 삼각형의 차례. 모든 청크가 같다 */
export function buildTerrainIndex(): Uint16Array<ArrayBuffer> {
  const index = new Uint16Array(CHUNK_SIZE * CHUNK_SIZE * 6)
  for (let j = 0; j < CHUNK_SIZE; j++) {
    for (let i = 0; i < CHUNK_SIZE; i++) {
      const a = j * VERTS + i
      const b = a + 1
      const c = a + VERTS
      const d = c + 1
      index.set([a, c, d, a, d, b], (j * CHUNK_SIZE + i) * 6)
    }
  }
  return index
}
