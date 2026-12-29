import { expect, test } from 'vitest'
import { BOSSES } from '../../src/data/bosses.ts'
import { READY_ENEMY_IDS } from '../../src/data/enemies.ts'
import { SKILLS } from '../../src/data/skills.ts'
import { SOUND_CUES } from '../../src/data/soundCues.ts'
import { READY_RATTLES } from '../../src/sim/player/build.ts'
import { CONTENT_COUNTS, checkCounts, type Milestone, rangeOf } from './dataCounts.ts'

/** 마지막으로 끝낸 마일스톤. 마일스톤의 마지막 작업에서 올린다. M1은 코드가 끝났고 사람 판정은 남았다 */
const MILESTONE: Milestone = 'M1'

/** 아직 표가 없는 콘텐츠는 0이다. 표를 만들면 여기에 잇는다 */
const actual = {
  ...{ poi: 0, engraving: 0, affix: 0, elite: 0, bank: 0, district: 0 },
  boss: Object.keys(BOSSES).length,
  enemy: READY_ENEMY_IDS.length,
  skill: Object.keys(SKILLS).length,
  rattle: READY_RATTLES.length,
  soundCue: Object.keys(SOUND_CUES).length,
}

test('콘텐츠의 수가 끝낸 마일스톤의 누적과 완성 수량 사이에 있다', () => {
  expect(checkCounts(actual, MILESTONE)).toEqual([])
})

test('모자라거나 넘는 것을 하나씩 잡는다', () => {
  expect(checkCounts({ ...actual, skill: 1 }, 'M1')).toHaveLength(1)
  expect(checkCounts({ ...actual, enemy: 38 }, 'M1')).toHaveLength(1)
  expect(checkCounts(actual, 'M2')).toHaveLength(3)
})

test('누적은 줄지 않고 M5에서 두 경계가 같다', () => {
  for (const kind of Object.keys(CONTENT_COUNTS) as (keyof typeof CONTENT_COUNTS)[]) {
    const row = [...CONTENT_COUNTS[kind]]
    expect(row).toEqual(row.toSorted((a, b) => a - b))
    const [min, max] = rangeOf(kind, 'M5')
    expect(min).toBe(max)
  }
})
