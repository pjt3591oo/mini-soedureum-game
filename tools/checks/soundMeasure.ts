// 합성한 파형을 잰다(06의 15절). 듣기 좋은지는 재지 못한다.

export interface SoundMeasure {
  ms: number
  peakDb: number
  /** 전체의 실효값 */
  rmsDb: number
  /** 가장 센 50 ms의 실효값. 체감 크기에 가깝다 */
  loudDb: number
  /** 첫 값과 끝 값 가운데 큰 것. 크면 딸깍인다 */
  edge: number
  /** 에너지의 무게 중심 */
  centroidHz: number
  /** 대역 안에 든 에너지의 비율 0~1 */
  inBand: number
  finite: boolean
}

const db = (value: number) => 20 * Math.log10(Math.max(value, 1e-9))

export function measureSound(
  samples: Float32Array,
  rate: number,
  [low, high]: readonly [number, number],
): SoundMeasure {
  let [peak, energy, finite] = [0, 0, true]
  for (const value of samples) {
    peak = Math.max(peak, Math.abs(value))
    energy += value * value
    finite &&= Number.isFinite(value)
  }
  const span = Math.min(samples.length, Math.round(0.05 * rate))
  let [held, loudest] = [0, 0]
  for (let i = 0; i < samples.length; i++) {
    held += samples[i] ** 2 - (i >= span ? samples[i - span] ** 2 : 0)
    loudest = Math.max(loudest, held)
  }
  const power = powerSpectrum(samples)
  const binHz = rate / (2 * power.length)
  let [sum, weighted, inside] = [0, 0, 0]
  for (let i = 0; i < power.length; i++) {
    const hz = i * binHz
    sum += power[i]
    weighted += power[i] * hz
    if (hz >= low && hz <= high) inside += power[i]
  }
  return {
    ms: (1000 * samples.length) / rate,
    peakDb: db(peak),
    rmsDb: db(Math.sqrt(energy / samples.length)),
    loudDb: db(Math.sqrt(loudest / span)),
    edge: Math.max(Math.abs(samples[0]), Math.abs(samples[samples.length - 1])),
    centroidHz: weighted / sum,
    inBand: inside / sum,
    finite,
  }
}

/**
 * 파형 안쪽의 뚝 끊김. 걸음 하나가 앞뒤 2 ms의 가장 큰 걸음보다 몇 배인지의 최대다.
 * 이어진 소리와 잡음은 1에서 크게 벗어나지 않고, 도중에 값이 건너뛰면 치솟는다. 들리지 않는 걸음은 넘긴다
 */
export function measureSnap(samples: Float32Array, rate: number, audible = 0.02): number {
  const span = Math.round(0.002 * rate)
  const step = (i: number) => Math.abs(samples[i] - samples[i - 1])
  let worst = 0
  for (let i = 1; i < samples.length; i++) {
    const own = step(i)
    if (own < audible) continue
    let around = 1e-4
    const last = Math.min(i + span, samples.length - 1)
    for (let k = Math.max(i - span, 1); k <= last; k++) {
      if (k !== i) around = Math.max(around, step(k))
      if (around >= own) break
    }
    worst = Math.max(worst, own / around)
  }
  return worst
}

/** 가장 센 50 ms의 실효값(dB). `weigh`는 높이마다 세기에 곱하는 몫이다 */
export function measureLoudest(
  samples: Float32Array,
  rate: number,
  weigh: (hz: number) => number,
): number {
  const span = Math.round(0.05 * rate)
  let loudest = 0
  for (let from = 0; from < Math.max(1, samples.length - span / 2); from += Math.round(span / 4)) {
    const part = samples.slice(from, from + span)
    const power = powerSpectrum(part)
    const size = 2 * power.length
    const sum = power.reduce((all, value, i) => all + value * weigh((i * rate) / size), 0)
    loudest = Math.max(loudest, (2 * sum) / size / span)
  }
  return db(Math.sqrt(loudest))
}

/** 귀의 감도(A 가중). 낮은 힘만으로 잰 크기가 커지는 것을 걸러 낸다 */
export function heardBy(hz: number): number {
  const q = hz * hz
  const top = 12194 ** 2 * q * q
  const under = (q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)
  return (1.2589 * (top / under)) ** 2
}

/** 길이를 2의 거듭제곱으로 채운 FFT의 세기. 0 Hz부터 절반까지다 */
function powerSpectrum(samples: Float32Array): Float64Array {
  const size = 2 ** Math.ceil(Math.log2(samples.length))
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  const bits = Math.log2(size)
  for (let i = 0; i < samples.length; i++) {
    let flipped = 0
    for (let bit = 0; bit < bits; bit++) flipped |= ((i >> bit) & 1) << (bits - 1 - bit)
    re[flipped] = samples[i]
  }
  for (let half = 1; half < size; half *= 2) {
    for (let k = 0; k < half; k++) {
      const angle = (-Math.PI * k) / half
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      for (let i = k; i < size; i += 2 * half) {
        const j = i + half
        const [x, y] = [re[j] * c - im[j] * s, re[j] * s + im[j] * c]
        re[j] = re[i] - x
        im[j] = im[i] - y
        re[i] += x
        im[i] += y
      }
    }
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2)
}
