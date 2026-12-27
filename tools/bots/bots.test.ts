// `verify`의 축소 표본(06의 18.4절). 사슬 5개로 예외, 불변식, 재생만 본다. 분포의 합격은 `pnpm verify:bot`이 가른다.
import { describe, expect, test } from 'vitest'
import { HEAD_IDS } from '../../src/data/heads.ts'
import { LOADOUT_RATTLES } from '../../src/data/loadout.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { HANDS } from './bot.ts'
import { FIGHTS, type Fight, runChain } from './chain.ts'
import { seedOf } from './job.ts'
import { judge, summarize } from './report.ts'

const base = { hand: HANDS.standard, pace: 'measure' } as const

describe('축소 표본', () => {
  const chains = [
    { head: 'head.broad', policy: 'mixed', rattle: null },
    { head: 'head.pick', policy: 'mixed', rattle: 'rattle.downbeat' },
    { head: 'head.twin', policy: 'mixed', rattle: 'rattle.twiceQuench' },
    { head: 'head.broad', policy: 'now', rattle: 'rattle.spreadingTemper' },
    { head: 'head.twin', policy: 'none', rattle: null },
  ] as const

  test.each(chains)(
    '$head · $policy · $rattle: 12판을 끝내고 불변식과 재생이 맞다',
    (each) => {
      const seed = seedOf('test', chains.indexOf(each))
      const { fights, problems, runs } = runChain({ ...base, ...each, seed, checked: true })
      expect(problems).toEqual([])
      expect(fights.map(({ slot }) => slot)).toEqual(
        Array.from({ length: FIGHTS }, (_, i) => i % 3),
      )
      expect(fights.map(({ count }) => count)).toEqual(fights.map(({ slot }) => [4, 8, 15][slot]))
      for (const { won, kills, count } of fights) if (won) expect(kills).toBe(count)
      // 죽을 때마다 회차가 하나 는다. 마지막 판에서 죽으면 더 시작하지 않는다
      const deaths = fights.slice(0, -1).filter(({ won }) => !won).length
      expect(runs).toHaveLength(1 + deaths)
      for (const { replay, hash, world } of runs) {
        expect(playReplay(replay, world).finalHash).toBe(hash)
      }
    },
    30_000,
  )

  test('쓴 계열과 방울이 모두 들어 있다', () => {
    expect(new Set(chains.map(({ head }) => head)).size).toBe(HEAD_IDS.length)
    for (const id of LOADOUT_RATTLES) expect(chains.map(({ rattle }) => rattle)).toContain(id)
  })
})

test('같은 시드는 같은 결과를 내고 시드가 다르면 다르다', () => {
  const play = (seed: number) =>
    runChain({ ...base, head: 'head.pick', policy: 'mixed', seed, fights: 3 }).fights
  expect(play(5)).toEqual(play(5))
  expect(play(6)).not.toEqual(play(5))
})

test('본 것에 12틱 안에 반응하지 않는다', () => {
  // 적이 나오는 틱까지 봇은 가만히 있고, 그 뒤 12틱이 지나야 첫 명령을 낸다
  const { runs } = runChain({
    ...{ ...base, head: 'head.pick', policy: 'mixed', seed: 1, fights: 1, checked: true },
  })
  const [first] = runs[0].replay.entries.filter(({ paused }) => !paused)
  expect(first.tick).toBe(150 + HANDS.standard.reaction)
})

describe('관문', () => {
  const fight = (quenches: Fight['quenches']) => ({ quenches }) as Fight
  const mix = (red: number, yellow: number, white: number, perfect: number) => {
    const many = (count: number, heat: number, isPerfect = false) =>
      Array.from({ length: count }, () => ({
        ...{ heat, perfect: isPerfect, executed: false, kills: 0 },
      }))
    const all = [
      ...[...many(red, 300), ...many(yellow, 600)],
      ...[...many(white, 1_000), ...many(perfect, 1_000, true)],
    ]
    const blank = runChain({ ...base, head: 'head.pick', policy: 'none', seed: 1, fights: 1 })
    return judge('시험', summarize({ chains: [[{ ...blank.fights[0], ...fight(all) }]] }))
  }

  test('경계의 값은 합격이다', () => {
    expect(mix(60, 15, 0, 25)).toEqual([])
    expect(mix(20, 20, 10, 50)).toEqual([])
  })

  test('벗어난 값마다 한 줄이 나온다', () => {
    expect(mix(40, 36, 0, 24)).toHaveLength(1)
    expect(mix(20, 20, 9, 51)).toHaveLength(1)
    expect(mix(61, 14, 0, 25)).toHaveLength(1)
    expect(mix(0, 5, 95, 0)).toHaveLength(2)
    expect(mix(0, 0, 0, 0)).toHaveLength(1)
  })
})
