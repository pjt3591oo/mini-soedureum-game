// 판의 기록을 03의 8절 표와 12절 지표로 줄이고 관문을 가른다.
import { bandOf } from '../../src/data/player.ts'
import type { Fight } from './chain.ts'
import type { Cell } from './pool.ts'

export interface Summary {
  chains: number
  fights: number
  quenches: number
  /** 담금 가운데 구간마다의 비율. `white`는 완전 담금이 아닌 백열이다 */
  share: { red: number; yellow: number; white: number; perfect: number }
  /** 소·중·대의 교전 시간(초). 이긴 판만 */
  seconds: number[]
  /** 담근 열기를 100씩 나눈 비율. 마지막 칸이 1,000이다 */
  heatHistogram: number[]
  executes: number
  killsPerQuench: number
  /** 교전 한 판의 평균 */
  perFight: Record<
    'quenches' | 'fizzles' | 'boils' | 'hurt' | 'flasks' | 'skills' | 'rolls' | 'perfectDodges',
    number
  >
  heatLost: Fight['heatLost']
  /** 처치 하나에 걸린 시간(초) */
  secondsPerKill: number
  deaths: number
  /** 죽은 판의 비율. 소·중·대 */
  deathShare: number[]
  /** 이긴 판이 끝났을 때의 평균 */
  after: { health: number; flasks: number }
  /** 판정한 공격 가운데 맞은 비율 */
  hitShare: { ground: number; body: number }
}

const mean = (values: readonly number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length

export function summarize({ chains }: Pick<Cell, 'chains'>): Summary {
  const fights = chains.flat()
  const quenches = fights.flatMap((each) => each.quenches)
  const part = (test: (each: (typeof quenches)[number]) => boolean) =>
    quenches.length === 0 ? 0 : quenches.filter(test).length / quenches.length
  const inBand = (band: string) => part((each) => !each.perfect && bandOf(each.heat) === band)
  const each = (value: (fight: Fight) => number) => mean(fights.map(value))
  const won = fights.filter((fight) => fight.won)
  const inSlot = (from: readonly Fight[], slot: number) => from.filter((each) => each.slot === slot)
  const total = (value: (fight: Fight) => number) =>
    fights.reduce((sum, fight) => sum + value(fight), 0)
  return {
    chains: chains.length,
    fights: fights.length,
    quenches: quenches.length,
    share: {
      red: inBand('red'),
      yellow: inBand('yellow'),
      white: inBand('white'),
      perfect: part(({ perfect }) => perfect),
    },
    seconds: [0, 1, 2].map((slot) => mean(inSlot(won, slot).map(({ ticks }) => ticks / 60))),
    heatHistogram: Array.from({ length: 11 }, (_, i) =>
      part(({ heat }) => Math.floor(heat / 100) === i),
    ),
    executes: part(({ executed }) => executed),
    killsPerQuench: mean(quenches.map(({ kills }) => kills)),
    perFight: {
      quenches: each((fight) => fight.quenches.length),
      fizzles: each((fight) => fight.fizzles),
      boils: each((fight) => fight.boils),
      hurt: each((fight) => fight.hurt),
      flasks: each((fight) => fight.flasks),
      skills: each((fight) => fight.skills),
      rolls: each((fight) => fight.rolls),
      perfectDodges: each((fight) => fight.perfectDodges),
    },
    heatLost: {
      decay: total(({ heatLost }) => heatLost.decay),
      quench: total(({ heatLost }) => heatLost.quench),
      fizzle: total(({ heatLost }) => heatLost.fizzle),
      flask: total(({ heatLost }) => heatLost.flask),
      skill: total(({ heatLost }) => heatLost.skill),
    },
    secondsPerKill:
      total(({ ticks }) => ticks / 60) /
      Math.max(
        total(({ kills }) => kills),
        1,
      ),
    deaths: fights.length - won.length,
    deathShare: [0, 1, 2].map((slot) =>
      mean(inSlot(fights, slot).map((fight) => (fight.won ? 0 : 1))),
    ),
    after: {
      health: mean(won.map(({ healthLeft }) => healthLeft)),
      flasks: mean(won.map(({ flasksLeft }) => flasksLeft)),
    },
    hitShare: {
      ground: total(({ strikes }) => strikes.groundHit) / total(({ strikes }) => strikes.ground),
      body: total(({ strikes }) => strikes.bodyHit) / total(({ strikes }) => strikes.body),
    },
  }
}

/** 07의 2.4절 자동 기준 */
export const GATE = { perfect: { min: 0.25, max: 0.5 }, band: 0.6 } as const

/** 어긋난 기준을 한 줄씩. 비었으면 합격이다 */
export function judge(name: string, { share, quenches }: Pick<Summary, 'share' | 'quenches'>) {
  const failures: string[] = []
  const show = (value: number) => `${(100 * value).toFixed(1)}%`
  if (quenches === 0) return [`${name}: 담금이 없어 비율을 잴 수 없다`]
  const { min, max } = GATE.perfect
  if (share.perfect < min || share.perfect > max) {
    failures.push(`${name}: 완전 담금 ${show(share.perfect)}. ${show(min)}~${show(max)}여야 한다`)
  }
  for (const [band, label] of [
    ['red', '적열'],
    ['yellow', '황열'],
    ['white', '백열(완전 아님)'],
  ] as const) {
    if (share[band] <= GATE.band) continue
    failures.push(`${name}: ${label} ${show(share[band])}. ${show(GATE.band)} 이하여야 한다`)
  }
  return failures
}
