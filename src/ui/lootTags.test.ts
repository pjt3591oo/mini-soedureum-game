import { describe, expect, test } from 'vitest'
import { CAMERA_DISTANCE } from '../shared/camera.ts'
import type { SimView } from '../sim/view.ts'
import { isWarned, lootTagsOf } from './lootTags.tsx'
import { nextStepIn } from './spreeHud.tsx'

const camera = {
  focus: { x: 0, z: 0 },
  distance: CAMERA_DISTANCE,
  aspect: 16 / 9,
  height: 900,
  scale: 1,
}
const drop = (tier: string, x: number, z: number, more = {}) => ({
  ...{ alive: true, gen: 1, id: 'drop', tier, x, z, full: false, ...more },
})
const tagsOf = (drops: object[], more = {}) =>
  lootTagsOf(
    { player: { x: 0, z: 0 }, enemies: [], hazards: [], drops, ...more } as unknown as SimView,
    camera,
  )

describe('바닥 장비의 이름표', () => {
  test('한자리에 쌓인 것은 서로 겹치지 않는다', () => {
    const tags = tagsOf(Array.from({ length: 6 }, (_, i) => drop('brass', 3 + 0.1 * i, 2)))
    expect(tags).toHaveLength(6)
    for (const a of tags) {
      for (const b of tags) {
        if (a !== b) expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(Math.min(a.high, b.high))
      }
    }
  })
  test('흔한 것은 가까이에서만 뜨고, 넘치면 드문 것을 남긴다', () => {
    expect(tagsOf([drop('blackIron', 1, 0), drop('redCopper', 8, 0)])).toEqual([])
    const many = [...Array.from({ length: 20 }, () => drop('brass', 4, 4)), drop('named', 6, 0)]
    const tags = tagsOf(many)
    expect(tags).toHaveLength(12)
    expect(tags.some(({ tier }) => tier === 'named')).toBe(true)
  })
  test('적의 몸과 예고에 걸리면 감춘다', () => {
    const enemy = { alive: true, id: 'enemy.shambler', x: 4, z: 0 }
    const hazard = { alive: true, shape: { kind: 'circle', radius: 2 }, x: 4, z: 0, facing: 0 }
    expect(tagsOf([drop('brass', 4, 0)])[0].hidden).toBe(false)
    expect(tagsOf([drop('brass', 4, 0)], { enemies: [enemy] })[0].hidden).toBe(true)
    expect(tagsOf([drop('brass', 4, 0)], { hazards: [hazard] })[0].hidden).toBe(true)
  })
  test('HUD가 놓인 귀에서는 감춘다', () => {
    const tags = tagsOf([drop('named', -14, 0), drop('named', 3, -1), drop('named', 13, -13)])
    for (const { x, y, hidden } of tags) {
      const corner = (x < 350 || x > 1600 - 270) && (y < 105 || y > 900 - 165)
      if (corner) expect(hidden).toBe(true)
    }
    expect(tags.some(({ hidden }) => !hidden)).toBe(true)
  })
  test('거른 것은 띄우지 않고, 나은 것은 멀리서도 ▲와 함께 뜬다', () => {
    expect(tagsOf([drop('quenchSteel', 4, 0, { hidden: true })])).toEqual([])
    const [tag] = tagsOf([drop('blackIron', 8, 0, { better: true })])
    expect(tag).toMatchObject({ tier: 'blackIron', better: true })
  })
  test('벌은 담금강이 아니라 벌로 적는다', () => {
    const item = { slot: 'slot.boots', tier: 'quenchSteel', itemLevel: 9, affixes: [] }
    const [tag] = tagsOf([drop('quenchSteel', 4, 0, { item: { ...item, set: 'set.longChain' } })])
    expect(tag).toMatchObject({ tier: 'set', name: '긴 사슬 장화' })
  })
  test('띠의 예고는 앞쪽만 본다', () => {
    const lane = { shape: { kind: 'lane', length: 6, width: 2 }, x: 0, z: 0, facing: 0 } as const
    expect(isWarned(lane, { x: 3, z: 0.5 })).toBe(true)
    expect(isWarned(lane, { x: -3, z: 0 })).toBe(false)
    expect(isWarned(lane, { x: 3, z: 3 })).toBe(false)
  })
})

test('다음 단까지 남은 처치', () => {
  expect([0, 9, 10, 99, 100].map(nextStepIn)).toEqual([10, 1, 15, 1, null])
})
