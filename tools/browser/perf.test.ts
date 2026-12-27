import { describe, expect, it } from 'vitest'
import {
  combineRuns,
  type DrawProbe,
  findOverLimits,
  findThrottling,
  judgePerf,
  type PerfSummary,
  type RawPerf,
  type RenderTimes,
  renderTimesOf,
  spreadOf,
} from './perf.ts'
import { judgeRuns } from './run.ts'

const DRAW: DrawProbe = { frames: 30, maxDrawCalls: 120, maxTriangles: 200_000, multiDraw: false }

const TIMES: RenderTimes = { bellShadowMs: 0.05, instancesMs: 1 }

function rawOf(frames: number[], cpu: number[]): RawPerf {
  return {
    game: { frames, cpu, sim: [] },
    ownFrames: [...frames],
    elapsedMs: frames.reduce((sum, v) => sum + v, 0),
    wasHidden: false,
    newPrograms: 0,
    canvas: [1920, 1080],
  }
}

const flat = (count: number, value: number) => new Array<number>(count).fill(value)
const invalidOf = (raw: RawPerf, times = TIMES, verdict = true) =>
  judgePerf(raw, DRAW, times, verdict).invalid
const summaryOf = (raw: RawPerf, draw = DRAW, times = TIMES): PerfSummary => {
  const { summary } = judgePerf(raw, draw, times, true)
  if (!summary) throw new Error('요약이 없다')
  return summary
}
/** 한 번 잰 값을 기준과 견준다 */
const overOf = (summary: PerfSummary) => {
  const values = combineRuns([summary])
  return values ? findOverLimits(values) : []
}

describe('백분위', () => {
  it('최근접 순위로 고른다', () => {
    const spread = spreadOf(Array.from({ length: 100 }, (_, i) => 100 - i))
    expect(spread).toMatchObject({ count: 100, mean: 50.5, p50: 50, p95: 95, p99: 99, max: 100 })
  })
})

describe('성능 판정', () => {
  it('기준 안이면 걸리지 않는다', () => {
    const raw = rawOf(flat(3600, 16.7), flat(3600, 6))
    expect(invalidOf(raw)).toEqual([])
    expect(overOf(summaryOf(raw))).toEqual([])
  })
  it('느린 프레임이 5%를 넘으면 떨어진다', () => {
    const at = (slow: number) =>
      overOf(summaryOf(rawOf([...flat(slow, 33), ...flat(1000 - slow, 16.7)], flat(1000, 6))))
    expect(at(50)).toEqual([])
    expect(at(51)).toHaveLength(1)
  })
  it('CPU, 드로우콜, 삼각형, 새 프로그램을 따로 가른다', () => {
    const raw = rawOf(flat(100, 16.7), flat(100, 12))
    raw.newPrograms = 1
    const draw = { ...DRAW, maxDrawCalls: 401, maxTriangles: 500_001 }
    expect(overOf(summaryOf(raw, draw))).toHaveLength(4)
  })
  it('극좌표 맵과 인스턴스 갱신 시간을 가르고, 판정 측정에서 없으면 무효다', () => {
    const raw = rawOf(flat(100, 16.7), flat(100, 6))
    const over = (times: RenderTimes) => overOf(summaryOf(raw, DRAW, times))
    expect(over({ bellShadowMs: 0.1, instancesMs: 1.5 })).toEqual([])
    expect(over({ bellShadowMs: 0.11, instancesMs: 1.5 })).toEqual([
      '극좌표 맵 갱신 = 0.11 ms, 기준 0.1 ms 이하, 0.01 ms 넘침',
    ])
    expect(over({ bellShadowMs: 0.1, instancesMs: 1.6 })).toHaveLength(1)

    const missing = renderTimesOf({ render: { bellShadowMs: null } })
    expect(missing).toEqual({ bellShadowMs: null, instancesMs: null })
    expect(invalidOf(raw, missing)).toHaveLength(2)
    expect(invalidOf(raw, missing, false)).toEqual([])
    expect(renderTimesOf({ render: TIMES })).toEqual(TIMES)
    expect(renderTimesOf(undefined)).toEqual(missing)
  })
  it('예열까지 쌓인 perf()에서는 끝의 구간만 본다', () => {
    const raw = rawOf(flat(100, 16), flat(100, 6))
    raw.game.frames = [...flat(20, 500), ...raw.game.frames]
    raw.game.cpu = [...flat(20, 400), ...raw.game.cpu]
    expect(invalidOf(raw)).toEqual([])
    expect(summaryOf(raw).frames.count).toBe(100)
  })
  it('빈 값, 모자란 기록, 다른 버퍼 크기는 무효다', () => {
    const empty = rawOf([], [])
    expect(invalidOf(empty)).not.toEqual([])
    const short = rawOf(flat(100, 16), flat(100, 6))
    short.game = { frames: flat(50, 16), cpu: flat(50, 6), sim: [] }
    expect(invalidOf(short)).toHaveLength(1)
    const small = rawOf(flat(100, 16), flat(100, 6))
    small.canvas = [1280, 720]
    expect(invalidOf(small)).toHaveLength(1)
  })
})

