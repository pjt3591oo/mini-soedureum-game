import { expect, test } from 'vitest'
import { STAGE_IDS } from '../shared/stages.ts'
import type { RunView } from '../sim/view.ts'
import { gainedLines, stageSummary, summaryLines, withParticle } from './pondResult.ts'
import { say } from './pondStrings.ko.ts'

const RUN = {
  ...{ playTicks: 60 * (14 * 60 + 5) + 59, kills: 52, level: 3, itemsTaken: 6, scrap: 118 },
  // 다른 스테이지의 종은 세지 않는다
  bells: ['poi.stokeBell', 'poi.ashBell', 'poi.sluiceBell'],
  chests: ['poi.kilnCamp'],
  skills: ['skill.ringIron'],
  rattles: ['rattle.downbeat'],
  stage: { now: 'stage.charWood', cleared: [], open: [], lock: 'foe', leaving: false },
} as unknown as RunView

test('마무리에는 깬 스테이지에서 한 일과 지금까지의 셈이 적힌다', () => {
  const summary = stageSummary(RUN, 'stage.charWood')
  expect(summary).toMatchObject({ next: 'stage.slagFlat', lock: 'foe', boss: 'boss.charMother' })
  expect(summary.bells[0]).toBe(2)
  expect(summary.camps[0]).toBe(1)
  const texts = summaryLines(summary).map(({ text }) => text)
  expect(texts).toContain('14분 05초')
  expect(texts).toContain(say('boss.charMother'))
  expect(gainedLines(summary)).toEqual(['스킬 1개', '방울 1개', '장비 6점', '쇳조각 118'])
  expect(stageSummary(RUN, 'stage.greatFoundry').next).toBeNull()
})

test('스테이지의 이름에 맞는 조사가 붙는다', () => {
  expect(STAGE_IDS.map((id) => withParticle(say(id), 'object'))).toEqual([
    ...['못골을', '숯막 숲을', '찌끼벌을'],
    ...['식은 능선을', '가라앉은 거리를', '대주조당을'],
  ])
  expect(withParticle('찌끼벌', 'toward')).toBe('찌끼벌로')
  expect(withParticle('숯막 숲', 'toward')).toBe('숯막 숲으로')
  expect(withParticle('가라앉은 거리', 'toward')).toBe('가라앉은 거리로')
})
