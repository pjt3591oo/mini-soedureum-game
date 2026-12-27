import { expect, test } from 'vitest'
import { createRng } from '../../shared/rng.ts'
import {
  addBody,
  addPluck,
  addVoices,
  type Clip,
  createLoopPair,
  createWave,
  downmix,
  filterWave,
  finishPair,
  halfRate,
  mixInto,
  mono,
  SAMPLE_RATE,
  saturate,
  type Wave,
  widen,
} from './dsp.ts'
import { levelOf, renderSpace, SPACE_IDS } from './space.ts'

/** 이 높이의 세기 */
const levelAt = (wave: Wave, hz: number, rate = SAMPLE_RATE) => {
  let [re, im] = [0, 0]
  for (let i = 0; i < wave.length; i++) {
    const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / wave.length)
    const angle = (2 * Math.PI * hz * i) / rate
    re += hann * wave[i] * Math.cos(angle)
    im += hann * wave[i] * Math.sin(angle)
  }
  return (4 * Math.hypot(re, im)) / wave.length
}
/** `hz` 둘레 100센트에서 가장 센 높이가 벗어난 센트 */
const offBy = (wave: Wave, hz: number) => {
  const cents = Array.from({ length: 101 }, (_, i) => 2 * i - 100)
  const level = (cent: number) => levelAt(wave, hz * 2 ** (cent / 1200))
  return cents.reduce((best, cent) => (level(cent) > level(best) ? cent : best))
}
const topOf = (wave: Wave) => wave.reduce((top, value) => Math.max(top, Math.abs(value)), 0)
const tone = (hz: number, seconds = 0.5) =>
  createWave(seconds).map((_, i) => Math.sin((2 * Math.PI * hz * i) / SAMPLE_RATE))

test('튕긴 줄과 때린 몸과 켜는 줄이 제 음에서 운다', () => {
  for (const hz of [73.42, 146.83, 440]) {
    const pluck = createWave(1)
    addPluck(pluck, createRng(1), { hz, gain: 1, decay: 2 })
    expect(Math.abs(offBy(pluck, hz)), `줄 ${hz}`).toBeLessThanOrEqual(6)
    const body = createWave(1)
    addBody(body, createRng(1), { material: 'bell', hz, gain: 1, decay: 2, jitter: 0.002 })
    expect(Math.abs(offBy(body, hz)), `종 ${hz}`).toBeLessThanOrEqual(6)
    const voice = createWave(1)
    addVoices(voice, createRng(1), {
      ...{ hz: () => hz, gain: () => 1, cutoff: () => 900, count: 1 },
    })
    expect(Math.abs(offBy(voice, hz)), `켜는 줄 ${hz}`).toBeLessThanOrEqual(6)
  }
})

test('때린 몸의 크기는 벌마다 고르고 파형은 다르다', () => {
  const made = [1, 2, 3, 4].map((seed) => {
    const out = createWave(0.5)
    addBody(out, createRng(seed), { material: 'plate', hz: 300, gain: 1, decay: 0.5 })
    return out
  })
  for (const wave of made) {
    expect(levelAt(wave, 300)).toBeGreaterThan(0)
    expect(topOf(wave)).toBeGreaterThan(0.7)
    expect(topOf(wave)).toBeLessThan(6)
  }
  expect(made[0]).not.toEqual(made[1])
})

test('거르개는 바깥을 줄이고 안을 남긴다', () => {
  const left = (hz: number, pass: 'low' | 'high') => {
    const wave = tone(hz)
    filterWave(wave, { hz: () => 1000, pass })
    return levelAt(wave, hz)
  }
  expect(left(200, 'low')).toBeGreaterThan(0.9)
  expect(left(5000, 'low')).toBeLessThan(0.08)
  expect(left(200, 'high')).toBeLessThan(0.08)
  expect(left(5000, 'high')).toBeGreaterThan(0.9)
})

test('찌그러뜨려도 1을 크게 넘지 않는다', () => {
  const wave = tone(200)
  saturate(wave, 2.5, 0.2)
  expect(topOf(wave)).toBeLessThan(1.2)
  expect(levelAt(wave, 400)).toBeGreaterThan(0.01)
})

