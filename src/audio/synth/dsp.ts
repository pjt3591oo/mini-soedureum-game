// 파형을 쌓는 순수 함수들(06의 15.1절). AudioContext를 쓰지 않아 Worker와 Node에서 똑같이 돈다.
import { nextFloat, type RngState } from '../../shared/rng.ts'

/** 흔한 출력 장치와 같다. 다르면 브라우저가 이어 붙이며 증기의 높은 결이 깎인다 */
export const SAMPLE_RATE = 48_000
/** 샘플 속도가 달라도 Hz마다의 잡음의 세기가 같게 한다. 층의 크기는 32 kHz를 기준으로 적었다 */
const NOISE_SCALE = Math.sqrt(SAMPLE_RATE / 32_000)

export type Wave = Float32Array<ArrayBuffer>

export type Curve = (seconds: number) => number

/** 완성된 소리 하나. 한 줄이면 모노, 두 줄이면 왼쪽과 오른쪽이다. 두 줄의 길이는 같다 */
export interface Clip {
  /** 샘플 속도. 높은 결이 없는 긴 소리는 `halfRate`로 줄여 담는다 */
  readonly rate: number
  readonly channels: readonly [Wave] | readonly [Wave, Wave]
  /** 이어 켜는 악기 음에서 되풀이하는 구간(초). 없으면 통째로 한 번이다 */
  readonly hold?: { readonly from: number; readonly to: number }
}

/** 배음 하나. 때린 순간부터 저마다의 빠르기로 잦아든다 */
export interface Partial {
  hz: number
  gain: number
  /** 60 dB 줄어드는 데 걸리는 초 */
  decay: number
  /** 시작하는 때(초) */
  at?: number
}

export const createWave = (seconds: number) => new Float32Array(Math.round(seconds * SAMPLE_RATE))

/** 때린 뒤 잦아드는 곡선. `decay`초에 60 dB 준다 */
export const struck =
  (attack: number, decay: number): Curve =>
  (t) =>
    Math.min(1, t / attack) * 10 ** ((-3 * t) / decay)

/** from에서 to로 지수로 옮겨 가는 곡선 */
export const glide =
  (from: number, to: number, seconds: number): Curve =>
  (t) =>
    from * (to / from) ** Math.min(1, t / seconds)

/** 종과 쇠. 배음마다 감쇠가 다른 사인파의 합. 점화식으로 돌려 사인을 매번 구하지 않는다 */
export function addPartials(out: Wave, partials: readonly Partial[]): void {
  for (const { hz, gain, decay, at = 0 } of partials) {
    if (hz >= SAMPLE_RATE / 2) continue
    const angle = (2 * Math.PI * hz) / SAMPLE_RATE
    const keep = 10 ** (-3 / (decay * SAMPLE_RATE))
    const feed = 2 * keep * Math.cos(angle)
    const past = keep * keep
    let last = 0
    let now = gain * keep * Math.sin(angle)
    for (let i = Math.round(at * SAMPLE_RATE) + 1; i < out.length; i++) {
      out[i] += now
      const next = feed * now - past * last
      last = now
      now = next
    }
  }
}

export interface NoiseLayer {
  /** 거르는 곳의 가운데 Hz */
  hz: Curve
  gain: Curve
  /** 클수록 좁다 */
  q: number
  /** `band`는 가운데만, `low`는 아래쪽을 모두 남긴다 */
  pass: 'band' | 'low'
  at?: number
}

/** 걸러진 잡음. 증기, 바람, 부딪는 소리 */
export function addNoise(out: Wave, rng: RngState, layer: NoiseLayer): void {
  const { hz, gain, q, pass, at = 0 } = layer
  const damp = 1 / q
  let [one, two, g, scale] = [0, 0, 0, 1]
  const start = Math.round(at * SAMPLE_RATE)
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / SAMPLE_RATE
    if ((i - start) % 16 === 0) {
      g = Math.tan((Math.PI * Math.min(hz(t), SAMPLE_RATE * 0.45)) / SAMPLE_RATE)
      scale = 1 / (1 + g * (g + damp))
    }
    const white = NOISE_SCALE * (2 * nextFloat(rng) - 1)
    const high = (white - two - (g + damp) * one) * scale
    const band = one + g * high
    const low = two + g * band
    one = band + g * high
    two = low + g * band
    out[i] += gain(t) * (pass === 'band' ? band * damp : low)
  }
}

