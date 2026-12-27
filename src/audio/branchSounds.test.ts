import { expect, test } from 'vitest'
import { BRANCH_C } from '../data/branches.ts'
import { SET_IDS, SETS } from '../data/sets.ts'
import { playVariants, variantKey } from '../data/soundCues.ts'
import type { SkillId } from '../shared/ids.ts'
import { JOB_IDS, jobOfSkill } from '../shared/jobs.ts'
import { createRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { branchSounds, SET_DROP, setSound } from './branchSounds.ts'
import { createCueMap } from './cueMap.ts'

const SKILLS = Object.keys(BRANCH_C).map((name) => `skill.${name}` as SkillId)
type Fired = Extract<SimEvent, { type: 'branchFired' }>
const fired = (skill: Fired['skill'], step: number, tick = 10): Fired => ({
  ...{ type: 'branchFired', tick, skill, step, x: 0, z: 0, facing: 0, heated: false, count: 5 },
  shape: { kind: 'circle', radius: 3 },
})
const view = {
  player: { x: 0, z: 0, head: 'head.broad', band: 'black', motion: 'idle' },
  run: { job: 'job.quencher' },
} as unknown as SimView
const isMade = (job: (typeof JOB_IDS)[number]) => {
  const made = new Set(playVariants('head.broad', job).map(variantKey))
  return (sounds: ReturnType<typeof branchSounds>) =>
    sounds.every(({ variant }) => made.has(variantKey(variant)))
}

test('셋째 갈래와 벌이 빌리는 소리는 그 직업이 이미 만들어 둔 파형이다', () => {
  for (const job of JOB_IDS) {
    const ready = isMade(job)
    for (const skill of SKILLS) {
      const owner = jobOfSkill(skill)
      if (owner && owner !== job) continue
      for (const step of [0, 1, 2, 3]) {
        expect(ready(branchSounds(fired(skill, step))), `${job} ${skill} ${step}`).toBe(true)
      }
    }
    for (const set of SET_IDS) {
      if (SETS[set].job && SETS[set].job !== job) continue
      for (const pieces of [2, 4] as const) {
        expect(ready([setSound({ set, pieces })]), `${job} ${set}`).toBe(true)
      }
    }
    expect(ready([...SET_DROP])).toBe(true)
  }
})

test('잇달아 터지는 조각은 틈을 두고 울린다', () => {
  const map = createCueMap(createRng(1))
  const heard = (tick: number) =>
    map.read([fired('skill.quenchSplash', 1, tick), fired('skill.quenchSplash', 1, tick)], view)
      .plays.length
  expect([heard(10), heard(12), heard(20)]).toEqual([1, 0, 1])
})

test('걸러 보기에 걸린 것은 소리가 없고 벌은 이름쇠보다 무겁다', () => {
  const map = createCueMap(createRng(1))
  const drop = (tick: number, more: object) =>
    map.read(
      [
        {
          ...{ type: 'lootDropped', tick, x: 0, z: 0, drop: { index: 0, gen: 1 } },
          ...{ tier: 'quenchSteel', ...more },
        } as SimEvent,
      ],
      view,
    ).plays
  expect(drop(1, { hidden: true })).toEqual([])
  const [first] = drop(2, { set: 'set.liveEmber' }).map(({ variant, rate }) => ({ variant, rate }))
  const [named] = drop(3, { tier: 'named' })
  expect(first.variant).toEqual(named.variant)
  expect(first.rate).toBeLessThan(named.rate)
})
