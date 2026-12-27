// 합성한 큐가 02의 15.2절 범위 안인지 본다(06의 15.3절). 듣기 좋은지는 사람이 판정한다.
import { describe, expect, test } from 'vitest'
import { renderCue } from '../../src/audio/synth/cues.ts'
import { downmix } from '../../src/audio/synth/dsp.ts'
import {
  type CueVariant,
  cueVariants,
  SOUND_CUES,
  takeKey,
  variantKey,
} from '../../src/data/soundCues.ts'
import type { HeadId } from '../../src/shared/ids.ts'
import { heardBy, measureLoudest, measureSnap, measureSound } from './soundMeasure.ts'

const HEADS: readonly HeadId[] = ['head.broad', 'head.pick', 'head.twin']
const variants = [
  ...new Map(HEADS.flatMap(cueVariants).map((each) => [variantKey(each), each])).values(),
]
const sounds = variants.map((variant) => {
  const clip = renderCue(variant)
  const samples = downmix(clip)
  const measure = measureSound(samples, clip.rate, SOUND_CUES[variant.cue].bandHz)
  const { channels, rate } = clip
  return { variant, key: variantKey(variant), samples, rate, measure, channels }
})
type Sound = (typeof sounds)[number]
/** 둘째 벌부터. 크기와 길이는 첫 벌과 같은 범위여야 한다 */
const others = cueVariants('head.broad').flatMap((variant) =>
  Array.from({ length: SOUND_CUES[variant.cue].takes - 1 }, (_, i) => {
    const { channels, rate } = renderCue(variant, i + 1)
    const samples = downmix({ channels, rate })
    const measure = measureSound(samples, rate, SOUND_CUES[variant.cue].bandHz)
    return { variant, key: takeKey(variant, i + 1), samples, rate, measure, channels }
  }),
)
/** 효과음 버퍼의 상한(MB) */
const MEMORY_LIMIT = 60
const failing = (check: (sound: Sound) => boolean) =>
  sounds.filter((sound) => !check(sound)).map(({ key }) => key)
const within = (value: number, [min, max]: readonly [number, number], slack: number) =>
  value >= min - slack && value <= max + slack
/** 앞뒤보다 이만큼 큰 걸음부터 끊김으로 본다 */
const SNAP_LIMIT = 3
const measureOf = (variant: CueVariant) => {
  const clip = renderCue(variant)
  return measureSound(downmix(clip), clip.rate, SOUND_CUES[variant.cue].bandHz)
}

test('큐는 40개 이하이고 파형의 이름이 겹치지 않는다', () => {
  expect(Object.keys(SOUND_CUES).length).toBeLessThanOrEqual(40)
  const keys = cueVariants('head.broad').map(variantKey)
  expect(new Set(keys).size).toBe(keys.length)
  expect(new Set(variants.map(({ cue }) => cue)).size).toBe(Object.keys(SOUND_CUES).length)
})

test('메머리 하나의 버퍼가 상한 안이다', () => {
  const own = new Set(cueVariants('head.broad').map(variantKey))
  const bytes = [...sounds.filter(({ key }) => own.has(key)), ...others]
    .flatMap(({ channels }) => channels)
    .reduce((sum, wave) => sum + wave.byteLength, 0)
  expect(bytes / 1e6).toBeLessThan(MEMORY_LIMIT)
})

test('둘째 벌부터도 길이, 크기, 대역이 범위 안이고 앞의 벌과 파형이 다르다', () => {
  const bad = others.filter(({ variant, measure }) => {
    const { ms, peakDb } = SOUND_CUES[variant.cue]
    const isFit = within(measure.ms, ms, 0.1) && within(measure.peakDb, peakDb, 0.01)
    return !(isFit && measure.finite && measure.edge < 1e-4 && measure.inBand >= 0.8)
  })
  expect(bad.map(({ key }) => key)).toEqual([])
  const firsts = new Map(sounds.map((each) => [each.key, each]))
  const same = others.filter(({ variant, samples }) => {
    const first = firsts.get(variantKey(variant))
    return first && Buffer.from(first.samples.buffer).equals(Buffer.from(samples.buffer))
  })
  expect(same.map(({ key }) => key)).toEqual([])
})

