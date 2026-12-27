// 부서지는 주물의 조각(05의 11.6절). 면을 하나씩 날리면 색종이로 보이므로 가까운 면끼리 한 덩이로 묶는다.
import { hash } from '../../shared/hash.ts'

/** 한 덩이의 크기(m) */
export const CHUNK_SIZE_M = 0.24

/**
 * 덩이를 나누는 법. 수를 주면 그 크기(m)의 격자다. `sectors`는 x축 둘레의 각으로 나눠 둥근 판이 몇 쪽으로 쪼개진다.
 * `whole`은 파트 전체가 한 덩이, `solids`는 서로 떨어진 물건(장작 하나하나)마다 한 덩이다
 */
export type ChunkCut = number | 'whole' | 'solids' | { sectors: number }

/** 꼭짓점을 함께 쓰는 면끼리 묶은 번호 */
function solidsOf(position: Float32Array): (face: number) => number {
  const parent: number[] = []
  const rootOf = (i: number): number => {
    let at = i
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]]
      at = parent[at]
    }
    return at
  }
  const seen = new Map<string, number>()
  for (let vertex = 0; vertex < position.length / 3; vertex++) {
    const face = Math.floor(vertex / 3)
    parent[face] ??= face
    const o = vertex * 3
    const key = [position[o], position[o + 1], position[o + 2]]
      .map((value) => Math.round(value * 1000))
      .join()
    const first = seen.get(key)
    if (first === undefined) seen.set(key, face)
    else parent[rootOf(face)] = rootOf(first)
  }
  return rootOf
}

/** 정점마다 (덩이의 중심 xyz, 덩이의 난수 0~1) */
export function buildChunks(position: Float32Array, cut: ChunkCut = CHUNK_SIZE_M): Float32Array {
  const faces = position.length / 9
  const keys: number[] = []
  const sums = new Map<number, [x: number, y: number, z: number, count: number]>()
  const solid = cut === 'solids' ? solidsOf(position) : null
  const keyOf = (face: number, x: number, y: number, z: number): number => {
    if (cut === 'whole') return 0
    if (solid) return solid(face)
    if (typeof cut === 'object') {
      const share = (Math.atan2(z, y) + Math.PI) / (2 * Math.PI)
      return Math.floor(share * cut.sectors) % cut.sectors
    }
    const cell = (value: number) => Math.floor(value / (cut as number))
    return hash(cell(x), cell(y), cell(z))
  }
  for (let face = 0; face < faces; face++) {
    const o = face * 9
    const x = (position[o] + position[o + 3] + position[o + 6]) / 3
    const y = (position[o + 1] + position[o + 4] + position[o + 7]) / 3
    const z = (position[o + 2] + position[o + 5] + position[o + 8]) / 3
    const key = keyOf(face, x, y, z)
    keys.push(key)
    const sum = sums.get(key) ?? [0, 0, 0, 0]
    sums.set(key, [sum[0] + x, sum[1] + y, sum[2] + z, sum[3] + 1])
  }
  const out = new Float32Array((position.length / 3) * 4)
  for (let i = 0; i < out.length / 4; i++) {
    const key = keys[Math.floor(i / 3)]
    const [x, y, z, count] = sums.get(key) ?? [0, 0, 0, 1]
    out.set([x / count, y / count, z / count, hash('chunk', key) / 2 ** 32], i * 4)
  }
  return out
}
