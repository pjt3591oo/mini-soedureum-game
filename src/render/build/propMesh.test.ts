import { describe, expect, test } from 'vitest'
import type { MeshData } from './meshBuilder.ts'
import { buildPropMesh, PROP_VARIANTS } from './propMesh.ts'

const build = (kind: Parameters<typeof buildPropMesh>[0], variant = 0) =>
  buildPropMesh(kind, variant, {
    stone: [0.1, 0.11, 0.12],
    soot: [0.004, 0.006, 0.012],
    bronze: [0.14, 0.09, 0.04],
    patina: [0.05, 0.2, 0.17],
    iron: [0.03, 0.03, 0.035],
    ash: [0.12, 0.12, 0.11],
  })

function bounds({ position }: MeshData) {
  const low = [9, 9, 9]
  const high = [-9, -9, -9]
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value)
    high[i % 3] = Math.max(high[i % 3], value)
  })
  return { low, high }
}

describe('소품 메시', () => {
  test.each(Array.from({ length: PROP_VARIANTS }, (_, i) => i))(
    '벽 %i은 폭 4 m이고 창 위에서 끊기며 5 m를 넘지 않는다',
    (variant) => {
      const { low, high } = bounds(build('lancetWall', variant))
      expect(low[0]).toBeGreaterThan(-2.4)
      expect(high[0]).toBeLessThan(2.4)
      expect(high[1]).toBeGreaterThan(4.3)
      expect(high[1]).toBeLessThan(5.05)
    },
  )

  test('벽의 앞면 앞에서 쏜 광선이 창 구멍은 지나가고 벽은 맞힌다', () => {
    const mesh = build('lancetWall')
    expect(hits(mesh, 1, 2.5)).toBe(0)
    expect(hits(mesh, -1, 3.6)).toBe(0)
    expect(hits(mesh, 0, 2.5)).toBeGreaterThan(0)
    expect(hits(mesh, 1.42, 3.8)).toBeGreaterThan(0)
  })

  // 05의 11.8절. 앞을 가리는 돌은 한 덩이씩 통째로 빠진다
  test('벽의 모든 면은 저마다 한 돌에 속하고 허리 위의 돌은 1.4 m를 넘지 않는다', () => {
    for (let variant = 0; variant < PROP_VARIANTS; variant++) {
      const { position, anchor } = build('lancetWall', variant)
      const stones = new Map<string, { low: number[]; high: number[] }>()
      for (let i = 0; i < position.length / 3; i++) {
        expect(anchor[i * 4 + 3]).toBe(1)
        const key = [...anchor.subarray(i * 4, i * 4 + 3)].map((v) => v.toFixed(3)).join()
        const stone = stones.get(key) ?? { low: [9, 9, 9], high: [-9, -9, -9] }
        stones.set(key, stone)
        for (let axis = 0; axis < 3; axis++) {
          stone.low[axis] = Math.min(stone.low[axis], position[i * 3 + axis])
          stone.high[axis] = Math.max(stone.high[axis], position[i * 3 + axis])
        }
      }
      expect(stones.size).toBeGreaterThan(40)
      for (const { low, high } of stones.values()) {
        if (low[1] < 0.5) continue
        for (const axis of [0, 1, 2]) expect(high[axis] - low[axis]).toBeLessThanOrEqual(1.4)
      }
    }
  })

  test('기둥은 4 m쯤이다', () => {
    const { high } = bounds(build('clusteredPillar'))
    expect(high[1]).toBeGreaterThan(3.8)
    expect(high[1]).toBeLessThan(4.1)
  })

  test('부하 장면의 채움 소품은 삼각형 150개 안팎이고 1 m 상자에 든다', () => {
    const mesh = build('filler')
    expect(Math.abs(mesh.position.length / 9 - 150)).toBeLessThan(10)
    const { low, high } = bounds(mesh)
    expect(Math.max(...high, -low[0], -low[2])).toBeLessThanOrEqual(1.001)
  })

  test('돌 무더기는 1.6 m 안에 들고 0.7 m를 넘지 않는다', () => {
    for (let variant = 0; variant < PROP_VARIANTS; variant++) {
      const { low, high } = bounds(build('debris', variant))
      expect(Math.max(high[0], high[2], -low[0], -low[2])).toBeLessThan(1.6)
      expect(high[1]).toBeLessThan(0.7)
    }
  })

  // 04의 9.2절. 발치의 잔해가 폭을 조금 넘는다
  test.each([
    ['lancetDoorway', 4.5, 5.1, 2.6],
    ['sideBellFrame', 3.2, 3.65, 1.5],
    ['fallenBell', 1, 1.75, 2.7],
    ['gableRubble', 0.6, 1.1, 2.1],
    ['hangingChain', 3.9, 4.15, 0.8],
    ['ashDrift', 0.25, 0.62, 1.5],
  ] as const)('%s의 높이와 폭', (kind, least, most, reach) => {
    for (let variant = 0; variant < PROP_VARIANTS; variant++) {
      const mesh = build(kind, variant)
      const { low, high } = bounds(mesh)
      expect(high[1]).toBeGreaterThan(least)
      expect(high[1]).toBeLessThan(most)
      expect(Math.max(high[0], -low[0])).toBeLessThan(reach)
      expect(mesh.position.length / 9).toBeLessThan(3000)
    }
  })

  test('문틀의 구멍은 비었고 한쪽 원호만 꼭짓점까지 남았다', () => {
    const mesh = build('lancetDoorway')
    expect(hits(mesh, 0, 2.5)).toBe(0)
    expect(hits(mesh, -0.45, 4.35)).toBeGreaterThan(0)
    expect(hits(mesh, 0.45, 4.35)).toBe(0)
  })

  test('법선의 길이가 1이고 감은 방향과 같다', () => {
    for (const kind of [
      'lancetWall',
      'clusteredPillar',
      'filler',
      'debris',
      'lancetDoorway',
      'sideBellFrame',
      'fallenBell',
      'gableRubble',
      'hangingChain',
      'ashDrift',
    ] as const) {
      const { position: p, normal } = build(kind)
      for (let t = 0; t < p.length; t += 9) {
        const u = [p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]]
        const v = [p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]]
        const cross = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ]
        const n = [...normal.subarray((t / 3) * 4, (t / 3) * 4 + 3)].map((each) => each / 127)
        expect(Math.hypot(...n)).toBeCloseTo(1, 1)
        expect(cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2]).toBeGreaterThanOrEqual(-1e-6)
      }
    }
  })
})

/** (x, y)를 지나 z축과 나란한 광선이 맞힌 삼각형 수 */
function hits({ position: p }: MeshData, x: number, y: number): number {
  let count = 0
  for (let t = 0; t < p.length; t += 9) {
    const side = (a: number, b: number) =>
      (p[t + b] - p[t + a]) * (y - p[t + a + 1]) - (p[t + b + 1] - p[t + a + 1]) * (x - p[t + a])
    const s = [side(0, 3), side(3, 6), side(6, 0)]
    if (s.every((each) => each > 0) || s.every((each) => each < 0)) count += 1
  }
  return count
}
