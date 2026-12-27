import { describe, expect, it } from 'vitest'
import {
  findDrift,
  judge,
  judgeReport,
  type LookReport,
  limitOf,
  STAT_IDS,
  VARIANT_IDS,
  type VariantId,
  variantQuery,
} from './look.ts'

/** 합격선의 한가운데 값으로 채운 보고서 */
function passing(id: VariantId): LookReport {
  const stats = Object.fromEntries(
    STAT_IDS.map((stat) => {
      const limit = limitOf(stat, id)
      if (!limit) return [stat, null]
      if (limit.kind === 'isTrue') return [stat, true]
      if (limit.kind === 'range') return [stat, (limit.min + limit.max) / 2]
      return [stat, 'min' in limit ? limit.min + 1 : limit.max / 2]
    }),
  ) as LookReport['stats']
  const preset = id === 'V10' ? 'low' : 'medium'
  return {
    variant: id,
    size: [1920, 1080],
    scale: preset === 'low' ? 0.67 : 0.85,
    preset,
    stats,
    failed: [],
    enemies: [],
    enemiesOnScreen: 0,
    gpuPrograms: 1,
    drawCalls: 1,
    triangles: 1,
  }
}

describe('변형의 주소', () => {
  it('기준 주소가 04의 16.2절과 같다', () => {
    expect(variantQuery('V1')).toBe(
      '?scenario=look&heat=0&soot=3&restored=0&foes=7&cam=28&quality=medium&paused=1&ui=0',
    )
  })
  it('변형마다 주소가 다르다', () => {
    expect(new Set(VARIANT_IDS.map(variantQuery)).size).toBe(15)
    expect(variantQuery('V5')).toContain('heat=100')
    expect(variantQuery('V5')).toContain('moment=quench')
  })
})

describe('합격 판정', () => {
  it('경계를 문서의 말대로 가른다', () => {
    expect(judge(80, { kind: 'range', min: 80, max: 88 })).toBeNull()
    expect(judge(88, { kind: 'range', min: 80, max: 88 })).toBeNull()
    expect(judge(10, { kind: 'below', max: 10 })).toContain('경계와 같음')
    expect(judge(125, { kind: 'atMost', max: 125 })).toBeNull()
    expect(judge(70, { kind: 'atLeast', min: 70 })).toBeNull()
  })
  it('벗어난 양을 적는다', () => {
    expect(judge(95.2, { kind: 'range', min: 68, max: 92 })).toBe('95.2, 기준 68~92, 3.2 넘침')
    expect(judge(60, { kind: 'range', min: 68, max: 92 })).toBe('60, 기준 68~92, 8 모자람')
  })
  it('값이 없거나 숫자가 아니면 떨어진다', () => {
    for (const value of [null, undefined, Number.NaN, '3', true]) {
      expect(judge(value, { kind: 'below', max: 10 })).not.toBeNull()
    }
    expect(judge(null, { kind: 'isTrue' })).not.toBeNull()
  })
  it('합격한 보고서는 어느 변형에서도 걸리지 않는다', () => {
    for (const id of VARIANT_IDS) expect(judgeReport(id, passing(id))).toEqual([])
  })
  it('V5만 clippedPct 3 미만을 허락한다', () => {
    const at = (id: VariantId) => {
      const report = passing(id)
      report.stats.clippedPct = 1
      report.failed = id === 'V5' ? [] : [{ id: 'clippedPct', value: 1, want: '' }]
      return judgeReport(id, report)
    }
    expect(at('V5')).toEqual([])
    expect(at('V4')).toMatchObject([{ kind: 'limit' }])
  })
  it('엉뚱한 장면이나 빠진 통계, 갈라진 판정은 무효다', () => {
    expect(judgeReport('V2', passing('V1')).some((p) => p.text.startsWith('variant'))).toBe(true)
    const missing = passing('V1')
    missing.stats.bellRatio = null
    expect(judgeReport('V1', missing)).toMatchObject([
      { kind: 'invalid', text: expect.stringMatching(/^bellRatio = 값이 없다/) },
    ])
    const split = passing('V1')
    split.failed = [{ id: 'warmPct', value: 1, want: '' }]
    expect(judgeReport('V1', split)).toMatchObject([{ kind: 'invalid' }])
  })
})

describe('두 번 잰 값의 흔들림', () => {
  it('0.5%까지 봐준다', () => {
    const a = passing('V1')
    const b = passing('V1')
    a.stats.warmPct = 20
    b.stats.warmPct = 20.09
    expect(findDrift(a, b)).toEqual([])
    b.stats.warmPct = 20.2
    expect(findDrift(a, b)).toHaveLength(1)
  })
})
