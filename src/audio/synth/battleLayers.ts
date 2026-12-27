// 전투 큐가 함께 쓰는 겹(06의 15.1절). 때림, 낮은 힘, 부스러기, 고르지 않은 떨림.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import {
  addBody,
  addNoise,
  addSweep,
  type Clip,
  type Curve,
  createWave,
  filterWave,
  finishPair,
  glide,
  type Material,
  mixInto,
  SAMPLE_RATE,
  saturate,
  struck,
  type Wave,
} from './dsp.ts'

export const between = (rng: RngState, low: number, high: number) =>
  low + (high - low) * nextFloat(rng)

/** 비율로 흔든다. 0.1이면 앞뒤로 10%다 */
export const about = (rng: RngState, value: number, share: number) =>
  value * between(rng, 1 - share, 1 + share)

/** 때림. 닿는 순간의 잡음이 짧게 터지며 어두워진다 */
export function addStrike(
  out: Wave,
  rng: RngState,
  { hz, gain, ms, at = 0 }: { hz: number; gain: number; ms: number; at?: number },
): void {
  const grit = createWave((3 * ms) / 1000)
  addNoise(grit, rng, {
    hz: glide(hz, hz * 0.45, ms / 1000),
    gain: struck(0.0004, (2.2 * ms) / 1000),
    q: 0.8,
    pass: 'band',
  })
  mixInto(out, grit, gain, at)
}

/**
 * 낮은 힘. 먼저 고르게 눌러 두 배, 세 배의 윗결을 만들고 그다음에 여닫는다.
 * 여려질 때도 윗결이 같은 몫으로 남아 작은 스피커에서도 무게가 끝까지 들린다. `hold`초 동안 버틴 뒤 잦아든다
 */
export function addForce(
  out: Wave,
  {
    from,
    to,
    gain,
    decay,
    drive = 2.6,
    hold = 0,
    at = 0,
  }: Record<'from' | 'to' | 'gain' | 'decay', number> & {
    drive?: number
    hold?: number
    at?: number
  },
): void {
  const low = createWave(Math.min(hold + 1.1 * decay, out.length / SAMPLE_RATE - at))
  addSweep(low, { hz: glide(from, to, 0.25 * decay + 0.5 * hold), gain: () => 1 })
  saturate(low, drive, 0.5)
  // 비대칭이 남긴 치우침과 거친 윗결을 던다
  filterWave(low, { hz: () => 30, pass: 'high' })
  filterWave(low, { hz: () => 5 * from, pass: 'low' })
  const fall = struck(0.0015, decay)
  for (let i = 0; i < low.length; i++) {
    const t = i / SAMPLE_RATE
    low[i] *= t < hold ? Math.min(1, t / 0.0015) : fall(t - hold + 0.0015)
  }
  mixInto(out, low, gain, at)
}

/**
 * 병렬 눌림. 여린 데를 끌어올린 어두운 사본을 원래 것에 얹는다. 최고값은 그대로 두고 몸통과 꼬리가 두꺼워진다.
 * 여러 줄이면 함께 눌러 좌우의 균형을 지킨다. `amount`는 사본의 크기, `hz` 위는 사본에 넣지 않는다
 */
export function thicken(waves: readonly Wave[], amount: number, hz = 700): void {
  const size = waves[0].length
  const level = new Float32Array(size)
  for (const wave of waves)
    for (let i = 0; i < size; i++) level[i] = Math.max(level[i], Math.abs(wave[i]))
  // 앞뒤로 훑어 때림보다 먼저 닫힌다. 눌린 사본이 튀지 않는다
  const [open, shut] = [Math.exp(-1 / (0.07 * SAMPLE_RATE)), Math.exp(-1 / (0.003 * SAMPLE_RATE))]
  for (let i = 1; i < size; i++) level[i] = Math.max(level[i], open * level[i - 1])
  for (let i = size - 2; i >= 0; i--) level[i] = Math.max(level[i], shut * level[i + 1])
  const top = level.reduce((most, value) => Math.max(most, value), 1e-9)
  for (const wave of waves) {
    const dark = wave.map((value, i) => value / Math.max(level[i] / top, 0.12) ** 0.7)
    filterWave(dark, { hz: () => hz, pass: 'low' })
    mixInto(wave, dark, amount)
  }
}

/** 낮은 힘이 제 할 일을 하고 비킨다. 뒤의 타격과 음악의 큰북에 자리를 내주고 종의 울림만 남긴다 */
export function clearLow(waves: readonly Wave[], from: number, seconds = 0.3): void {
  const rise = glide(28, 125, seconds)
  for (const wave of waves)
    filterWave(wave, { hz: (t) => rise(Math.max(0, t - from)), pass: 'high' })
}

interface Debris {
  count: number
  /** 떨어지기 시작하고 흩어지는 때(초) */
  from: number
  spread: number
  hz: number
  gain: number
  decay: number
  material?: Material
  bright?: number
}

