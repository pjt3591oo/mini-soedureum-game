import { describe, expect, test } from 'vitest'
import { parseUrlParams, UrlParamError } from './urlParams.ts'

function problemsOf(search: string): readonly string[] {
  try {
    parseUrlParams(search)
  } catch (error) {
    if (error instanceof UrlParamError) return error.problems
    throw error
  }
  return []
}

describe('맞는 주소', () => {
  test('아무것도 없으면 제목 화면이다', () => {
    expect(parseUrlParams('')).toEqual({
      scenario: null,
      seed: null,
      paused: false,
      quality: 'medium',
      ui: true,
    })
  })

  test('look의 매개변수를 모두 읽는다', () => {
    const search =
      '?scenario=look&seed=-7&paused=1&quality=low&ui=0&heat=37&soot=0&restored=1&foes=8&cam=24&moment=quench&layout=ring&readable=1'
    expect(parseUrlParams(search)).toEqual({
      scenario: 'look',
      seed: -7,
      paused: true,
      quality: 'low',
      ui: false,
      heat: 370,
      soot: 0,
      restored: true,
      foes: 8,
      cam: 24,
      moment: 'quench',
      layout: 'ring',
      bank: false,
      readable: true,
    })
  })

  test('load의 기본은 높음 프리셋과 적 40체다', () => {
    expect(parseUrlParams('?scenario=load')).toMatchObject({
      quality: 'high',
      foes: 40,
      heat: 1000,
    })
  })
})

describe('전투 방', () => {
  test('기본은 뾰족메, 방울 없음, 소·중·대의 차례다', () => {
    expect(parseUrlParams('?scenario=arena')).toEqual({
      scenario: 'arena',
      seed: null,
      paused: false,
      quality: 'medium',
      ui: true,
      foes: null,
      head: 'head.pick',
      rattle: null,
    })
  })

  test('메머리와 방울, 무리의 수를 고른다', () => {
    expect(
      parseUrlParams('?scenario=arena&head=twin&rattle=twiceQuench&foes=8&seed=3'),
    ).toMatchObject({ head: 'head.twin', rattle: 'rattle.twiceQuench', foes: 8, seed: 3 })
  })
})

describe('대본대로 싸우는 장면', () => {
  test('섬광 검사는 보통, 부하는 높음 프리셋이 기본이다', () => {
    expect(parseUrlParams('?scenario=flash&paused=1&seed=1')).toEqual({
      scenario: 'flash',
      seed: 1,
      paused: true,
      quality: 'medium',
      ui: true,
    })
    expect(parseUrlParams('?scenario=horde')).toMatchObject({ scenario: 'horde', quality: 'high' })
  })
})

describe('시험용 월드', () => {
  test('등을 켠 채로 시작하거나 넓은 월드를 고른다', () => {
    expect(parseUrlParams('?scenario=world')).toMatchObject({ restored: false, wide: false })
    expect(parseUrlParams('?scenario=world&restored=1&wide=1&paused=1')).toMatchObject({
      ...{ scenario: 'world', restored: true, wide: true, paused: true },
    })
  })
})

describe('잘못된 주소', () => {
  test.each([
    ['?scenario=lok', 'scenario'],
    ['?scenario=flash&foes=5', 'foes'],
    ['?scenario=arena&wide=1', 'wide'],
    ['?scenario=world&foes=5', 'foes'],
    ['?scenario=arena&head=hammer', 'head'],
    ['?scenario=arena&rattle=emberIron', 'rattle'],
    ['?scenario=arena&heat=50', 'heat'],
    ['?head=pick', 'head'],
    ['?scenario=toString', 'scenario'],
    ['?scenario=look&quality=ultra', 'quality'],
    ['?scenario=look&heat=101', 'heat'],
    ['?scenario=look&heat=', 'heat'],
    ['?scenario=look&heat=1e1', 'heat'],
    ['?scenario=look&soot=4', 'soot'],
    ['?scenario=look&foes=41', 'foes'],
    ['?scenario=look&foes=2.5', 'foes'],
    ['?scenario=look&cam=30', 'cam'],
    ['?scenario=look&moment=boil', 'moment'],
    ['?scenario=look&layout=line', 'layout'],
    ['?scenario=look&readable=0', 'readable'],
    ['?scenario=look&paused=0', 'paused'],
    ['?scenario=look&ui=1', 'ui'],
    ['?scenario=look&bank=2', 'bank'],
    ['?scenario=load&bank=1', 'bank'],
    ['?scenario=look&head=pick', 'head'],
    ['?scenario=look&Heat=5', 'Heat'],
    ['?scenario=look&constructor=5', 'constructor'],
    ['?scenario=look&heat=5&heat=6', 'heat'],
    ['?scenario=look&layout=ring&foes=9', 'ring'],
    ['?scenario=look&moment=quench', 'moment'],
    ['?scenario=load&layout=ring', 'layout'],
    ['?heat=5', 'heat'],
    ['?seed=9007199254740993', 'seed'],
  ])('%s', (search, hint) => {
    const problems = problemsOf(search)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(hint)
  })

  test('못골은 닫힌 식은 문에서 시작하고 문과 시설의 꼴을 고른다', () => {
    expect(parseUrlParams('?scenario=pond')).toMatchObject({
      ...{ scenario: 'pond', restored: false, gate: 'cold', used: false },
    })
    expect(parseUrlParams('?scenario=pond&restored=1&gate=bright&used=1')).toMatchObject({
      ...{ restored: true, gate: 'bright', used: true },
    })
    expect(parseUrlParams('?scenario=pond')).toMatchObject({ at: null, soot: null, wedges: null })
    expect(parseUrlParams('?scenario=pond&at=kiln&soot=2&wedges=1')).toMatchObject({
      ...{ at: 'kiln', soot: 2, wedges: 1 },
    })
    expect(parseUrlParams('?scenario=pond&at=mire')).toMatchObject({ at: 'mire' })
    expect(parseUrlParams('?scenario=pond&at=bellows')).toMatchObject({ at: 'bellows' })
    expect(parseUrlParams('?scenario=pond&at=bellBack')).toMatchObject({ at: 'bellBack' })
    expect(() => parseUrlParams('?scenario=pond&at=moon')).toThrow()
    expect(() => parseUrlParams('?scenario=pond&gate=melted')).toThrow()
  })

  test('엔딩 장면은 공통 매개변수만 받는다', () => {
    expect(parseUrlParams('?scenario=ending&seed=3')).toEqual({
      ...{ scenario: 'ending', seed: 3, paused: false, quality: 'medium', ui: true },
    })
    expect(problemsOf('?scenario=ending&at=bell')).toHaveLength(1)
  })

  test('잘못을 한 번에 모두 알린다', () => {
    expect(problemsOf('?scenario=look&heat=x&cam=1&nope=1')).toHaveLength(3)
  })
})