describe('여러 번 잰 값', () => {
  const run = (slow: number, change: Partial<PerfSummary> = {}) => ({
    summary: {
      ...summaryOf(rawOf([...flat(slow, 33), ...flat(100 - slow, 16)], flat(100, 6))),
      ...change,
    },
    verdict: true,
    query: '?scenario=load',
  })
  const failuresOf = (runs: Parameters<typeof judgeRuns>[0]) => {
    const messages: string[] = []
    judgeRuns(runs, ({ kind, message }) => messages.push(`${kind} ${message}`))
    return messages
  }

  it('한 번만 튀면 중앙값으로 합격하고, 두 번 넘으면 한 번만 떨어진다', () => {
    expect(failuresOf([run(0), run(50), run(1)])).toEqual([])
    const failed = failuresOf([run(8), run(50), run(1)])
    expect(failed).toHaveLength(1)
    expect(failed[0]).toContain('limit 3회의 중앙값 20 ms를 넘는 rAF 간격 = 8%')
  })
  it('한 번 잰 값과 짝수 번 잰 값도 가른다', () => {
    expect(failuresOf([run(6)])).toHaveLength(1)
    expect(failuresOf([run(4), run(8)])).toHaveLength(1)
    expect(failuresOf([run(4), run(6)])).toEqual([])
  })
  it('새 셰이더 프로그램은 한 번만 생겨도 떨어진다', () => {
    expect(failuresOf([run(0), run(0, { newPrograms: 1 }), run(0)])).toHaveLength(1)
  })
  it('기록만 하는 측정은 떨어뜨리지 않는다', () => {
    expect(failuresOf([{ ...run(50), verdict: false }])).toEqual([])
  })
})

describe('rAF 제한 알아채기', () => {
  it('250 ms를 넘는 간격은 하나만 있어도 무효다', () => {
    const at = (gap: number) => invalidOf(rawOf([...flat(3500, 16.7), gap], flat(3501, 5)))
    expect(at(250)).toEqual([])
    expect(at(251)).toHaveLength(1)
    // 게임 쪽 기록에는 없고 하니스만 본 간격
    const raw = rawOf(flat(3500, 16.7), flat(3500, 5))
    raw.ownFrames[10] = 400
    expect(invalidOf(raw)).toHaveLength(1)
  })
  it('CPU가 쉬는데 간격이 벌어지면 제한으로 본다', () => {
    expect(findThrottling([...flat(100, 16), ...flat(5, 400)], flat(105, 5))).not.toBeNull()
  })
  it('CPU가 바빠서 벌어진 간격은 느린 장면이다', () => {
    expect(findThrottling(flat(20, 300), flat(20, 290))).toBeNull()
  })
  it('한 번 튄 간격은 봐준다', () => {
    expect(findThrottling([...flat(3600, 16), 200], flat(3601, 5))).toBeNull()
  })
})
