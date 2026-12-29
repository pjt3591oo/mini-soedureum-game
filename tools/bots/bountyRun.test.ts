// 현상범 셋(못골, 숲, 거리)을 저마다의 스테이지에서 봇이 28 m 밖에서 걸어가 떼와 함께 싸워 이긴다. 울타리는 재어 본 값(03의 10.2절)보다 넉넉하다.
import { expect, test } from 'vitest'
import { runBounty } from './bountyRun.ts'

const FIGHTS = [
  ['bounty.mudJaw', 3],
  ['bounty.sootMane', 6],
  ['bounty.marketLamp', 10],
] as const

for (const [bounty, level] of FIGHTS) {
  test.each([1, 2, 3])(`${bounty}: 시드 %i`, (seed) => {
    const got = runBounty({ bounty, level, seed, hand: 'casual' })
    expect(got).toMatchObject({ problems: [], won: true, ready: true })
    // 10초에서 24초가 걸렸고, 가장 많이 받은 피해가 생명의 절반쯤이다
    expect(got.ticks).toBeLessThan(60 * 60)
    expect(got.damage).toBeLessThan(got.healthMax * 1.5)
    expect(got.kills).toBeGreaterThan(20)
  })
}
