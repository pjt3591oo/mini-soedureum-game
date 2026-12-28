import { expect, test } from 'vitest'
import { buildFloraMesh, FLORA_KINDS, TALL_FLORA } from './floraMesh.ts'

/** 자리가 키우는 가장 큰 배율(world/floraSpots.ts의 못골)까지 넣은 무릎 위 한 뼘(m) */
const KNEE = 0.8
const MOST_HIGH = 1.15 * 1.22 * 1.1

test.each(FLORA_KINDS)(
  '%s: 성기고, 밑동은 휘지 않고, 걸을 자리의 것은 무릎께를 넘지 않는다',
  (kind) => {
    const { position, normal, color } = buildFloraMesh(kind)
    const points = position.length / 3
    expect(points % 3).toBe(0)
    expect(points / 3).toBeLessThan(TALL_FLORA.has(kind) ? 1000 : 260)
    expect([normal.length, color.length]).toEqual([points * 4, points * 4])
    expect(buildFloraMesh(kind).position).toEqual(position)
    let top = 0
    for (let i = 0; i < points; i++) {
      const y = position[i * 3 + 1]
      expect(Number.isFinite(y)).toBe(true)
      top = Math.max(top, y)
      if (y <= 0) expect(normal[i * 4 + 3]).toBeLessThanOrEqual(4)
    }
    if (!TALL_FLORA.has(kind)) expect(top * MOST_HIGH).toBeLessThan(KNEE)
    else expect(top).toBeLessThan(6.5)
  },
)
