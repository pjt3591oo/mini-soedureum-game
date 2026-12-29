import { expect, test } from 'vitest'
import { STAGE_MAPS } from '../data/world/stages/index.ts'
import { POND_MODELS } from '../render/build/pondMesh.ts'
import { yardMarks, yardShards } from './deepYardDress.ts'

const flat = () => 0
/** 굴림바퀴가 끝에 서는 땅과 모루등이 되울림에 서는 땅 */
const LAYOUTS = [STAGE_MAPS['stage.slagFlat'].layout, STAGE_MAPS['stage.pond'].layout]

test('새 보스의 터마다 그 보스의 자국과 조각이 있다', () => {
  const marks = LAYOUTS.flatMap(yardMarks)
  expect(marks.map(({ mark }) => mark)).toEqual(['crush', 'rut'])
  const shards = LAYOUTS.flatMap((layout) => yardShards(layout, flat, []))
  marks.forEach(({ x, z, mark }) => {
    const near = shards.filter((each) => Math.hypot(each.x - x, each.z - z) < 26)
    expect(near.length).toBeGreaterThan(9)
    const kind = mark === 'crush' ? 'anvilShard' : 'wheelShard'
    expect(new Set(near.map((each) => each.kind))).toEqual(new Set([kind]))
    // 있는 상태만 쓰고 셋을 모두 쓴다
    expect(new Set(near.map(({ state }) => state))).toEqual(new Set(POND_MODELS[kind].states))
  })
})

test('조각은 막지 않고, 걷는 자리의 것은 발목 높이다', () => {
  for (const layout of LAYOUTS)
    for (const each of yardShards(layout, flat, [])) {
      // 상태가 바뀌는 시설(key)이 아니라서 막는 자리를 구하는 곳에 들어가지 않는다
      expect(POND_MODELS[each.kind as keyof typeof POND_MODELS].solid).toBe('none')
      expect(each.key).toBeUndefined()
      const isNear = yardMarks(layout).some(({ x, z }) => Math.hypot(each.x - x, each.z - z) < 15)
      if (isNear) expect(each.height).toBeLessThan(0.4)
    }
})

test('이미 선 것과 겹치면 놓지 않고, 터가 없는 배치에는 아무것도 없다', () => {
  const [layout] = LAYOUTS
  const all = yardShards(layout, flat, [])
  expect(yardShards(layout, flat, [all[0]])).toHaveLength(all.length - 1)
  const bare = { ...layout, pois: [], deepYards: undefined }
  expect(yardMarks(bare)).toEqual([])
  expect(yardShards(bare, flat, [])).toEqual([])
})