/** 음높이가 움직이는 소리. `edge`가 클수록 거칠다 */
export function addSweep(
  out: Wave,
  { hz, gain, edge = 0, at = 0 }: { hz: Curve; gain: Curve; edge?: number; at?: number },
): void {
  let phase = 0
  const start = Math.round(at * SAMPLE_RATE)
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / SAMPLE_RATE
    const wave = Math.sin(phase + edge * Math.sin(phase))
    out[i] += gain(t) * wave
    phase += (2 * Math.PI * hz(t)) / SAMPLE_RATE
  }
}

/** 흩어진 짧은 조각들. 때는 뒤로 갈수록 드물다 */
export function addShards(
  out: Wave,
  rng: RngState,
  {
    count,
    spread,
    hz,
    gain,
    decay,
  }: { count: number; spread: number } & Record<'hz' | 'gain' | 'decay', number>,
): void {
  const partials: Partial[] = []
  for (let i = 0; i < count; i++) {
    const at = spread * nextFloat(rng) ** 1.7
    const fade = 1 - (0.7 * at) / spread
    const pitch = hz * 2 ** (2 * nextFloat(rng) - 1)
    for (const [ratio, share] of [
      [1, 1],
      [2.756, 0.45],
      [5.404, 0.2],
    ]) {
      const size = 0.5 + 0.5 * nextFloat(rng)
      partials.push({
        hz: pitch * ratio,
        gain: gain * fade * size * share,
        decay: decay / Math.sqrt(ratio),
        at,
      })
    }
  }
  addPartials(out, partials)
}

export interface Finish {
  peakDb: number
  /** 부드럽게 눌러 작은 소리를 키운다. 0이면 그대로 둔다 */
  drive?: number
  /** 이보다 낮은 울림을 덜어 낸다 */
  lowCut?: number
  /** 끝을 0으로 내리는 초 */
  fadeOut?: number
}

/** 이보다 낮은 울림을 덜어 낸다 */
function cutLow(out: Wave, hz: number): void {
  const keep = Math.exp((-2 * Math.PI * hz) / SAMPLE_RATE)
  let [last, held] = [0, 0]
  for (let i = 0; i < out.length; i++) {
    held = keep * (held + out[i] - last)
    last = out[i]
    out[i] = held
  }
}

/**
 * 잡음이 섞여 저절로 이어지지 않는 고리. `seam`초만큼 길게 그린 꼬리를 머리에 겹쳐 이음매를 지운다.
 * 겹치는 동안의 세기가 고르도록 제곱의 합이 1인 곡선으로 옮겨 간다
 */
export function createLoop(
  seconds: number,
  seam: number,
  { peakDb, lowCut = 40 }: { peakDb: number; lowCut?: number },
  draw: (long: Wave) => void,
): Wave {
  const long = createWave(seconds + seam)
  draw(long)
  return finishLoop(foldLoop(long, seconds, lowCut), peakDb)
}

/** 길게 그린 꼬리를 머리에 겹친다 */
function foldLoop(long: Wave, seconds: number, lowCut: number): Wave {
  cutLow(long, lowCut)
  const out = long.slice(0, Math.round(seconds * SAMPLE_RATE))
  const over = long.length - out.length
  for (let i = 0; i < over; i++) {
    const turn = (0.5 * Math.PI * i) / over
    out[i] = long[i] * Math.sin(turn) + long[out.length + i] * Math.cos(turn)
  }
  return out
}

/** 낮은 울림을 덜고 최고값을 맞춘 뒤 양 끝을 0에 붙여 딸깍임을 없앤다 */
export function finish(out: Wave, options: Finish): Wave {
  finishAll([out], options)
  return out
}

/** 스테레오의 끝맺음. 두 줄을 같은 배율로 다뤄 좌우의 균형을 지킨다 */
export function finishPair(left: Wave, right: Wave, options: Finish): Clip {
  finishAll([left, right], options)
  return { rate: SAMPLE_RATE, channels: [left, right] }
}

