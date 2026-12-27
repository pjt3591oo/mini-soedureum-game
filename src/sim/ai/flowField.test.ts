import { describe, expect, test } from 'vitest'
import { ARENA_BELL } from '../../data/world/arena.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { createArenaWorld } from '../arena/world.ts'
import { distanceToCollider, moveBody } from '../world/collide.ts'
import { type Collider, createSimWorld } from '../world/world.ts'
import { createFlowField } from './flowField.ts'

const box = (x: number, z: number, halfX: number, halfZ: number): Collider => ({
  ...{ kind: 'box', x, z, halfX, halfZ, facing: 0, bottom: 0, top: 4, gate: null },
})
const area = { x: 300, z: 900, size: 80 }
const worldOf = (colliders: Collider[]) => createSimWorld({ def: WORLD_DEF, colliders, area })
const out = { x: 0, z: 0 }

/** 흐름장만 따라 걸어 목표에 닿기까지의 거리. 못 닿으면 무한대다 */
function walk(
  world: ReturnType<typeof worldOf>,
  from: { x: number; z: number },
  goal: { x: number; z: number },
  radius: number,
): number {
  const flow = createFlowField(world)
  flow.rebuild(goal.x, goal.z)
  const body = { ...from }
  for (let gone = 0; gone < 120; gone += 0.05) {
    if (Math.hypot(goal.x - body.x, goal.z - body.z) < 1) return gone
    if (!flow.directionAt(body.x, body.z, radius, out)) return Number.POSITIVE_INFINITY
    expect(Math.hypot(out.x, out.z)).toBeCloseTo(1, 9)
    moveBody(world, body, out.x * 0.05, out.z * 0.05, radius)
  }
  return Number.POSITIVE_INFINITY
}

describe('흐름장', () => {
  test('ㄷ자 벽에 갇힌 적이 돌아 나와 플레이어에게 닿는다', () => {
    // 플레이어 쪽(동쪽)이 막힌 주머니
    const world = worldOf([box(340, 930, 0.5, 6), box(336, 924, 4, 0.5), box(336, 936, 4, 0.5)])
    const gone = walk(world, { x: 338, z: 930 }, { x: 345, z: 930 }, 0.45)
    expect(gone).toBeGreaterThan(18)
    expect(gone).toBeLessThan(32)
  })

  test('창 밖이나 길이 없는 곳은 false다', () => {
    const flow = createFlowField(worldOf([]))
    expect(flow.directionAt(340, 930, 0.45, out)).toBe(false)
    flow.rebuild(340, 930)
    expect(flow.directionAt(363.9, 930, 0.45, out)).toBe(true)
    expect(flow.directionAt(364.1, 930, 0.45, out)).toBe(false)
    expect(flow.directionAt(315.9, 930, 0.45, out)).toBe(false)
    // 사방이 막힌 방
    const walls = [
      box(340, 924, 6, 1),
      box(340, 936, 6, 1),
      box(334, 930, 1, 6),
      box(346, 930, 1, 6),
    ]
    const shut = createFlowField(worldOf(walls))
    shut.rebuild(355, 930)
    expect(shut.directionAt(340, 930, 0.45, out)).toBe(false)
  })

  test('큰 적은 좁은 틈 대신 넓은 길로 돈다', () => {
    // 340의 벽에 2 m 틈 하나(z 930)와 넓은 틈 하나(z 942부터)
    const world = worldOf([box(340, 920, 0.5, 9), box(340, 936.5, 0.5, 5.5)])
    const from = { x: 335, z: 930 }
    const goal = { x: 345, z: 930 }
    expect(walk(world, from, goal, 0.45)).toBeLessThan(12)
    expect(walk(world, from, goal, 0.8)).toBeGreaterThan(20)
  })

  test('곁종의 두 설주 사이에 들어간 적도 빠져나온다', () => {
    const world = createArenaWorld()
    const from = { x: ARENA_BELL.x - 0.08, z: ARENA_BELL.z - 0.08 }
    for (const goal of [
      { x: 356.8, z: 908.4 },
      { x: 371.6, z: 924 },
      { x: 352, z: 928 },
    ]) {
      expect(walk(world, from, goal, 0.5)).toBeLessThan(30)
    }
  })

  test('전투 방의 어느 빈 칸에서도, 벽에 붙어 선 플레이어에게 닿는다', () => {
    const world = createArenaWorld()
    const flow = createFlowField(world)
    const { x, z, size } = world.walk
    // 벽에 붙은 네 구석과 기둥 옆
    for (const [gx, gz] of [
      [332.5, 908.5],
      [371.5, 908.5],
      [332.5, 947.5],
      [371.5, 947.5],
      [355, 916.5],
    ]) {
      const goal = { x: gx, z: gz }
      moveBody(world, goal, 0.001, 0, 0.4)
      flow.rebuild(goal.x, goal.z)
      let asked = 0
      for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
          const at = { x: x + i + 0.5, z: z + j + 0.5 }
          const outside = Math.abs(at.x - 352) > 19.4 || Math.abs(at.z - 928) > 19.4
          if (outside || world.walk.clearanceAt(at.x, at.z) === 0) continue
          if (Math.abs(at.x - goal.x) > 22 || Math.abs(at.z - goal.z) > 22) continue
          asked += 1
          expect(flow.directionAt(at.x, at.z, 0.5, out)).toBe(true)
          // 다음 걸음이 벽 속을 가리키지 않는다
          const step = { x: at.x + out.x * 0.5, z: at.z + out.z * 0.5 }
          if (Math.hypot(goal.x - at.x, goal.z - at.z) > 2) {
            for (const each of world.colliders) {
              expect(distanceToCollider(step, each)).toBeGreaterThan(0.1)
            }
          }
        }
      }
      expect(asked).toBeGreaterThan(300)
    }
  })
})
