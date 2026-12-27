import { describe, expect, test } from 'vitest'
import type { ColliderView } from '../../sim/world/world.ts'
import { crossCollider } from '../build/colliders.ts'
import { actorShadow } from './actorShadows.ts'
import {
  ACTOR_HEIGHT,
  createBellShadow,
  createNearOccluders,
  directLitPct,
  groundShadow,
  shadowInRow,
} from './bellShadow.ts'

const collider = (over: Partial<ColliderView>): ColliderView => ({
  kind: 'circle',
  x: 3,
  z: 0,
  halfX: 0.5,
  halfZ: 0.5,
  facing: 0,
  bottom: 0,
  top: 4,
  gate: null,
  ...over,
})
const ring = (count: number, distance: number, radius: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI
    return { x: distance * Math.cos(angle), z: distance * Math.sin(angle), radius }
  })

function build(
  { actors = [], statics = [] }: { actors?: ReturnType<typeof ring>; statics?: ColliderView[] },
  reach = 11,
  y = 0,
) {
  const map = createBellShadow()
  map.begin(0, y, 0, reach)
  for (const { x, z, radius } of actors) map.addActor(x, z, radius)
  for (const each of statics) map.addStatic(each)
  map.finish()
  return map.data
}
const cellAt = (data: Float32Array, row: number, bin = 0) => [
  ...data.subarray((row * 1024 + bin) * 4, (row * 1024 + bin) * 4 + 4),
]

