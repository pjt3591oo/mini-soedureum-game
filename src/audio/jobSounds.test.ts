// 직업마다의 타격음과 고유 스킬의 소리(02의 15절). 재는 법과 상한은 tools/checks/soundCues.test.ts와 같다.
import { describe, expect, test } from 'vitest'
import { measureSnap, measureSound } from '../../tools/checks/soundMeasure.ts'
import { FLURRY } from '../data/jobSkills.ts'
import { jobVariants, playVariants, SOUND_CUES, variantKey } from '../data/soundCues.ts'
import { JOB_IDS, JOB_SKILLS, type JobId } from '../shared/jobs.ts'
import { createRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createCueMap } from './cueMap.ts'
import { renderCue } from './synth/cues.ts'
import { downmix } from './synth/dsp.ts'

const at = { x: 0, z: 0 }
const viewOf = (job: JobId) =>
  ({
    player: { ...at, band: 'black', head: 'head.broad' },
    run: { job },
  }) as unknown as SimView
const newMap = () => createCueMap(createRng(1))
const event = (type: string, tick: number, more: object) =>
  ({ type, tick, ...at, facing: 0, ...more }) as unknown as SimEvent
const keysOf = (events: readonly SimEvent[], job: JobId, map = newMap()) =>
  map.read(events, viewOf(job)).plays.map(({ variant }) => variantKey(variant))
const JOB_SKILL_IDS = JOB_IDS.flatMap((job) => JOB_SKILLS[job])
const madeFor = (job: JobId) => new Set(playVariants('head.broad', job).map(variantKey))
const ring = (radius: number) => ({ shape: { kind: 'circle', radius } })

test('직업마다 휘두름, 약공격, 강공격의 소리가 다르고 모두 미리 만든다', () => {
  const each = JOB_IDS.map((job) => [
    ...(['light', 'heavy'] as const).flatMap((kind) => [
      ...keysOf([event('swingStarted', 1, { kind, step: 0, hitTicks: 9 })], job),
      ...keysOf([event('hitLanded', 1, { source: kind, critical: false })], job),
    ]),
  ])
  for (const [i, keys] of each.entries()) {
    expect(keys).toHaveLength(4)
    const made = madeFor(JOB_IDS[i])
    for (const key of keys) expect(made.has(key), key).toBe(true)
  }
  // 벌의 번호는 빼고 견준다
  for (let i = 0; i < 4; i++) {
    expect(new Set(each.map((keys) => keys[i])).size).toBe(JOB_IDS.length)
  }
})

describe('고유 스킬', () => {
  const cast = (skill: string, ticks: readonly number[], radius = 4, heated = false) => {
    const map = newMap()
    const used = event('skillUsed', 0, { skill, heated })
    return [
      ...keysOf([used], 'job.quencher', map),
      ...ticks.flatMap((tick) =>
        keysOf([event('skillStruck', tick, { skill, ...ring(radius) })], 'job.quencher', map),
      ),
    ]
  }

  test('열둘이 저마다 다른 소리로 울리고 달군 형이 갈린다', () => {
    const plain = JOB_SKILL_IDS.map((skill) => cast(skill, [10])[0])
    const heated = JOB_SKILL_IDS.map((skill) => cast(skill, [10], 4, true)[0])
    expect(new Set([...plain, ...heated]).size).toBe(2 * JOB_SKILL_IDS.length)
    for (const [i, skill] of JOB_SKILL_IDS.entries()) {
      const job = JOB_IDS.find((each) => JOB_SKILLS[each].includes(skill)) as JobId
      for (const key of [plain[i], heated[i]]) expect(madeFor(job).has(key), key).toBe(true)
    }
  })

  test('잇달아 터지는 것은 틈을 두고 울린다', () => {
    const every = Array.from({ length: 30 }, (_, i) => 10 + i)
    expect(cast('skill.emberRain', every, 2).length).toBeLessThanOrEqual(5)
    expect(cast('skill.edgeFlurry', every, 2).length).toBeLessThanOrEqual(9)
  })

  test('마지막 벼림은 틈과 상관없이 제 소리를 낸다', () => {
    const keys = cast('skill.edgeFlurry', [10, 18], FLURRY.last.radius)
    expect(keys[1]).toContain('lastCut')
  })
})

test('직업의 파형이 큐의 길이, 최고값, 대역 안이고 끊기지 않는다', () => {
  const bad = JOB_IDS.flatMap(jobVariants).flatMap((variant) => {
    const { takes, ms, peakDb, bandHz } = SOUND_CUES[variant.cue]
    return Array.from({ length: takes }, (_, take) => {
      const clip = renderCue(variant, take)
      const wave = downmix(clip)
      const seen = measureSound(wave, clip.rate, bandHz)
      const isFit =
        seen.finite &&
        seen.ms >= ms[0] - 0.1 &&
        seen.ms <= ms[1] + 0.1 &&
        seen.peakDb >= peakDb[0] - 0.01 &&
        seen.peakDb <= peakDb[1] + 0.01 &&
        seen.inBand >= 0.8 &&
        seen.edge < 1e-4 &&
        measureSnap(wave, clip.rate) < 3
      return isFit ? [] : [variantKey(variant)]
    }).flat()
  })
  expect(bad).toEqual([])
})

test('어느 직업으로 놀아도 버퍼가 60 MB 안이다', () => {
  const sizes = new Map<string, number>()
  const sizeOf = (variant: Parameters<typeof renderCue>[0]) => {
    const key = variantKey(variant)
    const known = sizes.get(key)
    if (known !== undefined) return known
    // 벌마다 길이가 같다
    const { channels } = renderCue(variant)
    const bytes = channels.reduce((sum, wave) => sum + wave.byteLength, 0)
    sizes.set(key, bytes * SOUND_CUES[variant.cue].takes)
    return bytes * SOUND_CUES[variant.cue].takes
  }
  for (const job of JOB_IDS) {
    const bytes = playVariants('head.broad', job).reduce((sum, each) => sum + sizeOf(each), 0)
    expect(bytes / 1e6, job).toBeLessThan(60)
  }
})
