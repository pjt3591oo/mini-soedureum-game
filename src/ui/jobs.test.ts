import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ksx1001Syllables } from '../../tools/checks/titleGlyphs.ts'
import {
  EMBER_RAIN,
  FIRE_WALL,
  FLURRY,
  JOB_SKILL_DEFS,
  LEAP,
  PULL,
  STEAM,
  WHIRL,
} from '../data/jobSkills.ts'
import { JOBS } from '../data/jobs.ts'
import type { HeadId } from '../shared/ids.ts'
import { JOB_IDS, JOB_SKILLS, type JobId, type JobSkillId } from '../shared/jobs.ts'
import { JOB_STRINGS } from './jobStrings.ko.ts'
import { headArt, headEffect, headName, jobOf } from './jobs.tsx'
import { say } from './pondStrings.ko.ts'

const HEADS: readonly HeadId[] = ['head.broad', 'head.pick', 'head.twin']
const TIERS = ['blackIron', 'redCopper', 'brass', 'quenchSteel']
const baked = (id: string) => existsSync(new URL(`./art/${id}.webp`, import.meta.url))

test('직업마다 초상, 문장, 고유 스킬, 무기의 그림이 있다', () => {
  const wanted = JOB_IDS.flatMap((job) => [
    `portrait.${job}`,
    `emblem.${job}`,
    ...JOB_SKILLS[job],
    ...HEADS.flatMap((head) => TIERS.map((tier) => headArt(head, tier, job))),
  ])
  expect(wanted.filter((id) => !baked(id))).toEqual([])
})

test('무기의 이름은 직업을 따르고, 직업이 없는 회차는 담금장이다', () => {
  const names = JOB_IDS.flatMap((job) => HEADS.map((head) => headName(head, job)))
  expect(new Set(names).size).toBe(12)
  for (const job of JOB_IDS) for (const head of HEADS) expect(headEffect(head, job)).not.toBe('')
  expect(headName('head.pick', jobOf({}))).toBe(say('head.pick'))
})

test('글꼴에 없는 글자를 쓰지 않는다', () => {
  const known = ksx1001Syllables()
  const all = Object.values(JOB_STRINGS)
    .map(({ text }) => text)
    .join('')
  expect([...new Set(all)].filter((char) => !known.has(char) && !/[ -~·]/.test(char))).toEqual([])
})

test('타고난 몫의 글이 표의 값과 같다', () => {
  const percent = (share: number) => `${share > 0 ? '+' : ''}${Math.round(share * 100)}%`
  for (const job of JOB_IDS) {
    const { trait } = JOBS[job]
    const text = say(`${job}.trait`)
    for (const share of [trait.health, trait.moveSpeed, trait.crit, trait.skillPower]) {
      if (share !== 0) expect(text, job).toContain(percent(share))
    }
    if (trait.armor) expect(text).toContain(`방어 +${trait.armor}`)
    if (trait.bigDamage) expect(text).toContain(`주는 피해 ${percent(trait.bigDamage)}`)
    if (trait.hurtLess) expect(text).toContain(`받는 피해 ${percent(-trait.hurtLess)}`)
    if (trait.quenchPower) expect(text).toContain(percent(trait.quenchPower))
    if (trait.burnFrom) expect(text).toContain(`열기 ${trait.burnFrom / 10}`)
  }
})

test('고유 스킬의 글이 표의 거리와 시간을 적는다', () => {
  const radius = (id: JobSkillId) => {
    const { shape } = JOB_SKILL_DEFS[id]
    return shape.kind === 'lane' ? shape.length : shape.radius
  }
  const within: readonly JobSkillId[] = JOB_IDS.flatMap((job: JobId) => [...JOB_SKILLS[job]])
  // 온 불 벼림의 둘레는 달군 형에만 쓴다
  for (const id of within) {
    const text = say(`${id}.${id === 'skill.fullForge' ? 'heated' : 'effect'}`)
    expect(text, id).toContain(`${radius(id)} m`)
  }
  const said: readonly [string, string][] = [
    [say('skill.leapSlam.effect'), `${LEAP.reach} m`],
    [say('branch.skill.leapSlam.a.effect'), `${LEAP.wide} m`],
    [say('skill.steamBurst.effect'), `${STEAM.heal.each * 100}%씩, ${STEAM.heal.most * 100}%`],
    [say('skill.fireWall.effect'), `${FIRE_WALL.ticks / 60}초`],
    [say('branch.skill.fireWall.a.effect'), `${FIRE_WALL.long} m`],
    [say('branch.skill.fireWall.b.effect'), `${FIRE_WALL.ring} m`],
    [say('branch.skill.emberRain.a.effect'), `${EMBER_RAIN.long.ticks / 60}초`],
    [say('branch.skill.emberRain.b.effect'), `${EMBER_RAIN.dense.radius} m`],
    [say('branch.skill.chainWhirl.a.effect'), `${WHIRL.long / 60}초`],
    [say('branch.skill.weightPull.a.effect'), `${PULL.round} m`],
    [say('branch.skill.edgeFlurry.b.effect'), `${FLURRY.last.radius} m`],
  ]
  for (const [text, part] of said) expect(text).toContain(part)
})
