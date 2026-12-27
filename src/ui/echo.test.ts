import { expect, test } from 'vitest'
import { JOURNEY } from '../data/journey.ts'
import { FOREMAN_UNIQUES, UNIQUE_IDS } from '../data/uniques.ts'
import { ECHO_TIERS, type EchoData, MASTERY_IDS } from '../shared/echo.ts'
import type { BossId, PoiId } from '../shared/ids.ts'
import type { RunView } from '../sim/view.ts'
import { aimOf, goalOfStep, type PondProgress } from './goals.ts'
import { tabsOf } from './openTabs.ts'
import { echoClock } from './pondResult.ts'
import { sayIfAny } from './pondStrings.ko.ts'
import { masteryLine, tierFacts } from './tidy/echoFacts.ts'

/** 이야기를 끝낸 회차. 도편수의 터는 모두 끝낸 것으로 남아 있다 */
const after = (echo: Partial<EchoData>): PondProgress => ({
  ...{ coldGateOpen: true, rackTaken: true, wedge: 'none', wedgesDriven: 3, wedgeFrom: null },
  ...{ bells: ['poi.sluiceBell', 'poi.gateBell'] as PoiId[], chests: [] },
  done: JOURNEY.map(({ steps }) => steps[steps.length - 1].poi),
  echo: { tier: 1, most: ECHO_TIERS, beaten: [], tongueOpen: false, cleared: false, ...echo },
})
const HERE = { x: 530, z: 627 }

test('되울림에서는 남은 도편수, 종의 혀, 다음 단계의 차례로 할 일을 낸다', () => {
  const beaten: BossId[] = []
  for (let left = JOURNEY.length; left > 0; left--) {
    const aim = aimOf(after({ beaten: [...beaten] }), HERE)
    const at = JOURNEY.find(({ region }) => region === aim.region)
    expect(at && beaten.includes(at.boss)).toBe(false)
    expect(aim.goal).toBe(at && goalOfStep(at.steps[at.steps.length - 1]))
    expect(aim.regions.filter(({ state }) => state === 'open')).toHaveLength(left)
    if (at) beaten.push(at.boss)
  }
  expect(aimOf(after({ beaten, tongueOpen: true }), HERE).goal).toBe('greatBell')
  const cleared = { beaten, tongueOpen: true, cleared: true }
  expect(aimOf(after(cleared), HERE).goal).toBe('echoNext')
  expect(aimOf(after({ ...cleared, tier: ECHO_TIERS }), HERE).goal).toBe('echoLast')
})

test('고른 지역의 도편수를 꺾었으면 남은 곳을 겨눈다', () => {
  const [first, second] = JOURNEY
  expect(aimOf(after({}), HERE, second.region).region).toBe(second.region)
  const gone = after({ beaten: [first.boss] })
  expect(aimOf(gone, HERE, first.region).region).not.toBe(first.region)
})

test('엔딩을 보고 아직 울리지 않았으면 되울림을 알린다', () => {
  expect(aimOf(after({ tier: 0 }), HERE).goal).toBe('echoFirst')
  const { echo: _, ...story } = after({})
  expect(aimOf(story, HERE).goal).not.toBe('echoFirst')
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
  for (const { boss } of JOURNEY) expect(FOREMAN_UNIQUES[boss].length).toBeGreaterThan(0)
})
