import { describe, expect, test } from 'vitest'
import { DELVE_PIECE_IDS } from '../../data/world/delvePieces.ts'
import { buildDelveMap } from '../../sim/delve/map.ts'
import { collidersOf } from '../../sim/world/collide.ts'
import {
  bakeDelve,
  buildDelveFloor,
  DELVE_LOOKS,
  delveEdge,
  delveFires,
  dressDelve,
  pitShare,
  sampleDelve,
} from './delveFloor.ts'
import { POND_MODELS } from './pondMesh.ts'

const maps = Array.from({ length: 6 }, (_, seed) =>
  buildDelveMap(seed + 1, seed % 2 ? 'boss.anvilBack' : 'boss.millWheel'),
)

describe('굴의 바닥', () => {
  test('조각마다 모습이 있고 벽의 상태는 모델에 있는 것이다', () => {
    const states: readonly string[] = POND_MODELS.castWall.states
    for (const id of DELVE_PIECE_IDS) {
      expect(DELVE_LOOKS[id].walls.every((each) => states.includes(each))).toBe(true)
    }
    const looks = DELVE_PIECE_IDS.map((id) => JSON.stringify(DELVE_LOOKS[id]))
    // 다리 둘은 방향만 다르다
    expect(new Set(looks).size).toBe(DELVE_PIECE_IDS.length - 1)
  })

  test('걸을 수 있는 자리에는 쇳물 못이 없고 바닥의 높이가 0이다', () => {
    for (const map of maps) {
      const { position, land } = buildDelveFloor(map)
      for (let i = 0; i < position.length / 3; i++) {
        const [x, y, z] = position.subarray(i * 3, i * 3 + 3)
        if (delveEdge(map, x, z) > 0) continue
        expect(y).toBe(0)
        expect(land[i * 4 + 3]).toBe(0)
        expect(pitShare(map, x, z)).toBe(0)
      }
    }
  })

  test('방과 이음 길의 바닥이 빠짐없이 덮인다', () => {
    for (const map of maps) {
      const { position, index } = buildDelveFloor(map)
      const cells = new Set<string>()
      for (let i = 0; i < index.length; i += 6) {
        cells.add(`${position[index[i] * 3]},${position[index[i] * 3 + 2]}`)
      }
      for (const { x, z, halfX, halfZ } of [
        ...map.passages,
        ...map.rooms.map((room) => ({ ...room, ...room.floor })),
      ]) {
        for (let px = Math.floor(x - halfX); px < x + halfX; px++) {
          for (let pz = Math.floor(z - halfZ); pz < z + halfZ; pz++) {
            if (delveEdge(map, px + 0.5, pz + 0.5) < 0) expect(cells.has(`${px},${pz}`)).toBe(true)
          }
        }
      }
    }
  })

  test('남쪽과 서쪽에 높은 벽을 세우지 않는다. 카메라와 플레이어 사이다', () => {
    for (const map of maps) {
      for (const each of dressDelve(map)) {
        if (each.kind !== 'castWall') continue
        // 앞면이 남쪽이나 서쪽을 본다. 곧 방의 북쪽이나 동쪽에 섰다
        expect(Math.sin(each.facing) + Math.cos(each.facing)).toBeGreaterThan(0.5)
      }
    }
  })

  test('구운 빛은 못 가의 다리와 도가니 둘레에서 밝다', () => {
    for (const map of maps) {
      const structures = dressDelve(map)
      const bake = bakeDelve(map, structures.flatMap(collidersOf), delveFires(map, structures))
      const out = new Float32Array(3)
      for (const each of structures.filter(({ kind }) => kind === 'crucible')) {
        sampleDelve(bake, each.x + 2.2, each.z, out)
        expect(out[2]).toBeGreaterThan(0.3)
        expect(out[1]).toBe(0)
      }
      for (const { x, z } of map.rooms.filter(({ piece }) => DELVE_LOOKS[piece].pit)) {
        sampleDelve(bake, x, z, out)
        expect(out[2]).toBeGreaterThan(0.05)
      }
    }
  })
})
