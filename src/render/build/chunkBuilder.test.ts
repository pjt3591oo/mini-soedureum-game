import { describe, expect, test } from 'vitest'
import type { Structure } from '../../data/world/structures.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import { LIGHTMAP_SIZE } from './bake.ts'
import {
  CHUNK_ROW,
  type ChunkData,
  type ChunkSource,
  createChunkBuilder,
  finish,
} from './chunkBuilder.ts'
import { packColliders, unpackColliders } from './colliders.ts'
import { ledgeBoxes } from './ledges.ts'
import { LIQUID, settlePools, type TerrainMap } from './terrainMap.ts'

const SIZE = 192
const ROW = SIZE + 1

/** 물결치는 땅에 2 m 턱, 못, 길이 청크 경계(64, 128)를 가로지른다 */
function terrain(): TerrainMap {
  const heights = Float32Array.from({ length: ROW * ROW }, (_, at) => {
    const x = at % ROW
    const z = Math.floor(at / ROW)
    return Math.sin(x / 9) + 0.6 * Math.cos(z / 7) + (z > 100 ? 2 : 0)
  })
  const open = new Uint8Array(SIZE * SIZE).fill(1)
  const liquid = new Uint8Array(SIZE * SIZE)
  for (let z = 50; z < 60; z++) {
    for (let x = 58; x < 72; x++) {
      liquid[z * SIZE + x] = LIQUID.water
      open[z * SIZE + x] = 0
    }
  }
  for (let x = 0; x < SIZE; x++) open[100 * SIZE + x] = 0
  return {
    size: SIZE,
    ...settlePools(SIZE, heights, liquid),
    open,
    liquid,
    paved: [
      {
        points: [
          { x: 20, z: 30 },
          { x: 170, z: 44 },
        ],
        width: 5,
      },
    ],
    lamps: [{ x: 62, y: 4, z: 36, radius: 7 }],
    fires: [{ x: 100, y: 4, z: 66, radius: 5 }],
  }
}

const pillar = (x: number, z: number): ColliderView => ({
  ...{ kind: 'circle', x, z, halfX: 0.45, halfZ: 0.45, facing: 0, bottom: 0, top: 5, gate: null },
})
const structure = (x: number, z: number): Structure => ({
  ...{ kind: 'clusteredPillar', x, z, facing: 0, width: 0.9, height: 4, depth: 0.9 },
})

const map = terrain()
const source: ChunkSource = {
  terrain: map,
  colliders: packColliders([pillar(62, 20), pillar(66, 58), ...ledgeBoxes(map)]),
  structures: [structure(62, 20), structure(66, 58), structure(80, 30)],
}
const build = createChunkBuilder(source)
const chunk = (cx: number, cz: number) => finish(build(cz * CHUNK_ROW + cx))

/** 왼쪽(또는 위) 청크의 끝 줄과 오른쪽(아래) 청크의 첫 줄 */
function borders(a: ChunkData, b: ChunkData, isRow: boolean) {
  const line = (each: ChunkData, last: boolean) => {
    const pick = (array: ArrayLike<number>, side: number, step: number, from: number, to: number) =>
      Array.from({ length: side }, (_, i) => {
        const fixed = last ? side - 1 : 0
        const at = (isRow ? fixed * side + i : i * side + fixed) * step
        return Array.from({ length: to - from }, (_, k) => array[at + from + k])
      })
    return {
      height: pick(each.position, 65, 3, 1, 2),
      normal: pick(each.normal, 65, 4, 0, 4),
      ground: pick(each.ground, 65, 4, 0, 4),
      bake: pick(each.bake, LIGHTMAP_SIZE, 4, 0, 4),
    }
  }
  return [line(a, true), line(b, false)]
}

