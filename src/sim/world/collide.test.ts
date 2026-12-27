import { describe, expect, test } from 'vitest'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import { castWalls, distanceToCollider, moveBody, pushOut } from './collide.ts'
import { type Collider, createSimWorld } from './world.ts'

const base = { bottom: 0, top: 5, gate: null }
const box = (x: number, z: number, halfX: number, halfZ: number, facing = 0): Collider => ({
  ...base,
  kind: 'box',
  x,
  z,
  halfX,
  halfZ,
  facing,
})
const circle = (x: number, z: number, radius: number): Collider => ({
  ...base,
  kind: 'circle',
  x,
  z,
  halfX: radius,
  halfZ: radius,
  facing: 0,
})
const worldOf = (...colliders: Collider[]) =>
  createSimWorld({ def: WORLD_DEF, colliders, area: { x: 90, z: 90, size: 20 } })

describe('정적 충돌', () => {
  test('벽에 비스듬히 닿으면 벽을 따라 미끄러진다', () => {
    const world = worldOf(box(100, 100, 10, 0.3))
    const body = { x: 95, z: 98 }
    for (let i = 0; i < 60; i++) moveBody(world, body, 0.07, 0.07, 0.4)
    expect(body.x).toBeCloseTo(95 + 4.2, 9)
    expect(body.z).toBeCloseTo(100 - 0.3 - 0.4, 9)
  })

  test('기울어진 벽에서도 벽 방향의 성분만 남는다', () => {
    const facing = Math.PI / 6
    const world = worldOf(box(100, 100, 10, 0.3, facing))
    const body = { x: 100, z: 99 }
    for (let i = 0; i < 40; i++) moveBody(world, body, 0, 0.1, 0.4)
    expect(distanceToCollider(body, world.colliders[0])).toBeCloseTo(0.4, 9)
    // 벽의 +x쪽이 남쪽으로 기울어 있어 동쪽으로 흐른다
    expect(body.x).toBeGreaterThan(100.5)
  })

  test('가운데에 끼어도 밖으로 나온다', () => {
    for (const each of [circle(100, 100, 0.5), box(100, 100, 2, 0.6, 1)]) {
      const world = worldOf(each)
      const body = { x: 100, z: 100 }
      pushOut(world, body, 0.4)
      expect(distanceToCollider(body, each)).toBeCloseTo(0.4, 9)
    }
  })

  test('무작위로 놓인 돌 사이를 아무렇게나 다녀도 파고들지 않는다', () => {
    const rng = createRng(5)
    const at = () => 90 + nextFloat(rng) * 20
    // 서로 2 m 넘게 떨어뜨려 몸이 낄 틈을 만들지 않는다
    const stones: Collider[] = []
    while (stones.length < 14) {
      const next =
        stones.length % 2 === 0
          ? circle(at(), at(), 0.6)
          : box(at(), at(), 0.8, 0.4, nextFloat(rng) * 6)
      if (stones.every((each) => Math.hypot(each.x - next.x, each.z - next.z) > 3)) {
        stones.push(next)
      }
    }
    const world = worldOf(...stones)
    const body = { x: 100, z: 100 }
    pushOut(world, body, 0.4)
    for (let i = 0; i < 5_000; i++) {
      const angle = nextFloat(rng) * 7
      const x = body.x > 110 ? -0.3 : body.x < 90 ? 0.3 : 0.3 * Math.cos(angle)
      const z = body.z > 110 ? -0.3 : body.z < 90 ? 0.3 : 0.3 * Math.sin(angle)
      moveBody(world, body, x, z, 0.4)
      for (const each of stones) expect(distanceToCollider(body, each)).toBeGreaterThan(0.4 - 1e-6)
    }
  })

  test('막혔는지 알려 준다', () => {
    const world = worldOf(box(100, 100, 10, 0.3))
    expect(moveBody(world, { x: 100, z: 99.3 }, 0, 0.5, 0.4)).toBe(true)
    expect(moveBody(world, { x: 100, z: 99.3 }, 0.5, 0, 0.4)).toBe(false)
  })

  test('castWalls는 처음 닿는 비율을 주고 옆을 스치는 벽은 지나친다', () => {
    const world = worldOf(box(105, 100, 0.3, 5), circle(102, 103, 0.5))
    expect(castWalls(world, 100, 100, 10, 0, 0.2)).toBeCloseTo(0.45, 3)
    expect(castWalls(world, 100, 100, -10, 0, 0.2)).toBe(1)
  })
})

test('보행 격자는 막힌 칸이 0이고 막힘까지의 칸 수를 준다', () => {
  const { walk } = worldOf(box(100.5, 100.5, 0.5, 0.5))
  expect(walk.clearanceAt(100.5, 100.5)).toBe(0)
  expect(walk.clearanceAt(101.5, 100.5)).toBe(1)
  expect(walk.clearanceAt(103.5, 100.5)).toBe(3)
  expect(walk.clearanceAt(98.5, 102.5)).toBe(2)
  expect(walk.clearanceAt(90.5, 100.5)).toBe(1)
  expect(walk.clearanceAt(80, 100)).toBe(0)
})