/** 크기와 간격이 고르지 않은 조각들. 처음에 몰리고 뒤로 갈수록 드물고 작다. 여러 줄이면 저마다 자리가 다르다 */
export function addDebris(outs: readonly Wave[], rng: RngState, debris: Debris): void {
  const { count, from, spread, hz, gain, decay, material = 'plate', bright = 0.55 } = debris
  for (let i = 0; i < count; i++) {
    const late = nextFloat(rng) ** 1.8
    const size = between(rng, 0.25, 1) ** 1.5
    const long = decay * between(rng, 0.5, 1.4)
    const piece = createWave(1.1 * long)
    // 큰 조각이 낮다
    const pitch = hz * 2 ** (between(rng, -0.4, 1.1) - 0.8 * size)
    addBody(piece, rng, {
      ...{ material, bright, gain: size, decay: long, jitter: 0.03 },
      hz: pitch,
      contact: between(rng, 0.0006, 0.002),
    })
    // 작은 조각에는 낮은 힘이 없다
    filterWave(piece, { hz: () => 0.7 * pitch, pass: 'high' })
    scatter(outs, rng, piece, gain * (1 - 0.75 * late), from + spread * late)
  }
}

/** 튀는 불티나 식는 재. 아주 짧은 잡음 알갱이다 */
export function addSparks(
  outs: readonly Wave[],
  rng: RngState,
  {
    count,
    from,
    spread,
    hz,
    gain,
    ms = 3,
  }: Record<'count' | 'from' | 'spread' | 'hz' | 'gain', number> & { ms?: number },
): void {
  for (let i = 0; i < count; i++) {
    const late = nextFloat(rng) ** 1.5
    const grain = createWave(0.004 * ms)
    addStrike(grain, rng, {
      hz: hz * 2 ** between(rng, -0.6, 0.5),
      gain: between(rng, 0.2, 1) ** 2,
      ms: ms * between(rng, 0.4, 1.3),
    })
    scatter(outs, rng, grain, gain * (1 - 0.5 * late), from + spread * late)
  }
}

/** 조각 하나를 줄마다 다른 크기로 놓는다. 세기의 합은 어느 자리나 같다 */
function scatter(outs: readonly Wave[], rng: RngState, piece: Wave, gain: number, at: number) {
  if (outs.length === 1) mixInto(outs[0], piece, gain, at)
  else placeAt(outs, piece, between(rng, -0.85, 0.85), gain, at)
}

/** `side` -1은 왼쪽 끝, 1은 오른쪽 끝 */
export function placeAt(
  [left, right]: readonly Wave[],
  piece: Wave,
  side: number,
  gain = 1,
  at = 0,
): void {
  const turn = (0.25 + 0.25 * side) * Math.PI
  mixInto(left, piece, gain * Math.SQRT2 * Math.cos(turn), at)
  mixInto(right, piece, gain * Math.SQRT2 * Math.sin(turn), at)
}

/** 고르지 않은 떨림. 1초에 `rate`번 새 값으로 미끄러진다. 값은 1 - depth에서 1 사이다 */
export function waver(rng: RngState, seconds: number, rate: number, depth: number): Curve {
  const knots = Array.from(
    { length: Math.ceil(seconds * rate) + 2 },
    () => 1 - depth * nextFloat(rng),
  )
  return (t) => {
    const spot = Math.max(0, Math.min(t * rate, knots.length - 1.001))
    const i = Math.floor(spot)
    const part = spot - i
    return knots[i] + (knots[i + 1] - knots[i]) * part * part * (3 - 2 * part)
  }
}

/** 우그러지는 쇠. 판의 울림들이 저마다 어긋나 처진다 */
export function addDent(
  out: Wave,
  rng: RngState,
  {
    hz,
    drop,
    fall,
    gain,
    decay,
    at = 0,
  }: Record<'hz' | 'drop' | 'fall' | 'gain' | 'decay', number> & { at?: number },
): void {
  for (const [ratio, size] of [
    [1, 1],
    [1.52, 0.7],
    [1.94, 0.5],
    [2.71, 0.45],
    [3.83, 0.25],
  ]) {
    const from = about(rng, hz * ratio, 0.05)
    const ring = struck(0.001, decay / Math.sqrt(ratio))
    addSweep(out, {
      hz: glide(from, from * about(rng, drop, 0.12), fall * between(rng, 0.7, 1.4)),
      gain: (t) => gain * size * ring(t),
      edge: 0.5,
      at,
    })
  }
}

/** 가운데의 몸과 좌우의 결을 합쳐 스테레오로 끝맺는다. `press`는 병렬 눌림의 양, `lowUntil`은 낮은 힘이 비키기 시작하는 초다 */
export function finishAround(
  [coreLeft, coreRight]: readonly [Wave, Wave],
  [left, right]: readonly [Wave, Wave],
  {
    press = 0,
    lowUntil,
    ...options
  }: Parameters<typeof finishPair>[2] & { press?: number; lowUntil?: number },
): Clip {
  mixInto(left, coreLeft)
  mixInto(right, coreRight)
  if (press > 0) thicken([left, right], press)
  if (lowUntil !== undefined) clearLow([left, right], lowUntil)
  return finishPair(left, right, options)
}