function finishAll(
  waves: readonly Wave[],
  { peakDb, drive = 0, lowCut = 40, fadeOut = 0.03 }: Finish,
): void {
  for (const out of waves) cutLow(out, lowCut)
  scaleAll(waves, 1)
  const [rise, fall] = [Math.round(0.0005 * SAMPLE_RATE), Math.round(fadeOut * SAMPLE_RATE)]
  for (const out of waves) {
    if (drive > 0) for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * drive)
    for (let i = 0; i < out.length; i++) {
      const left = out.length - 1 - i
      if (left < fall) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * left) / fall)
      if (i < rise) out[i] *= i / rise
    }
  }
  scaleAll(waves, 10 ** (peakDb / 20))
}

/** 이어 도는 소리의 끝맺음. 처음과 끝이 이어지므로 양 끝을 건드리지 않는다 */
export function finishLoop(out: Wave, peakDb: number): Wave {
  scaleTo(out, 10 ** (peakDb / 20))
  return out
}

const scaleTo = (out: Wave, peak: number): void => scaleAll([out], peak)

/** 가장 큰 값이 `peak`가 되게 모두 같은 배율로 키운다 */
function scaleAll(waves: readonly Wave[], peak: number): void {
  let top = 0
  for (const out of waves) for (const value of out) top = Math.max(top, Math.abs(value))
  if (top === 0) return
  for (const out of waves) for (let i = 0; i < out.length; i++) out[i] *= peak / top
}

export const mono = (wave: Wave): Clip => ({ rate: SAMPLE_RATE, channels: [wave] })

/** 두 줄의 평균. 한 줄이면 그대로다. 소리를 재는 데 쓴다 */
export function downmix({ channels: [left, right] }: Clip): Wave {
  return right ? left.map((value, i) => (value + right[i]) / 2) : left
}

/** `wave`를 `at`초부터 얹는다. 넘치는 끝은 버린다 */
export function mixInto(out: Wave, wave: Wave, gain = 1, at = 0): void {
  const start = Math.round(at * SAMPLE_RATE)
  const count = Math.min(wave.length, out.length - start)
  for (let i = 0; i < count; i++) out[start + i] += gain * wave[i]
}

/** 이미 그린 파형을 거른다. `hz`는 시간에 따라 움직일 수 있다 */
export function filterWave(
  out: Wave,
  { hz, q = 0.7, pass }: { hz: Curve; q?: number; pass: 'low' | 'high' | 'band' },
): void {
  const damp = 1 / q
  let [one, two, g, scale] = [0, 0, 0, 1]
  for (let i = 0; i < out.length; i++) {
    if (i % 16 === 0) {
      g = Math.tan((Math.PI * Math.min(hz(i / SAMPLE_RATE), SAMPLE_RATE * 0.45)) / SAMPLE_RATE)
      scale = 1 / (1 + g * (g + damp))
    }
    const high = (out[i] - two - (g + damp) * one) * scale
    const band = one + g * high
    const low = two + g * band
    one = band + g * high
    two = low + g * band
    out[i] = pass === 'low' ? low : pass === 'high' ? high : band * damp
  }
}

/** 부드럽게 찌그러뜨린다. `bias`를 주면 짝수 배음이 붙어 두텁다. 크기 1 안팎의 파형에 쓴다 */
export function saturate(out: Wave, drive: number, bias = 0): void {
  const [rest, top] = [Math.tanh(bias), Math.tanh(drive)]
  for (let i = 0; i < out.length; i++) out[i] = (Math.tanh(out[i] * drive + bias) - rest) / top
}

/** 쇠와 가죽이 우는 비율. 막대는 모루와 못, 판은 방패와 외피, 막은 북, 종은 종이다 */
const MODES = {
  bar: [1, 2.756, 5.404, 8.933, 13.34],
  plate: [1, 1.52, 1.94, 2.71, 3.18, 3.83, 4.66, 5.29, 6.21, 7.44, 8.6, 10.3],
  drum: [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501],
  bell: [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796, 8.215],
} as const
export type Material = keyof typeof MODES

interface Body {
  material: Material
  /** 가장 낮은 울림. 종은 이것이 음높이다 */
  hz: number
  gain: number
  /** 바탕이 60 dB 줄어드는 초 */
  decay: number
  /** 높은 울림이 얼마나 빨리 죽는가. 0이면 똑같고 1이면 비율만큼 빠르다 */
  damp?: number
  /** 높은 울림의 양 0~1. 낮을수록 천으로 싼 망치로 친 듯하다 */
  bright?: number
  /** 때린 것이 닿아 있는 초. 짧을수록 딱딱하다 */
  contact?: number
  /** 비율과 크기를 흔드는 양. 벌마다 다른 소리가 난다. 음이 정해진 소리는 0.004를 넘기지 않는다 */
  jitter?: number
  at?: number
}