describe('청크 만들기', () => {
  const middle = chunk(1, 0)
  const west = chunk(0, 0)
  const south = chunk(1, 1)

  test('이웃한 청크의 경계에서 높이, 법선, 길, 라이트맵이 같다', () => {
    for (const [a, b] of [borders(west, middle, false), borders(middle, south, true)]) {
      expect(a.height).toEqual(b.height)
      expect(a.normal).toEqual(b.normal)
      expect(a.ground).toEqual(b.ground)
      expect(a.bake).toEqual(b.bake)
    }
  })

  test('경계의 라이트맵에 그림자와 불빛이 정말로 있다', () => {
    const [{ bake }] = borders(west, middle, false)
    const shaded = bake.filter(([moon]) => moon < 128).length
    const lit = bake.filter(([, lamp]) => lamp > 40).length
    expect(shaded).toBeGreaterThan(5)
    expect(lit).toBeGreaterThan(20)
  })

  test('소품이 받는 빛은 그 청크의 것만, 등에 가까울수록 밝다', () => {
    expect(west.props).toHaveLength(3)
    expect(middle.props).toHaveLength(6)
    expect(west.props[1]).toBe(0)
    // 달빛은 자기 그림자를 빼고 잰다
    expect(west.props[0]).toBeGreaterThan(0.7)
  })

  test('수면은 못의 칸마다 삼각형 둘이고 땅에서 보이는 만큼만 낮다', () => {
    // x 58~71 가운데 6칸이 서쪽, 8칸이 가운데 청크다
    expect(west.pools.length / 24).toBe(6 * 10)
    expect(middle.pools.length / 24).toBe(8 * 10)
    const levels = new Set([...west.pools, ...middle.pools].filter((_, i) => i % 4 === 1))
    expect(levels.size).toBe(1)
  })

  test('수면의 높이를 주면 4 m 판이 못을 모두 덮고 그 높이에 평평하다', () => {
    const flat = createChunkBuilder({ ...source, terrain: { ...map, level: -0.08 } })
    const { pools } = finish(flat(1))
    const corners = Array.from({ length: pools.length / 4 }, (_, i) =>
      pools.slice(i * 4, i * 4 + 4),
    )
    expect(new Set(corners.map(([, y]) => y))).toEqual(new Set([Math.fround(-0.08)]))
    // 가운데 청크의 못은 청크 안에서 x 0~7이다. 판은 4 m 칸에 맞춰 넉넉히 덮고 땅의 높낮이가 물가를 그린다
    const xs = corners.map(([x]) => x)
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 8])
    expect(pools.length).toBeLessThan(middle.pools.length)
  })

  test('줄마다 쉬어 취소할 틈을 준다', () => {
    let steps = 0
    const run = build(0)
    while (!run.next().done) steps += 1
    expect(steps).toBeGreaterThanOrEqual(16)
  })
})

test('충돌체를 배열로 옮겨도 그대로이고 문은 빠진다', () => {
  const box: ColliderView = {
    ...{ kind: 'box', x: 3.5, z: 4.25, halfX: 2, halfZ: 0.5, facing: 0.5, bottom: 1, top: 5 },
    gate: null,
  }
  const packed = packColliders([box, { ...box, gate: 'gate.a' }, pillar(1, 2)])
  expect(packed).toHaveLength(16)
  const [first, second] = unpackColliders(packed)
  expect(first).toEqual(box)
  expect(second.kind).toBe('circle')
})

describe('못', () => {
  test('걸을 수 있는 땅의 높이는 그대로이고 바닥은 수면 아래다', () => {
    const { heights, liquid } = map
    const before = Float32Array.from({ length: ROW * ROW }, (_, at) => {
      const x = at % ROW
      const z = Math.floor(at / ROW)
      return Math.sin(x / 9) + 0.6 * Math.cos(z / 7) + (z > 100 ? 2 : 0)
    })
    let dug = 0
    for (let z = 1; z < SIZE; z++) {
      for (let x = 1; x < SIZE; x++) {
        const cells = [(z - 1) * SIZE + x - 1, (z - 1) * SIZE + x, z * SIZE + x - 1, z * SIZE + x]
        const at = z * ROW + x
        if (cells.every((cell) => liquid[cell] !== LIQUID.none)) {
          expect(heights[at]).toBeLessThan(map.surface[cells[3]])
          dug += 1
        } else {
          expect(heights[at]).toBe(before[at])
          // 물가의 땅은 수면보다 높다. 물이 허공에 뜨지 않는다
          const wet = cells.find((cell) => liquid[cell] !== LIQUID.none)
          if (wet !== undefined) expect(heights[at]).toBeGreaterThan(map.surface[wet])
        }
      }
    }
    expect(dug).toBe(13 * 9)
  })
})

describe('턱', () => {
  test('2 m 턱을 빈틈없이 잇고 위쪽 땅의 높이로 가린다', () => {
    const along = ledgeBoxes(map).filter(({ z, facing }) => z === 101 && facing === 0)
    const covered = new Uint8Array(SIZE + 1)
    for (const { x, halfX, top, bottom, halfZ } of along) {
      expect(halfZ).toBeCloseTo(0.1)
      expect(top - bottom).toBeGreaterThan(1.5)
      covered.fill(1, Math.max(Math.ceil(x - halfX), 0), Math.floor(x + halfX) + 1)
      const at = Math.round(x)
      expect(Math.abs(top - map.heights[101 * ROW + at])).toBeLessThan(0.6)
    }
    expect(covered.every((each) => each === 1)).toBe(true)
  })
})
