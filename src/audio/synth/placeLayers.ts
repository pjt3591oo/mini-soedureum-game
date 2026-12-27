// 자리와 보상의 큐가 함께 쓰는 겹(06의 15.1절): 때림, 낮은 힘, 튀는 조각, 불길. 간격과 크기가 늘 고르지 않다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import {
  addBody,
  addNoise,
  addSweep,
  type Clip,
  type Curve,
  createWave,
  type Finish,
  filterWave,
  finishPair,
  glide,
  halfRate,
  type Material,
  mixInto,
  SAMPLE_RATE,
  saturate,
  struck,
  type Wave,
  widen,
} from './dsp.ts'

/** `low`와 `high` 사이의 값 하나 */
export const between = (rng: RngState, low: number, high: number): number =>
  low + (high - low) * nextFloat(rng)

/** 0~1을 고르지 않게 오가는 곡선. `seconds`마다 처음으로 이어져 고리에도 쓴다 */
export function drift(rng: RngState, seconds: number, steps: number): Curve {
  const points = Array.from({ length: steps }, () => nextFloat(rng))
  // 샘플마다 코사인을 구하지 않도록 굽이마다 열여섯 칸의 표로 펼친다
  const table = Float64Array.from({ length: 16 * steps + 1 }, (_, i) => {
    const from = Math.floor(i / 16)
    const share = 0.5 - 0.5 * Math.cos((Math.PI * (i % 16)) / 16)
    const near = points[from % steps]
    return near + share * (points[(from + 1) % steps] - near)
  })
  return (t) => {
    const at = ((t / seconds) % 1) * 16 * steps
    const from = Math.floor(at)
    return table[from] + (at - from) * (table[from + 1] - table[from])
  }
}

/** 짧은 조각을 따로 그린다. 긴 파형의 끝까지 0을 셈하지 않아 빠르다. 끝은 0에 붙인다 */
export function grain(seconds: number, draw: (wave: Wave) => void): Wave {
  const wave = createWave(seconds)
  draw(wave)
  const fall = Math.min(wave.length, Math.round(0.004 * SAMPLE_RATE))
  for (let i = 0; i < fall; i++) wave[wave.length - 1 - i] *= i / fall
  return wave
}

interface Hit {
  hz: number
  gain: number
  hold?: number
  at?: number
}

/** 때림. 짧은 잡음이 터지며 어두워진다 */
export function addClick(
  out: Wave,
  rng: RngState,
  { hz, gain, hold = 0.03, q = 0.8, at = 0 }: Hit & { q?: number },
): void {
  const wave = grain(hold * 1.2, (each) =>
    addNoise(each, rng, {
      ...{ hz: glide(hz * 1.35, hz * 0.6, hold), gain: struck(0.0006, hold), q, pass: 'band' },
    }),
  )
  mixInto(out, wave, gain, at)
}

/**
 * 낮은 힘. `hz`로 떨어지는 울림을 세게 눌러 두 배, 세 배의 윗결을 남긴다. 낮은 데를 못 내는 스피커에서도 무게가 남는다.
 * 눌린 만큼 여운이 두텁게 이어진다
 */
export function addThump(out: Wave, { hz, gain, hold = 0.2, at = 0 }: Hit): void {
  const wave = grain(hold * 1.1, (each) => {
    addSweep(each, { hz: glide(hz * 2.7, hz, 0.28 * hold), gain: struck(0.002, hold) })
    saturate(each, 3, 0.35)
    filterWave(each, { hz: () => 28, pass: 'high' })
  })
  mixInto(out, wave, gain, at)
}

/** 때린 것의 몸통. 큰 북과 눌린 잡음이 120~400 Hz를 채워 "쿵"의 살이 된다 */
export function addBulk(out: Wave, rng: RngState, { hz, gain, hold = 0.2, at = 0 }: Hit): void {
  const wave = grain(hold * 1.2, (each) => {
    addBody(each, rng, {
      ...{ material: 'drum', hz, gain: 0.8, decay: hold, damp: 0.6, bright: 0.72 },
      ...{ contact: 0.003, jitter: 0.02 },
    })
    addNoise(each, rng, {
      ...{ hz: glide(3.8 * hz, 1.5 * hz, 0.5 * hold), gain: struck(0.001, 0.8 * hold), q: 0.8 },
      pass: 'low',
    })
    saturate(each, 2.2, 0.2)
  })
  mixInto(out, wave, gain, at)
}

/** 큰 때림의 직전 `seconds`초를 비운다. 숨이 멎었다 떨어져 더 크게 느껴진다. 그때까지 그린 것만 줄인다 */
export function hush(out: Wave, at: number, seconds = 0.018): void {
  const [from, to] = [at - seconds - 0.008, at].map((when) => Math.round(when * SAMPLE_RATE))
  const fall = 0.008 * SAMPLE_RATE
  for (let i = Math.max(0, from); i < Math.min(to, out.length); i++)
    out[i] *= Math.max(0.06, 0.5 + 0.5 * Math.cos((Math.PI * Math.min(i - from, fall)) / fall))
}

/** `hz` 위를 `gain`배로 키운다. 낮은 힘을 실은 만큼 묻힌 때림의 날과 쇠의 결을 되찾는다 */
export function lift(out: Wave, gain: number, hz = 480): Wave {
  const high = out.slice()
  filterWave(high, { hz: () => hz, pass: 'high' })
  mixInto(out, high, gain - 1)
  return out
}

/** 병렬 눌림. 어둡게 거른 것을 세게 눌러 `amount`만큼 되섞어 몸통과 꼬리를 키우고, 때림의 날은 `edge`배로 세운다 */
export function press(out: Wave, amount: number, edge = 2.4): Wave {
  let top = 1e-9
  for (const value of out) top = Math.max(top, Math.abs(value))
  const low = out.map((value) => value / top)
  filterWave(low, { hz: () => 520, pass: 'low' })
  saturate(low, 4.5, 0.2)
  lift(out, edge)
  mixInto(out, low, amount * top)
  return out
}