/**
 * 때린 몸이 우는 소리. 짧은 잡음으로 공진기를 울리므로 `addPartials`보다 때림이 살아 있고 벌마다 다르다.
 * 맨 사인파가 삑 하고 서는 것을 막으려고 쇳소리는 이것을 먼저 쓴다
 */
export function addBody(out: Wave, rng: RngState, body: Body): void {
  const { material, hz, gain, decay, damp = 0.7, bright = 0.6 } = body
  const { contact = 0.002, jitter = 0.01, at = 0 } = body
  const burst = new Float64Array(Math.max(8, Math.round(contact * SAMPLE_RATE)))
  for (let i = 0; i < burst.length; i++) {
    burst[i] = Math.sin((Math.PI * (i + 0.5)) / burst.length) * (0.35 + nextFloat(rng))
  }
  const start = Math.round(at * SAMPLE_RATE)
  for (const ratio of MODES[material]) {
    const pitch = hz * ratio * (1 + (ratio === 1 ? 0.2 : 1) * jitter * (2 * nextFloat(rng) - 1))
    const sway = 1 + 12 * jitter * (2 * nextFloat(rng) - 1)
    if (pitch >= SAMPLE_RATE * 0.45) continue
    const size = gain * sway * (ratio <= 1 ? 1 : bright ** Math.log2(ratio + 1))
    const angle = (2 * Math.PI * pitch) / SAMPLE_RATE
    const keep = 10 ** (-3 / (decay * Math.max(ratio, 1) ** -damp * SAMPLE_RATE))
    // 잡음에 든 이 높이의 양으로 나눠 크기를 맞춘다
    let [re, im] = [0, 0]
    for (let i = 0; i < burst.length; i++) {
      re += burst[i] * Math.cos(angle * i)
      im += burst[i] * Math.sin(angle * i)
    }
    const feed = (size * Math.sin(angle)) / Math.max(Math.hypot(re, im), 0.05 * burst.length)
    const [a, b] = [2 * keep * Math.cos(angle), keep * keep]
    let [last, now] = [0, 0]
    for (let i = start; i < out.length; i++) {
      const k = i - start
      const next = a * now - b * last + (k < burst.length ? feed * burst[k] : 0)
      last = now
      now = next
      out[i] += next
    }
  }
}

/** 튕긴 쇠줄. 고리에 넣은 잡음이 돌며 스스로 어두워진다. `bright` 0~1 */
export function addPluck(
  out: Wave,
  rng: RngState,
  {
    hz,
    gain,
    decay,
    bright = 0.5,
    at = 0,
  }: Record<'hz' | 'gain' | 'decay', number> & { bright?: number; at?: number },
): void {
  // 저역 거르개가 늦추는 만큼 줄을 줄여 음을 맞춘다
  const mix = 0.5 + 0.49 * bright
  const angle = (2 * Math.PI * hz) / SAMPLE_RATE
  const late = Math.atan2((1 - mix) * Math.sin(angle), mix + (1 - mix) * Math.cos(angle)) / angle
  const span = SAMPLE_RATE / hz - late
  const whole = Math.floor(span)
  const part = span - whole
  const line = new Float64Array(whole + 2)
  let soft = 0
  let mean = 0
  for (let i = 0; i < whole; i++) {
    soft += (0.15 + 0.8 * bright) * (2 * nextFloat(rng) - 1 - soft)
    line[i] = soft
    mean += soft / whole
  }
  for (let i = 0; i < whole; i++) line[i] -= mean
  const loss = 10 ** (-3 / (decay * hz))
  let last = 0
  let write = whole
  for (let i = Math.round(at * SAMPLE_RATE); i < out.length; i++) {
    const near = line[(write - whole + line.length) % line.length]
    const far = line[(write - whole - 1 + 2 * line.length) % line.length]
    const now = near + part * (far - near)
    const next = loss * (mix * now + (1 - mix) * last)
    last = now
    line[write] = next
    write = (write + 1) % line.length
    out[i] += gain * now
  }
}