describe('모든 파형', () => {
  test('수가 아닌 값이 없다', () => {
    expect(failing(({ measure }) => measure.finite)).toEqual([])
  })
  test('길이가 범위 안이다', () => {
    expect(
      failing(({ measure, variant }) => within(measure.ms, SOUND_CUES[variant.cue].ms, 0.1)),
    ).toEqual([])
  })
  test('최고값이 범위 안이다', () => {
    expect(
      failing(({ measure, variant }) =>
        within(measure.peakDb, SOUND_CUES[variant.cue].peakDb, 0.01),
      ),
    ).toEqual([])
  })
  test('에너지의 80% 이상이 대역 안에 있다', () => {
    expect(failing(({ measure }) => measure.inBand >= 0.8)).toEqual([])
  })
  test('처음과 끝이 0에 닿아 딸깍이지 않는다', () => {
    expect(
      failing(({ measure, variant }) => SOUND_CUES[variant.cue].loop || measure.edge < 1e-4),
    ).toEqual([])
  })
  test('이어 도는 소리는 이음매의 걸음이 안쪽의 걸음보다 크지 않다', () => {
    // 좌우를 합치면 한쪽의 끊김이 가려진다. 줄마다 본다
    const smooth = ({ channels, variant }: Sound) =>
      !SOUND_CUES[variant.cue].loop ||
      channels.every((wave) => {
        // 고리는 수십만 칸이라 펼쳐 넘기지 못한다
        let most = 0
        for (let i = 1; i < wave.length; i++) most = Math.max(most, Math.abs(wave[i] - wave[i - 1]))
        return Math.abs(wave[0] - wave[wave.length - 1]) <= most
      })
    expect(failing(smooth)).toEqual([])
  })
  test('도중에 뚝 끊기거나 건너뛰지 않는다', () => {
    expect(failing(({ samples, rate }) => measureSnap(samples, rate) < SNAP_LIMIT)).toEqual([])
    // 재는 것이 정말 끊김을 잡는지 본다
    const tone = Float32Array.from({ length: 4800 }, (_, i) => 0.3 * Math.sin(i / 20))
    expect(measureSnap(tone, 48_000)).toBeLessThan(SNAP_LIMIT)
    expect(measureSnap(tone.fill(0, 2400), 48_000)).toBeGreaterThan(SNAP_LIMIT)
  })
  test('같은 변주는 언제나 같은 파형이다', () => {
    const same = ({ variant, samples }: Sound) =>
      variant.cue === 'cue.lightHit' ||
      Buffer.from(downmix(renderCue(variant)).buffer).equals(Buffer.from(samples.buffer))
    expect(failing(same)).toEqual([])
  })
})

describe('성격', () => {
  const bands = ['black', 'red', 'yellow', 'white'] as const
  const rising = (values: readonly number[]) =>
    values.every((value, i) => i === 0 || value > values[i - 1])

  test.each(HEADS)('%s 의 타격음은 열기가 오를수록 길고 크고 밝다', (head) => {
    for (const note of [0, 5]) {
      const each = bands.map((band) =>
        measureOf({ cue: 'cue.lightHit', note, band, head, critical: false, take: 0 }),
      )
      expect(rising(each.map(({ ms }) => ms))).toBe(true)
      expect(rising(each.map(({ loudDb }) => loudDb))).toBe(true)
      expect(rising(each.map(({ centroidHz }) => centroidHz))).toBe(true)
    }
  })

  test('강공격은 약공격보다 낮고 길고 크다', () => {
    for (const band of bands) {
      const heavy = measureOf({ cue: 'cue.heavyHit', note: 0, band })
      const light = measureOf({
        ...{ cue: 'cue.lightHit', note: 0, band, head: 'head.broad' },
        ...{ critical: false, take: 0 },
      })
      expect(heavy.centroidHz).toBeLessThan(light.centroidHz)
      expect(heavy.ms).toBeGreaterThan(2 * light.ms)
      expect(heavy.loudDb).toBeGreaterThan(light.loudDb)
    }
  })

  test('강공격은 같은 음과 열색의 약공격보다 귀의 감도로도 크다', () => {
    const loudest = (variant: CueVariant, weigh: (hz: number) => number) => {
      const clip = renderCue(variant)
      return measureLoudest(downmix(clip), clip.rate, weigh)
    }
    for (const band of bands) {
      const gaps = [0, 1, 2, 3, 4, 5].map((note) => {
        const heavy: CueVariant = { cue: 'cue.heavyHit', note, band }
        const light: CueVariant = {
          ...{ cue: 'cue.lightHit', note, band, head: 'head.broad' },
          ...{ critical: false, take: 0 },
        }
        return [heardBy, () => 1].map((weigh) => loudest(heavy, weigh) - loudest(light, weigh))
      })
      const mean = (i: number) => gaps.reduce((sum, gap) => sum + (gap[i] ?? 0), 0) / gaps.length
      expect(mean(0), band).toBeGreaterThan(2)
      expect(mean(1), band).toBeGreaterThan(3)
      expect(Math.min(...gaps.flat()), band).toBeGreaterThan(1)
    }
  })

  test('완전 담금의 쿵은 보통의 3단계 담금보다 약하지 않다', () => {
    const force = (medium: 'water' | 'oil' | 'ash', perfect: boolean) => {
      const clip = renderCue({ cue: 'cue.quench', stage: 3, medium, perfect })
      const low = (hz: number) => (hz >= 45 && hz < 120 ? 1 : 0)
      return measureLoudest(downmix(clip), clip.rate, low)
    }
    for (const medium of ['water', 'oil', 'ash'] as const) {
      expect(force(medium, true), medium).toBeGreaterThan(force(medium, false) - 0.5)
    }
  })

  test('담금은 단계마다 커지고 완전 담금이 모든 소리 가운데 가장 크다', () => {
    for (const medium of ['water', 'oil', 'ash'] as const) {
      const stages = ([1, 2, 3] as const).map((stage) =>
        measureOf({ cue: 'cue.quench', stage, medium, perfect: false }),
      )
      const perfect = measureOf({ cue: 'cue.quench', stage: 3, medium, perfect: true })
      expect(rising([...stages, perfect].map(({ loudDb }) => loudDb))).toBe(true)
      const rest = sounds.filter(({ variant }) => variant.cue !== 'cue.quench')
      const loudest = Math.max(...rest.map(({ measure }) => measure.loudDb))
      expect(stages[0].loudDb).toBeGreaterThan(loudest - 3)
      expect(stages[2].loudDb).toBeGreaterThan(loudest)
    }
  })
})