test('넓힌 두 줄을 합치면 처음과 같고, 끝맺음은 좌우의 균형을 지킨다', () => {
  const wave = tone(600, 0.2)
  const [left, right] = widen(wave, createRng(3), 0.8)
  expect(left).not.toEqual(right)
  const back = downmix({ rate: SAMPLE_RATE, channels: [left, right] })
  expect(back.every((value, i) => Math.abs(value - wave[i]) < 1e-5)).toBe(true)
  const { channels } = finishPair(
    tone(500),
    tone(500).map((value) => value / 4),
    { peakDb: -6 },
  )
  expect(topOf(channels[0])).toBeCloseTo(0.501, 2)
  expect(topOf(channels[1] ?? channels[0])).toBeCloseTo(0.125, 2)
})

test('얹을 때 넘치는 끝은 버린다', () => {
  const out = createWave(0.1)
  mixInto(out, tone(100, 0.1).fill(1), 0.5, 0.05)
  expect([out[0], out[out.length - 1]]).toEqual([0, 0.5])
})

test('샘플 속도를 반으로 줄여도 낮은 결은 그대로고 접혀 돌아오지 않는다', () => {
  const low = halfRate(mono(tone(1000)))
  expect(low.rate).toBe(24_000)
  expect(levelAt(low.channels[0], 1000, low.rate)).toBeCloseTo(1, 1)
  const high = halfRate(mono(tone(15_000)))
  expect(topOf(high.channels[0].slice(100, -100))).toBeLessThan(0.02)
})

test('스테레오 고리는 줄여도 이음매의 걸음이 안쪽보다 크지 않다', () => {
  const loop = createLoopPair(1, 0.2, { peakDb: -12 }, (left, right) => {
    for (const [i, wave] of [left, right].entries()) mixInto(wave, tone(217.3 + 90 * i, 1.2))
  })
  for (const clip of [loop, halfRate(loop, true)] as Clip[]) {
    for (const wave of clip.channels) {
      let most = 0
      for (let i = 1; i < wave.length; i++) most = Math.max(most, Math.abs(wave[i] - wave[i - 1]))
      expect(Math.abs(wave[0] - wave[wave.length - 1])).toBeLessThanOrEqual(1.05 * most)
    }
  }
})

test('울림은 좌우가 다르고 가운데 음역을 1배로 지나보내며, 재의 숲이 가장 짧고 음악의 방이 가장 길다', () => {
  const lengths = SPACE_IDS.map((space) => {
    const { channels } = renderSpace(space)
    for (const wave of channels) expect(levelOf(wave)).toBeCloseTo(1, 1)
    expect(channels[0]).not.toEqual(channels[1])
    return { space, length: channels[0].length }
  })
  const sorted = lengths.toSorted((a, b) => a.length - b.length)
  expect(sorted[0].space).toBe('region.charWood')
  expect(sorted.slice(-2).map(({ space }) => space)).toEqual(['region.greatFoundry', 'music'])
})

test('음악의 방은 큰 성당처럼 길되 낮은 힘은 울림에 덜 보낸다', () => {
  const { channels, rate } = renderSpace('music')
  expect(channels[0].length / rate).toBeGreaterThan(3)
  expect(channels[0].length / rate).toBeLessThan(4)
  // 울림을 지난 뒤의 크기. 큰북과 베이스의 자리가 화음의 자리보다 6 dB 넘게 작다
  const passed = (from: number, to: number) => {
    let sum = 0
    for (let hz = from; hz < to; hz += 3) {
      let [re, im] = [0, 0]
      for (const [i, value] of channels[0].entries()) {
        re += value * Math.cos((2 * Math.PI * hz * i) / rate)
        im += value * Math.sin((2 * Math.PI * hz * i) / rate)
      }
      sum += re * re + im * im
    }
    return 10 * Math.log10(sum / ((to - from) / 3))
  }
  expect(passed(45, 81)).toBeLessThan(passed(220, 260) - 6)
})