/** 샘플 속도를 넷에 하나로 줄인다. 5 kHz 위가 없는 어둡고 긴 소리에 쓴다 */
export const quarterRate = (clip: Clip, isLoop = false): Clip =>
  thin(halfRate(clip, isLoop), isLoop)

/** 줄여 담은 단발의 양 끝을 0에 다시 붙인다. 거르개가 끝값을 조금 번지게 한다 */
export function pin(clip: Clip): Clip {
  const reach = Math.round(0.0004 * clip.rate)
  for (const wave of clip.channels)
    for (let i = 0; i < reach; i++) {
      wave[i] *= i / reach
      wave[wave.length - 1 - i] *= i / reach
    }
  return clip
}

/** 24 kHz로 담긴 것을 12 kHz로 줄인다 */
export function thin(clip: Clip, isLoop = false): Clip {
  const reach = 20
  const taps = Array.from({ length: 2 * reach + 1 }, (_, i) => {
    const x = i - reach
    const cut = 0.205
    const sinc = x === 0 ? 2 * cut : Math.sin(2 * Math.PI * cut * x) / (Math.PI * x)
    return sinc * (0.54 + 0.46 * Math.cos((Math.PI * x) / reach))
  })
  const total = taps.reduce((sum, tap) => sum + tap, 0)
  const half = (wave: Wave): Wave => {
    const { length } = wave
    const out = new Float32Array(Math.floor(length / 2))
    for (let i = 0; i < out.length; i++) {
      let sum = 0
      for (let k = 0; k < taps.length; k++) {
        const at = 2 * i + k - reach
        if (at >= 0 && at < length) sum += taps[k] * wave[at]
        else if (isLoop) sum += taps[k] * wave[(at + length) % length]
      }
      out[i] = sum / total
    }
    return out
  }
  const [left, right] = clip.channels
  const channels = right ? ([half(left), half(right)] as const) : ([half(left)] as const)
  return { ...clip, rate: clip.rate / 2, channels }
}

interface Scraps {
  count: number
  /** 떨어지는 때가 흩어진 초 */
  spread: number
  hz: number
  gain: number
  decay: number
  material?: Material
  at?: number
}

/** 크기가 다른 조각이 떨어져 튄다. 작은 것은 높고 여리며, 튈수록 간격과 크기가 준다 */
export function addScraps(out: Wave, rng: RngState, scraps: Scraps): void {
  const { count, spread, hz, gain, decay, material = 'bar', at = 0 } = scraps
  for (let i = 0; i < count; i++) {
    const small = nextFloat(rng)
    const pitch = hz * 2 ** (1.6 * small - 0.6)
    const hold = decay * between(rng, 0.6, 1.3)
    const wave = grain(hold, (each) => {
      const body = { material, hz: pitch, gain: 1, decay: hold, contact: 0.0009, jitter: 0.03 }
      addBody(each, rng, { ...body, bright: between(rng, 0.25, 0.55) })
      addClick(each, rng, { hz: Math.min(2200, pitch * 1.8), gain: 0.5, hold: 0.012 })
    })
    let when = at + spread * nextFloat(rng) ** 1.6
    let size = gain * (1 - 0.6 * small) * between(rng, 0.5, 1)
    let gap = between(rng, 0.03, 0.08)
    for (let hop = 0; hop < 3; hop++) {
      mixInto(out, wave, size, when)
      when += gap
      gap *= between(rng, 0.45, 0.75)
      size *= between(rng, 0.25, 0.55)
    }
  }
}

/** 확 붙는 불길. 낮게 으르렁이며 고르지 않게 펄럭인다 */
export function addFlame(
  out: Wave,
  rng: RngState,
  { hz = 260, gain, hold, at = 0 }: Partial<Hit> & { gain: number; hold: number },
): void {
  const flicker = drift(rng, 1, 27)
  const swell = struck(0.03, hold)
  addNoise(out, rng, {
    hz: (t) => hz * (0.75 + 0.6 * flicker(t)),
    gain: (t) => gain * swell(t) * (0.45 + 0.75 * flicker(t + 0.37)),
    ...{ q: 0.8, pass: 'band', at },
  })
  addNoise(out, rng, {
    hz: () => 105,
    gain: (t) => 1.3 * gain * swell(t) * (0.6 + 0.4 * flicker(t)),
    ...{ q: 0.9, pass: 'low', at },
  })
}

/** 한 줄로 그린 소리를 좌우로 넓혀 끝맺는다 */
export const finishWide = (wave: Wave, rng: RngState, width: number, options: Finish): Clip =>
  finishPair(...widen(wave, rng, width), options)

/** 고리의 한곳에 얹는다. `pan`은 -1(왼쪽)~1이고 먼 귀에는 조금 늦게 닿는다. 끝을 넘은 꼬리는 머리로 이어진다 */
export function placeInLoop(
  [left, right]: readonly [Wave, Wave],
  wave: Wave,
  { pan, gain, at, rate = SAMPLE_RATE }: Record<'pan' | 'gain' | 'at', number> & { rate?: number },
): void {
  const turn = 0.25 * Math.PI * (pan + 1)
  for (const [out, share, late] of [
    [left, Math.cos(turn), Math.max(0, pan)],
    [right, Math.sin(turn), Math.max(0, -pan)],
  ] as const) {
    const start = Math.round((at + 0.0005 * late) * rate)
    for (let i = 0; i < wave.length; i++) out[(start + i) % out.length] += gain * share * wave[i]
  }
}
