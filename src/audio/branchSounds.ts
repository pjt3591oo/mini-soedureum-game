// 셋째 갈래와 벌의 소리(02의 15.2절). 새 파형을 만들지 않고 있는 것을 빠르기와 크기만 바꿔 빌린다. 소리 버퍼가 늘지 않는다.
// 직업의 파형은 그 직업일 때만 만들어 두므로, 함께 쓰는 스킬과 벌은 함께 쓰는 파형에서만 고른다.
import { type CueVariant, skillCue } from '../data/soundCues.ts'
import type { SetId } from '../shared/growthIds.ts'
import type { SkillId } from '../shared/ids.ts'
import type { SimEvent } from '../shared/types.ts'

export interface BorrowedSound {
  variant: CueVariant
  gain?: number
  /** 낮을수록 굵고 길다 */
  rate?: number
  delay?: number
}
type Fired = Extract<SimEvent, { type: 'branchFired' }>
type SetFired = Extract<SimEvent, { type: 'setFired' }>

const big = { cue: 'cue.heavyLanding', size: 'large' } as const
const ring = (at: 0 | 1 | 2) => ({ cue: 'cue.ringPulse', ring: at }) as const

/** 이보다 자주 내지 않는 틱. 떼에서 잇달아 터지는 것이 소리로 뭉개지지 않게 한다 */
export const BRANCH_GAPS: Readonly<Partial<Record<SkillId, number>>> = {
  ...{ 'skill.quenchSplash': 7, 'skill.pinNail': 5, 'skill.chainWhirl': 11, 'skill.ironBind': 16 },
  ...{ 'skill.edgeFlurry': 14, 'skill.fullForge': 20 },
}
export const SET_GAP = 6

export function branchSounds({ skill, step, count = 0, heated, shape }: Fired): BorrowedSound[] {
  // 모은 수만큼 굵어진다
  const full = Math.min(count / 8, 1)
  switch (skill) {
    case 'skill.ringIron':
      return [
        { variant: ring(1), rate: 0.8 },
        { variant: skillCue('rush', heated), gain: 0.7, rate: 0.82 },
      ]
    case 'skill.bellowsBreath':
      // 빨려 들다 턱 막힌다
      return [
        { variant: { cue: 'cue.airBurst', heated }, rate: 0.72 },
        { variant: skillCue('stake', false), gain: 0.6, rate: 0.8, delay: 0.2 },
      ]
    case 'skill.anvilStance':
      return step === 0
        ? [{ variant: skillCue('bellToll', false), gain: 0.7, rate: 1.12 }]
        : [
            { variant: { cue: 'cue.execute' }, gain: 0.7 + 0.3 * full, rate: 1 - 0.18 * full },
            { variant: big, gain: 0.6 + 0.4 * full, rate: 0.9 },
          ]
    case 'skill.runnerHook':
      return step === 0
        ? [{ variant: { cue: 'cue.chainPull', kind: heated ? 'hookHot' : 'hook' }, rate: 1.1 }]
        : [{ variant: big, rate: 1.08 }]
    case 'skill.echoStake':
      return [{ variant: skillCue('stakeRing', true), rate: 0.84 }]
    case 'skill.hammerRush':
      return step === 0
        ? [{ variant: skillCue('rush', heated), rate: 0.9 }]
        : [
            { variant: big, gain: 0.7 + 0.3 * full },
            { variant: { cue: 'cue.plateBreak', plates: 2, last: false }, gain: 0.7, rate: 0.85 },
          ]
    case 'skill.pinNail':
      return shape ? [{ variant: skillCue('nail', true), gain: 0.75, rate: 1.16 }] : []
    case 'skill.slagThrow':
      // 던질 때는 휘두르는 소리가 낸다
      if (step === 0) return []
      return [
        { variant: skillCue('slag', heated), gain: 0.7 + 0.1 * step, rate: 1.24 - 0.12 * step },
      ]
    case 'skill.quenchSplash':
      // 얼음 조각은 얇은 쇠가 깨지는 소리를 높인 것이다
      return [{ variant: { cue: 'cue.plateBreak', plates: 1, last: false }, gain: 0.5, rate: 1.4 }]
    case 'skill.emberCloak':
      return [
        {
          variant: { cue: 'cue.airBurst', heated: true },
          gain: 0.8 + 0.2 * full,
          rate: 0.95 - 0.2 * full,
        },
        { variant: big, gain: 0.5 + 0.4 * full, rate: 0.95 },
      ]
    case 'skill.addedTemper':
      return [
        { variant: skillCue('temper', true), gain: 0.85, rate: 0.9 + 0.09 * Math.min(step, 4) },
      ]
    case 'skill.leapSlam':
      return [{ variant: skillCue(step >= 3 ? 'slam' : 'slamAgain', step >= 3 || heated) }]
    case 'skill.fullForge':
      return [{ variant: { cue: 'cue.airBurst', heated: true }, gain: 0.8, rate: 0.85 }]
    case 'skill.fireball':
      return [{ variant: skillCue('drop', true), gain: 0.8, rate: 0.9, delay: 0.05 }]
    case 'skill.chainWhirl':
      return step === 0
        ? [{ variant: { cue: 'cue.chainPull', kind: heated ? 'hookHot' : 'hook' }, gain: 0.9 }]
        : [{ variant: skillCue('whirl', heated), gain: 0.8 }]
    case 'skill.weightPull':
      return [
        { variant: skillCue('crash', heated), rate: 0.86 },
        { variant: big, gain: 0.7 },
      ]
    case 'skill.ironBind':
      return [{ variant: { cue: 'cue.chainPull', kind: 'hook' }, gain: 0.35, rate: 1.3 }]
    case 'skill.edgeDash':
      return [{ variant: skillCue('dash', step >= 3 || heated), rate: step >= 3 ? 0.84 : 1.06 }]
    case 'skill.edgeFlurry':
      return [{ variant: skillCue('feed', false), gain: 0.45, rate: 1.2 }]
  }
  return []
}

