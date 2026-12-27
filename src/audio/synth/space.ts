// 공간의 울림(06의 15.1절). ConvolverNode에 넣을 충격 응답을 코드로 만든다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import { type Clip, createWave, filterWave, SAMPLE_RATE, type Wave } from './dsp.ts'

export interface SpaceSpec {
  /** 60 dB 줄어드는 초. 낮은 결과 높은 결이 따로 준다 */
  low: number
  high: number
  /** 첫 되울림까지의 초. 넓을수록 길다 */
  pre: number
  /** 벽에서 처음 돌아오는 뚜렷한 되울림의 수와 흩어진 초, 크기 */
  early: { count: number; spread: number; gain: number }
  /** 이 위는 울리지 않는다(Hz) */
  dark: number
  /** 멀리서 한 번 돌아오는 메아리 */
  echo?: { at: number; gain: number }
}

/** 다섯 지역과 굴과 가라앉은 거리, 그리고 언제나 같은 음악의 방 */
export const SPACES = {
  /** 물가의 낮은 집들. 짧고 부드럽다 */
  'region.pondVillage': {
    ...{ low: 1, high: 0.55, pre: 0.012, dark: 4200 },
    early: { count: 7, spread: 0.06, gain: 0.5 },
  },
  /** 재가 소리를 먹는다. 가장 메마르다 */
  'region.charWood': {
    ...{ low: 0.7, high: 0.28, pre: 0.008, dark: 2600 },
    early: { count: 9, spread: 0.05, gain: 0.35 },
  },
  /** 트인 진창. 낮은 데만 오래 남는다 */
  'region.slagFlat': {
    ...{ low: 1.5, high: 0.4, pre: 0.02, dark: 2200 },
    early: { count: 4, spread: 0.08, gain: 0.3 },
  },
  /** 벼랑 사이. 늦은 메아리가 한 번 돌아온다 */
  'region.coldRidge': {
    ...{ low: 1.6, high: 1.1, pre: 0.03, dark: 5200, echo: { at: 0.31, gain: 0.3 } },
    early: { count: 4, spread: 0.12, gain: 0.35 },
  },
  /** 높은 쇠 지붕 아래. 가장 길다 */
  'region.greatFoundry': {
    ...{ low: 2.6, high: 1.3, pre: 0.024, dark: 4600 },
    early: { count: 10, spread: 0.11, gain: 0.45 },
  },
  /** 막힌 돌방. 촘촘하고 어둡다 */
  pit: {
    ...{ low: 1.9, high: 0.7, pre: 0.005, dark: 3000 },
    early: { count: 14, spread: 0.045, gain: 0.7 },
  },
  /** 땅 밑에 묻힌 큰 거리. 낮은 데가 길게 돌고, 굳은 쇳물의 천장에서 늦은 되울림이 하나 온다 */
  'region.sunkenStreet': {
    ...{ low: 2.4, high: 0.95, pre: 0.028, dark: 3200, echo: { at: 0.24, gain: 0.26 } },
    early: { count: 9, spread: 0.13, gain: 0.42 },
  },
  /** 큰 성당. 베이스와 큰북은 연주기가 이리로 덜 보낸다 */
  music: {
    ...{ low: 3.5, high: 2.2, pre: 0.036, dark: 4200 },
    early: { count: 12, spread: 0.14, gain: 0.3 },
  },
} as const satisfies Record<string, SpaceSpec>
export type SpaceId = keyof typeof SPACES
export const SPACE_IDS = Object.keys(SPACES) as SpaceId[]

/** 울림의 크기를 맞추는 음역(Hz). 종과 가락과 타격의 몸통이 여기에 있다 */
const LEVEL_BAND = { from: 100, to: 3000, steps: 48 }

/**
 * 그 음역의 소리가 울림을 지나 몇 배가 되는가. 높은 결을 덜어 낸 울림은 낮은 음에 힘이 몰려 있어,
 * 파형의 제곱을 더해 맞추면 종이 마른 소리보다 10 dB 넘게 커진다
 */
export function levelOf(wave: Wave): number {
  const { from, to, steps } = LEVEL_BAND
  let sum = 0
  for (let k = 0; k < steps; k++) {
    const hz = from * (to / from) ** ((k + 0.5) / steps)
    const turn = 2 * Math.cos((2 * Math.PI * hz) / SAMPLE_RATE)
    let [last, now] = [0, 0]
    for (const value of wave) {
      const next = value + turn * now - last
      last = now
      now = next
    }
    sum += now * now + last * last - turn * now * last
  }
  return Math.sqrt(sum / steps)
}

/** 좌우가 다른 울림. 가운데 음역이 평균 1배로 지나므로 `ConvolverNode.normalize`는 끄고 쓴다 */
export function renderSpace(space: SpaceId): Clip {
  const { low, high, pre, early, dark, echo }: SpaceSpec = SPACES[space]
  const side = (name: string): Wave => {
    const rng = createRng(hash('space', space, name))
    const tail = (decay: number, hz: number, pass: 'low' | 'high') => {
      const wave = createWave(Math.max(low, high) + pre)
      const start = Math.round(pre * SAMPLE_RATE)
      for (let i = start; i < wave.length; i++) {
        const t = (i - start) / SAMPLE_RATE
        // 처음 20 ms에 차올라 딱딱한 벽처럼 들리지 않게 한다
        wave[i] = (2 * nextFloat(rng) - 1) * Math.min(1, t / 0.02) * 10 ** ((-3 * t) / decay)
      }
      filterWave(wave, { hz: () => hz, pass })
      return wave
    }
    const out = tail(low, 700, 'low')
    const upper = tail(high, 700, 'high')
    for (let i = 0; i < out.length; i++) out[i] = 1.6 * out[i] + upper[i]
    const tap = (at: number, size: number) => {
      const start = Math.round(at * SAMPLE_RATE)
      for (let i = 0; i < 40 && start + i < out.length; i++) {
        out[start + i] += size * Math.sin((Math.PI * (i + 0.5)) / 40) * (2 * nextFloat(rng) - 0.6)
      }
    }
    for (let i = 0; i < early.count; i++) {
      const at = early.spread * ((i + nextFloat(rng)) / early.count)
      tap(pre + at, 3 * early.gain * (1 - (0.6 * i) / early.count))
    }
    if (echo) for (let i = 0; i < 5; i++) tap(echo.at + 0.02 * nextFloat(rng), 3 * echo.gain)
    filterWave(out, { hz: () => dark, pass: 'low' })
    filterWave(out, { hz: () => 110, pass: 'high' })
    const level = levelOf(out)
    const fall = Math.round(0.05 * SAMPLE_RATE)
    return out.map((value, i) => (value / level) * Math.min(1, (out.length - 1 - i) / fall))
  }
  return { rate: SAMPLE_RATE, channels: [side('left'), side('right')] }
}