/** 켜는 줄, 풀무의 리드, 낮은 나팔. 조금씩 어긋난 톱니파 여럿을 걸러 두텁게 쌓는다 */
export function addVoices(
  out: Wave,
  rng: RngState,
  {
    hz,
    gain,
    cutoff,
    count = 3,
    cents = 9,
    hollow = 0,
    q = 0.8,
    at = 0,
  }: {
    hz: Curve
    gain: Curve
    /** 이보다 높은 배음을 덜어 낸다(Hz) */
    cutoff: Curve
    count?: number
    /** 어긋난 폭(센트) */
    cents?: number
    /** 0은 톱니파, 1은 속이 빈 네모파 */
    hollow?: number
    q?: number
    at?: number
  },
): void {
  const layer = new Float32Array(out.length - Math.round(at * SAMPLE_RATE))
  // 톱니의 꺾인 곳을 둥글려 높은 데서 접혀 돌아오는 소리를 줄인다
  const smooth = (phase: number, step: number) => {
    if (phase < step) return (phase / step) * (2 - phase / step) - 1
    if (phase > 1 - step) return ((phase - 1) / step + 1) ** 2
    return 0
  }
  const saw = (phase: number, step: number) => 2 * phase - 1 - smooth(phase, step)
  for (let k = 0; k < count; k++) {
    const off = count > 1 ? (2 * k) / (count - 1) - 1 : 0
    const bend = 2 ** ((off * cents) / 1200)
    let phase = nextFloat(rng)
    for (let i = 0; i < layer.length; i++) {
      const step = (hz(i / SAMPLE_RATE) * bend) / SAMPLE_RATE
      const other = hollow > 0 ? hollow * saw((phase + 0.5) % 1, step) : 0
      layer[i] += (saw(phase, step) - other) / count
      phase = (phase + step) % 1
    }
  }
  filterWave(layer, { hz: cutoff, q, pass: 'low' })
  for (let i = 0; i < layer.length; i++) layer[i] *= gain(i / SAMPLE_RATE)
  mixInto(out, layer, 1, at)
}

/**
 * 한 줄을 두 줄로 넓힌다. 다르게 흩은 결을 왼쪽에는 더하고 오른쪽에는 빼므로 둘을 합치면 처음과 같다.
 * 250 Hz 아래는 가운데에 둔다. `width` 0~1
 */
export function widen(wave: Wave, rng: RngState, width = 0.5): [Wave, Wave] {
  const side = createWave(wave.length / SAMPLE_RATE)
  for (let k = 0; k < 12; k++) {
    const late = Math.round((0.002 + 0.016 * nextFloat(rng)) * SAMPLE_RATE)
    const sign = nextFloat(rng) < 0.5 ? -1 : 1
    for (let i = late; i < wave.length; i++) side[i] += sign * wave[i - late]
  }
  filterWave(side, { hz: () => 250, pass: 'high' })
  const share = width / Math.sqrt(12)
  return [
    wave.map((value, i) => value + share * side[i]),
    wave.map((value, i) => value - share * side[i]),
  ]
}

/** 스테레오 고리. 두 줄을 따로 그리고 `createLoop`과 같은 방법으로 이음매를 지운다 */
export function createLoopPair(
  seconds: number,
  seam: number,
  { peakDb, lowCut = 40 }: { peakDb: number; lowCut?: number },
  draw: (left: Wave, right: Wave) => void,
): Clip {
  const longs = [createWave(seconds + seam), createWave(seconds + seam)] as const
  draw(...longs)
  const side = (long: Wave) => foldLoop(long, seconds, lowCut)
  const channels = [side(longs[0]), side(longs[1])] as const
  scaleAll(channels, 10 ** (peakDb / 20))
  return { rate: SAMPLE_RATE, channels }
}

/** 샘플 속도를 반으로 줄인다. 10 kHz 위가 사라진다. 고리면 `isLoop`을 켜 이음매 너머까지 본다 */
export function halfRate(clip: Clip, isLoop = false): Clip {
  const reach = 23
  const taps = Array.from({ length: 2 * reach + 1 }, (_, i) => {
    const x = i - reach
    const cut = 10_500 / clip.rate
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
  return {
    ...clip,
    rate: clip.rate / 2,
    channels: right ? [half(left), half(right)] : [half(left)],
  }
}