/** 되풀이되는 난수. 0~1 */
const noise = (n: number) => {
  const value = Math.sin(n * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
/** 이리저리 돌아간 상자와 기둥 */
const clutter = (count: number, spread: number) =>
  Array.from({ length: count }, (_, i) =>
    collider({
      kind: i % 3 === 0 ? 'circle' : 'box',
      x: (noise(i) - 0.5) * spread,
      z: (noise(i + 0.3) - 0.5) * spread,
      halfX: 0.2 + noise(i + 0.5) * 1.5,
      halfZ: i % 3 === 0 ? 0.2 + noise(i + 0.5) * 1.5 : 0.2 + noise(i + 0.7) * 0.6,
      facing: i % 5 === 0 ? Math.PI / 2 : noise(i + 0.9) * 7,
      top: 1 + noise(i + 0.1) * 4,
    }),
  )

describe('빠른 길', () => {
  test('돌아간 상자의 먼 쪽 거리가 충돌체의 식과 같다', () => {
    let crossed = 0
    for (const each of clutter(60, 16)) {
      if (each.kind !== 'box') continue
      const data = build({ statics: [each] })
      for (let bin = 0; bin < 1024; bin++) {
        const angle = ((bin + 0.5) / 1024) * 2 * Math.PI
        const span = { near: 0, far: 0 }
        const hit = crossCollider(each, 0, 0, Math.cos(angle), Math.sin(angle), span)
        const [far] = cellAt(data, 0, bin)
        if (far >= 1000) continue
        crossed += 1
        expect(hit).toBe(true)
        expect(far).toBeCloseTo(span.far, 4)
      }
    }
    expect(crossed).toBeGreaterThan(500)
  })

  test('가까운 것만 골라 넣어도 전부 넣은 맵과 같다', () => {
    const all = clutter(300, 80)
    const near = createNearOccluders(all)
    const quick = createBellShadow()
    let fewest = all.length
    for (let step = 0; step < 40; step++) {
      const [x, z] = [step * 0.6 - 12, Math.sin(step) * 3]
      const reach = 7 + (step % 5)
      const full = createBellShadow()
      full.begin(x, 0, z, reach)
      for (const each of all) full.addStatic(each)
      full.finish()
      quick.begin(x, 0, z, reach)
      const picked = near(x, z, reach)
      fewest = Math.min(fewest, picked.length)
      for (const { collider: each, cos, sin } of picked) quick.addStatic(each, cos, sin)
      quick.finish()
      expect(quick.data).toEqual(full.data)
    }
    expect(fewest).toBeLessThan(150)
  })
})

test('제자리에서는 정적 차폐체의 행을 그대로 두고 적의 행만 다시 쓴다', () => {
  const walls = clutter(40, 16)
  const enemies = ring(6, 5, 0.45)
  const both = createBellShadow()
  both.begin(0, 0, 0, 9.8)
  for (const each of walls) both.addStatic(each)
  for (const { x, z, radius } of ring(9, 3, 0.5)) both.addActor(x, z, radius)
  both.finish()
  // R이 조금 달라져도 정적 차폐체를 거르는 거리는 같다
  both.begin(0, 0, 0, 9.6, true)
  for (const { x, z, radius } of enemies) both.addActor(x, z, radius)
  both.finish()
  expect(both.data).toEqual(build({ actors: enemies, statics: walls }, 9.6))
})

describe('극좌표 맵', () => {
  test.each([
    [0.45, 6, 85],
    [0.45, 8.5, 93],
    [0.45, 11, 96],
    [0.5, 6, 83],
    [0.5, 8.5, 91],
    [0.5, 11, 95],
  ])('반경 %f m의 적 8체에 둘러싸인 R %f m 원반은 %i%%가 밝다', (radius, reach, want) => {
    const actors = ring(8, 1.5, radius)
    const got = directLitPct(build({ actors }, reach), reach, actors)
    // 05의 7.6절 표. 표는 반올림한 값이다
    expect(Math.abs(got - want)).toBeLessThan(1)
  })

  test('원은 빠져나가는 거리와 실제 높이를 담는다', () => {
    const [far, height, second] = cellAt(build({ statics: [collider({})] }), 0)
    expect(far).toBeCloseTo(3.5, 2)
    expect(height).toBe(4)
    expect(second).toBe(10_000)
  })

  test('박스는 회전을 따르고 뒤쪽 면의 거리를 담는다', () => {
    const wall = collider({ kind: 'box', halfX: 4, halfZ: 0.3, facing: Math.PI / 2 })
    const data = build({ statics: [wall] })
    expect(cellAt(data, 0)[0]).toBeCloseTo(3.3, 2)
    // 벽 끝(z = ±4)의 방향 안쪽은 가리고 바깥쪽은 비어 있다
    expect(groundShadow(data, 5, 5)).toBe(1)
    expect(groundShadow(data, 5, 7.5)).toBe(0)
    expect(groundShadow(data, -5, 0)).toBe(0)
  })

  test('떨어진 두 그림자는 따로, 이어진 그림자는 하나로 담는다', () => {
    const at = (x: number) => ({ x, z: 0, radius: 0.45 })
    const apart = cellAt(build({ actors: [at(1.5), at(6)] }), 1)
    expect(apart[0]).toBeCloseTo(1.95, 2)
    expect(apart[2]).toBeCloseTo(6.45, 2)

    // 첫 그림자는 1.95 × 1.5556 = 3.03 m까지라 2.45 m에서 이어진다. 끝은 2.95 × 1.5556이다
    const joined = cellAt(build({ actors: [at(1.5), at(2.5)] }), 1)
    expect(joined[2]).toBe(10_000)
    expect((joined[0] * 2.8) / (2.8 - joined[1])).toBeCloseTo((2.95 * 2.8) / 1.8, 2)
  })

  test('플레이어가 윤곽 안에 든 차폐체는 건너뛴다', () => {
    const data = build({
      actors: [{ x: 0.2, z: 0, radius: 0.45 }],
      statics: [collider({ kind: 'box', x: 0.1, halfX: 1, halfZ: 1 })],
    })
    expect(directLitPct(data, 6, [])).toBe(100)
  })

  test('적의 그림자는 거리의 1.56배에서 끝나고, 높이 1 m 위에는 닿지 않는다', () => {
    const data = build({ actors: [{ x: 3, z: 0, radius: 0.45 }] })
    expect(groundShadow(data, 5.1, 0)).toBe(1)
    expect(groundShadow(data, (3.45 * 2.8) / 1.8, 0)).toBeCloseTo(0.5, 1)
    expect(groundShadow(data, 5.65, 0)).toBe(0)
    expect(shadowInRow(data, 1, 3.6, 0, 1)).toBe(0)
  })

  test('지면의 그림자는 적의 가운데에서 시작하고 인물이 읽는 것은 먼 쪽에서 시작한다', () => {
    const data = build({ actors: [{ x: 3, z: 0, radius: 0.45 }] })
    expect(groundShadow(data, 2.8, 0)).toBe(0)
    expect(groundShadow(data, 3, 0)).toBeCloseTo(0.5, 1)
    expect(groundShadow(data, 3.2, 0)).toBe(1)
    expect(shadowInRow(data, 1, 3.2, 0, 0)).toBe(0)
    expect(shadowInRow(data, 1, 3.6, 0, 0)).toBe(1)
  })

  test.each(['enemy.shambler', 'enemy.lidbearer'])(
    '%s의 그림자는 도는 방향마다 폭이 다르고 원의 끝을 넘지 않는다',
    (id) => {
      const outline = actorShadow(id)
      expect(Math.max(...outline.blobs.map((each) => each.height))).toBeLessThanOrEqual(
        ACTOR_HEIGHT,
      )
      const shadowOf = (facing: number) => {
        const map = createBellShadow()
        map.begin(0, 0, 0, 11)
        // +x 축의 이음매에 걸친 몸도 이어져야 한다
        map.addActor(3, 0, 0.5, facing, outline)
        map.finish()
        return map.data
      }
      const widthOf = (data: Float32Array) =>
        Array.from({ length: 200 }, (_, i) => groundShadow(data, 3.7, (i - 100) * 0.02)).filter(
          (cover) => cover > 0.5,
        ).length
      const [front, side] = [shadowOf(Math.PI), shadowOf(Math.PI / 2)]
      expect(widthOf(front)).toBeGreaterThan(1.15 * widthOf(side))
      for (const data of [front, side]) {
        expect(groundShadow(data, 4, 0)).toBeGreaterThan(0.9)
        // 앞쪽 끝까지 뻗은 덩이도 (3 + 0.6) × 1.56 m에서 끝난다
        expect(groundShadow(data, 5.8, 0)).toBe(0)
      }
    },
  )

  test('윤곽의 표는 덩이를 하나씩 지나는 빛살과 같은 끝을 낸다', () => {
    let checked = 0
    let wrong = 0
    let missed = 0
    for (const id of ['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger']) {
      const outline = actorShadow(id)
      for (let i = 0; i < 24; i++) {
        const [x, z] = [1.2 + 0.3 * i, 1.5 * noise(i)]
        const facing = 7 * noise(i + 0.4)
        const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
        const map = createBellShadow()
        map.begin(0, 0, 0, 11)
        map.addActor(x, z, 0.45, facing, outline)
        map.finish()
        for (let bin = 0; bin < 1024; bin++) {
          const angle = ((bin + 0.5) / 1024) * 2 * Math.PI
          const [c, s] = [Math.cos(angle), Math.sin(angle)]
          let far = 0
          for (const blob of outline.blobs) {
            const [bx, bz] = [x + blob.x * cos - blob.z * sin, z + blob.x * sin + blob.z * cos]
            const across = bx * s - bz * c
            if (bx * c + bz * s > 0 && Math.abs(across) < blob.radius) {
              far = Math.max(far, bx * c + bz * s + Math.sqrt(blob.radius ** 2 - across ** 2))
            }
          }
          const got = cellAt(map.data, 1, bin)[0]
          if (far === 0 && got === 10_000) continue
          checked += 1
          if (far === 0 || got === 10_000) missed += 1
          else if (Math.abs(got - far) > 0.05) wrong += 1
        }
      }
    }
    expect(checked).toBeGreaterThan(2000)
    // 윤곽의 끝을 스치는 칸만 어긋난다
    expect(missed / checked).toBeLessThan(0.02)
    expect(wrong / checked).toBeLessThan(0.05)
  })

  test('적의 그림자는 발의 높이를 따른다', () => {
    const outline = actorShadow('enemy.shambler')
    const endOf = (ground: number, foot: number, shape?: typeof outline) => {
      const map = createBellShadow()
      map.begin(0, ground, 0, 11)
      map.addActor(3, 0, 0.45, Math.PI, shape, foot)
      map.finish()
      const [far, height] = cellAt(map.data, 1)
      return (far * 2.8) / (2.8 - height)
    }
    for (const shape of [undefined, outline]) {
      // 땅이 통째로 2 m 높아도 같고, 적만 1 m 높은 데 서면 더 멀리 드리운다
      expect(endOf(2, 2, shape)).toBeCloseTo(endOf(0, 0, shape), 5)
      expect(endOf(0, 1, shape)).toBeGreaterThan(1.4 * endOf(0, 0, shape))
    }
  })

  test('단차 위에 서면 아래의 낮은 물체는 바로 밑만 가린다', () => {
    // 플레이어가 2 m 위에 있다. 높이 1 m의 물체는 기준 높이 −1이다
    const data = build({ statics: [collider({ top: 1 })] }, 11, 2)
    expect(shadowInRow(data, 0, 4, 0, -2)).toBe(1)
    expect(shadowInRow(data, 0, 5, 0, -2)).toBe(0)
  })
})