const SET_SOUNDS: Readonly<Record<SetId, readonly [two: BorrowedSound, four: BorrowedSound]>> = {
  'set.twiceQuenched': [
    { variant: { cue: 'cue.fizzle' }, gain: 0.5, rate: 0.8 },
    { variant: { cue: 'cue.airBurst', heated: true }, gain: 0.8, rate: 0.9 },
  ],
  'set.liveEmber': [
    { variant: { cue: 'cue.fizzle' }, gain: 0.35, rate: 1.1 },
    { variant: { cue: 'cue.execute' }, gain: 0.85, rate: 0.85 },
  ],
  'set.longChain': [
    { variant: { cue: 'cue.chainPull', kind: 'hook' }, gain: 0.4, rate: 1.25 },
    { variant: { cue: 'cue.chainPull', kind: 'hook' }, gain: 0.5, rate: 0.9 },
  ],
  'set.pastEdge': [
    { variant: { cue: 'cue.swoosh', kind: 'light' }, gain: 0.7, rate: 1.2 },
    { variant: { cue: 'cue.swoosh', kind: 'heavy' }, gain: 0.95, rate: 1.1 },
  ],
  'set.hundredRings': [
    { variant: ring(0), gain: 0.55, rate: 1.25 },
    { variant: ring(0), gain: 0.45, rate: 1.45 },
  ],
  'set.standingAnvil': [
    { variant: skillCue('bellToll', false), rate: 0.9 },
    { variant: skillCue('stakeRing', false), gain: 0.8, rate: 0.8 },
  ],
}
export const setSound = ({ set, pieces }: Pick<SetFired, 'set' | 'pieces'>): BorrowedSound =>
  SET_SOUNDS[set][pieces === 4 ? 1 : 0]
/** 벌이 떨어진 소리. 이름쇠의 화음을 더 무겁게 낮추고, 네 번 울리는 종이 뒤따른다 */
export const SET_DROP: readonly BorrowedSound[] = [
  { variant: { cue: 'cue.lootDrop', tier: 'named' }, rate: 0.84, delay: 0.15 },
  { variant: skillCue('fourth', false), gain: 0.6, rate: 0.9, delay: 0.5 },
]
/** 흔한 것은 떨어질 때 조용하다 */
export const QUIET: Readonly<Partial<Record<string, number>>> = {
  blackIron: 0.4,
  redCopper: 0.5,
  brass: 0.8,
}
