import { expect, test } from 'vitest'
import { STORY_BOSSES } from '../data/journey.ts'
import { FOREMAN_UNIQUES, UNIQUE_IDS } from '../data/uniques.ts'
import { enterStage } from '../data/world/stages/index.ts'
import { ECHO_TIERS, type EchoData, MASTERY_IDS } from '../shared/echo.ts'
import { STAGE_IDS, type StageId } from '../shared/stages.ts'
import type { RunView } from '../sim/view.ts'
import { goalOf, type PondProgress } from './goals.ts'
import { tabsOf } from './openTabs.ts'
import { echoClock } from './pondResult.ts'
import { sayIfAny } from './pondStrings.ko.ts'
import { masteryLine, tierFacts } from './tidy/echoFacts.ts'

/** 이야기를 끝낸 회차. 도편수의 터는 모두 끝낸 것으로 남아 있다 */
const after = (echo: Partial<EchoData>): PondProgress => ({
  ...{ coldGateOpen: true, rackTaken: true, wedge: 'none', wedgeFrom: null },
  ...{ bells: [], chests: [], done: STORY_BOSSES.map(({ yard }) => yard) },
  stage: { cleared: STAGE_IDS },
  echo: { tier: 1, most: ECHO_TIERS, beaten: [], tongueOpen: false, cleared: false, ...echo },
})
const goalAt = (id: StageId, echo: Partial<EchoData>) => {
  enterStage(id)
  return goalOf(after(echo))?.goal
}

test('되울림에서는 이 땅의 도편수, 남은 땅, 종의 혀, 다음 단계의 차례로 할 일을 낸다', () => {
  for (const { stage, boss, yard } of STORY_BOSSES) {
    expect(goalAt(stage, {})).toBe(yard.slice('poi.'.length))
    expect(goalAt(stage, { beaten: [boss] })).toBe('echoAway')
  }
  expect(goalAt('stage.pond', {})).toBe('echoAway')
  expect(goalAt('stage.greatFoundry', {})).toBe('echoAway')
  const beaten = STORY_BOSSES.map(({ boss }) => boss)
  expect(goalAt('stage.coldRidge', { beaten, tongueOpen: true })).toBe('echoTongue')
  expect(goalAt('stage.greatFoundry', { beaten, tongueOpen: true })).toBe('greatBell')
  const cleared = { beaten, tongueOpen: true, cleared: true }
  expect(goalAt('stage.greatFoundry', cleared)).toBe('echoNext')
  expect(goalAt('stage.greatFoundry', { ...cleared, tier: ECHO_TIERS })).toBe('echoLast')
})

test('엔딩을 보고 아직 울리지 않았으면 마지막 땅에서 되울림을 알린다', () => {
  expect(goalAt('stage.greatFoundry', { tier: 0 })).toBe('echoFirst')
  const { echo: _, ...story } = after({})
  expect(goalOf(story)).toBeNull()
})

test('되울림 탭은 엔딩을 본 뒤에만 있다', () => {
  const run = (echo: unknown) => tabsOf({ echo } as Pick<RunView, 'echo'>)
  expect(run(null)).not.toContain('echo')
  expect(run({ tier: 0 }).at(-1)).toBe('echo')
})

test('단계와 갈래마다 보일 글이 있다', () => {
  for (let tier = 1; tier <= ECHO_TIERS; tier++) {
    for (const { key, text } of tierFacts(tier)) {
      expect(sayIfAny(key)).toBeTruthy()
      expect(text).not.toMatch(/NaN|undefined/)
    }
  }
  expect(tierFacts(3).find(({ key }) => key === 'echo.eliteTwo')?.text).toBe('하나')
  expect(tierFacts(4).find(({ key }) => key === 'echo.eliteTwo')?.text).toBe('둘')
  for (const id of MASTERY_IDS) {
    // 아직 나누지 않았으면 한 점의 효과를 보인다
    expect(masteryLine(id, 0)).toBe(masteryLine(id, 1))
    expect(masteryLine(id, 7)).not.toMatch(/\{|NaN|\.\d\d/)
  }
  expect(echoClock(60 * 125)).toBe('2분 05초')
})

test('이름쇠마다 이름과 효과와 글귀가 있고, 도편수마다 줄 것이 있다', () => {
  for (const id of UNIQUE_IDS) {
    for (const key of [id, `${id}.effect`, `quote.${id}`]) expect(sayIfAny(key), key).toBeTruthy()
  }
  for (const { boss } of STORY_BOSSES) expect(FOREMAN_UNIQUES[boss].length).toBeGreaterThan(0)
})
