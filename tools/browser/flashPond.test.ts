import { describe, expect, it } from 'vitest'
import type { SimEvent } from '../../src/shared/types.ts'
import { judgePhase, listJobs, type PhaseResult, type TickCount } from './flash.ts'
import { heavySpans, mergeParts, wholeSpans } from './flashPond.ts'
import { sceneOf } from './flashPondRecord.ts'
import { isPartial, parseOptions, totalLimitMs } from './run.ts'

const event = (type: SimEvent['type'], tick: number) => ({ type, tick }) as SimEvent
/** 열기가 늘 500인 기록. `cold`의 앞에서는 100이다 */
const record = (events: ReturnType<typeof event>[], end: number, cold = 0) => ({
  ...{ events, start: 0, end },
  trail: Array.from({ length: end }, (_, i) => ({ x: 0, z: 0, heat: i < cold ? 100 : 500 })),
})
const quiet: TickCount = {
  ...{ up: 0, down: 0, upFlash: 0, downFlash: 0, smallUpFlash: 0, smallDownFlash: 0 },
  ...{ redUp: 0, redDown: 0, redUpFlash: 0, redDownFlash: 0 },
  ...{ fineUp: 0, fineDown: 0, fineUpFlash: 0, fineDownFlash: 0, mean: 0, repeated: 0 },
}
/** `start`부터 100틱. `at`의 틱마다 한 번 밝아진다 */
const part = (start: number, at: number[]): PhaseResult => {
  const counts = Array.from({ length: 100 }, (_, i) => ({
    ...quiet,
    upFlash: at.includes(start + i) ? 1 : 0,
  }))
  return judgePhase('pond', 1, 'screen', counts, start).result
}

describe('못골에서 잴 구간', () => {
  it('통째로 재면 빈틈이 없고 이웃과 한 창만큼 겹친다', () => {
    const spans = wholeSpans(13_646)
    expect(spans[0].from).toBe(0)
    expect(spans.at(-1)?.to).toBe(13_646)
    for (let i = 1; i < spans.length; i++) expect(spans[i - 1].to - spans[i].from).toBe(60)
  })

  it('장면의 처음부터 재고 그 앞은 재지 않는다', () => {
    expect(wholeSpans(9000, 8000)).toEqual([{ from: 8000, to: 9000 }])
    const spans = heavySpans({ ...record([event('quenched', 8010)], 9000), start: 8000 })
    expect(spans[0].from).toBeGreaterThanOrEqual(8000)
  })

  it('스킬이 터진 자리를 한가한 타격보다 먼저 고른다', () => {
    const events = [event('hitLanded', 2000), event('skillStruck', 6000)]
    const [span] = heavySpans(record(events, 10_000), 1)
    expect(span.from).toBeGreaterThan(5800)
  })

  it('담금과 끓음이 겹친 자리를 한가한 타격보다 먼저 고른다', () => {
    const events = [
      event('hitLanded', 1000),
      event('hitLanded', 5000),
      event('boilOpened', 5000),
      event('quenched', 5040),
      event('hitLanded', 9000),
    ]
    const [span, ...rest] = heavySpans(record(events, 10_000), 1)
    expect(rest).toEqual([])
    expect(span.from).toBeLessThan(5000)
    expect(span.to).toBeGreaterThan(5100)
  })

  it('같은 사건이면 열기가 높은 자리를 고른다', () => {
    const events = [event('hitLanded', 2000), event('hitLanded', 6000)]
    const [span] = heavySpans(record(events, 10_000, 4000), 1)
    expect(span.from).toBeGreaterThan(5800)
    expect(span.to).toBeGreaterThan(6000)
  })

  it('가까운 자리는 하나로 잇고 끝을 넘지 않는다', () => {
    const spans = heavySpans(record([event('quenched', 5000), event('quenched', 5300)], 5350))
    expect(spans).toEqual([{ from: 4881, to: 5350 }])
  })
})

describe('숲과 숯어미의 자리', () => {
  const bell = {
    type: 'bellRung',
    tick: 100,
    bell: 'poi.stokeBell',
    district: null,
    x: 0,
    z: 0,
  } as SimEvent
  const events = [bell, event('bossFightStarted', 900), event('bossSlain', 2000)]

  it('숲은 첫 종에서 숯어미를 만날 때까지, 숯어미는 쓰러뜨린 뒤 5초까지다', () => {
    expect(sceneOf('pond', events, 5000)).toEqual({ start: 0, end: 5000 })
    expect(sceneOf('forest', events, 5000)).toEqual({ start: 100, end: 900 })
    expect(sceneOf('charMother', events, 5000)).toEqual({ start: 900, end: 2300 })
  })

  it('거기까지 가지 못하면 잴 것이 없다', () => {
    const { start, end } = sceneOf('charMother', [], 5000)
    expect(start).toBe(end)
  })
})

describe('조각의 판정', () => {
  it('횟수가 가장 많은 조각의 것이고, 틱은 기록의 틱이다', () => {
    const merged = mergeParts([part(0, [10]), part(600, [605, 620, 650]), part(1200, [1250])])
    expect(merged.up).toEqual({ flashes: 3, from: 605 })
    expect(merged.ticks).toBe(300)
  })

  it('못골은 따로 재므로 장면의 목록에 들지 않고, 통째로 재는 것은 고를 때만이다', () => {
    const { phases, seeds, whole } = parseOptions(['flash'])
    expect(phases).toContain('pond')
    expect(listJobs(phases, seeds).some(({ id }) => (id as string) === 'pond')).toBe(false)
    expect(whole).toBe(false)
    expect(parseOptions(['flash', '--whole']).whole).toBe(true)
  })

  it('고른 구간만 잰 것은 합격이 아니라고 알리고, 통째로 재면 시간을 시드만큼 준다', () => {
    expect(isPartial(parseOptions(['flash']))).toBe(true)
    expect(isPartial(parseOptions(['flash', '--whole']))).toBe(false)
    expect(isPartial(parseOptions(['flash', '--phases=chain']))).toBe(false)
    const limit = (seeds: string) => totalLimitMs(parseOptions(['flash', '--phases=forest', seeds]))
    expect(limit('--seeds=1,2')).toBeGreaterThan(limit('--seeds=1'))
  })
})
