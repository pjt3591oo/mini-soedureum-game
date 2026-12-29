// 물목 마을 한가운데에 놓은 큰 살림이 길을 막거나 옛 저장을 가두지 않는지 본다(02의 3.1절, 04의 9.4절).
import { beforeAll, describe, expect, test } from 'vitest'
import type { Structure } from '../../src/data/world/structures.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { POND_FOLK } from '../../src/data/world/villageFolk.ts'
import { VILLAGE_PATHS, VILLAGE_STRUCTURES } from '../../src/data/world/villagePlaces.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { createNewSave } from '../../src/sim/save/schema.ts'
import { createState } from '../../src/sim/state.ts'
import { collidersOf, distanceToCollider, placeBody } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { createStageWorld } from './stageWorld.ts'

const BIG: readonly Structure['kind'][] = [
  ...(['armsRack', 'banner', 'cauldronRig'] as const),
  ...(['cargoHeap', 'feastTable', 'loadWagon'] as const),
]
const placed = VILLAGE_STRUCTURES.filter(({ kind }) => BIG.includes(kind))
const BELL: Vec2 = { x: 374, z: 880 }
const PLAYER_RADIUS = 0.4

let world: GeneratedWorld
beforeAll(() => {
  world = createStageWorld('stage.pond')
})

/** 꺾은선에서 가장 가까운 큰 살림까지의 거리(m) */
function gapAlong(points: readonly Vec2[]): number {
  let least = Number.POSITIVE_INFINITY
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]]
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1)
    for (let k = 0; k <= steps; k++) {
      const at = { x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps }
      for (const each of placed.flatMap(collidersOf))
        least = Math.min(least, distanceToCollider(at, each))
    }
  }
  return least
}
const beside = (at: Vec2) => gapAlong([at, { x: at.x + 0.01, z: at.z }])

describe('물목 마을의 큰 살림', () => {
  test('여섯 곳이 넘고 저마다 막는 자리가 있다', () => {
    expect(placed.length).toBeGreaterThanOrEqual(6)
    for (const each of placed) expect(collidersOf(each), each.kind).toHaveLength(1)
  })

  test('종과 사람 둘레, 되살아나는 자리를 비운다', () => {
    expect(beside(BELL)).toBeGreaterThan(3)
    for (const { id, x, z } of POND_FOLK) expect(beside({ x, z }), id).toBeGreaterThan(2.5)
    const { player } = createState(7, world, bellSave())
    expect(beside(player)).toBeGreaterThan(3)
  })

  test('마을의 길, 종에서 사람마다 가는 길은 4 m 넘게, 큰길은 제 폭 넘게 빈다', () => {
    for (const { points } of VILLAGE_PATHS) expect(gapAlong(points)).toBeGreaterThan(2)
    for (const { id, x, z } of POND_FOLK) {
      if (id === 'npc.guide') continue
      expect(gapAlong([BELL, { x: x - 0.8, z: z + 0.8 }]), id).toBeGreaterThan(2)
    }
    // 할 일의 화살표가 큰길에서 종으로 이끄는 길
    const lane = [
      { x: 392, z: 876 },
      { x: 384, z: 877.5 },
      { x: 376, z: 878.5 },
    ]
    expect(gapAlong(lane)).toBeGreaterThan(2)
    for (const { points, width } of VALLEY_LAYOUT.roads)
      expect(gapAlong(points)).toBeGreaterThan(width / 2)
  })

  test('적의 길 찾기가 새 자리를 막힌 칸으로 안다', () => {
    for (const { kind, x, z } of placed)
      expect(world.walk.clearanceAt(Math.floor(x), Math.floor(z)), kind).toBe(0)
  })
})

function bellSave() {
  const save = createNewSave(7)
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.done = ['poi.sluiceBell']
  save.world.coldGateOpen = true
  return save
}

describe('옛 저장', () => {
  test('저장에는 선 자리가 없어 마지막 종 앞에서 이어 한다', () => {
    const { player } = createState(7, world, bellSave())
    expect(Math.hypot(player.x - BELL.x, player.z - BELL.z)).toBeLessThan(4)
    for (const each of world.colliders)
      expect(distanceToCollider(player, each)).toBeGreaterThan(PLAYER_RADIUS - 0.02)
  })

  test('큰 살림 속에 놓인 몸은 곁의 걷는 땅으로 밀려난다', () => {
    for (const { kind, x, z } of placed) {
      for (const [dx, dz] of [
        [0, 0],
        [0.4, -0.3],
        [-0.5, 0.2],
      ]) {
        const body = { x: x + dx, z: z + dz }
        placeBody(world, body, PLAYER_RADIUS)
        for (const each of world.colliders)
          expect(distanceToCollider(body, each), kind).toBeGreaterThan(PLAYER_RADIUS - 0.02)
        expect(Math.hypot(body.x - x, body.z - z), kind).toBeLessThan(4)
      }
    }
  })
})
