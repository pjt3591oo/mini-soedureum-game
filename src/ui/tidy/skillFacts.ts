// 스킬, 지속 효과, 문양을 화면에 적을 때 쓰는 수와 차례(spec/growth.md의 5절). 규칙의 정본은 sim이다.
// 문양의 짝은 저장의 표에 있어 옮겨 적었다. 어긋나지 않는지는 tidy.test.ts가 본다.
import { ADDED, RANK, skillDefOf } from '../../data/learnedSkills.ts'
import { PASSIVES } from '../../data/passives.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { LearnedSkillId, PassiveId, SkillRank } from '../../shared/growthIds.ts'
import type { EngravingId, SkillId } from '../../shared/ids.ts'
import type { JobSkillId } from '../../shared/jobs.ts'

/** 다시 나누는 쇳조각. 레벨 4까지는 값이 없다 */
export const resetCost = (level: number): number => (level <= 4 ? 0 : 20 * level)

type AltarSkillId = Exclude<SkillId, LearnedSkillId | JobSkillId>
/** 화면의 차례다 */
export const ALTAR_SKILLS: readonly AltarSkillId[] = [
  'skill.ringIron',
  'skill.bellowsBreath',
  'skill.sparkCast',
  'skill.anvilStance',
  'skill.runnerHook',
  'skill.echoStake',
]
export const LEARNED_SKILLS: readonly LearnedSkillId[] = [
  'skill.hammerRush',
  'skill.pinNail',
  'skill.slagThrow',
  'skill.quenchSplash',
  'skill.emberCloak',
  'skill.addedTemper',
]

export interface SkillNumbers {
  /** 초. 장비의 재사용까지 먹였다 */
  cooldown: number
  /** 어림 피해. 치명타와 상대의 방어는 넣지 않는다 */
  damage: number | null
  /** 늘리는 시간(초) */
  extend: number | null
}
/** `sheet`는 한 대의 힘, 스킬 피해, 재사용 줄임이다. 단계의 피해는 스킬 피해와 더한다 */
export function skillNumbers(
  id: SkillId,
  rank: SkillRank,
  sheet: { power: number; skillPower: number; cooldown: number },
): SkillNumbers {
  const { cooldownTicks, power } = skillDefOf(id)
  const steps = rank - 1
  const ticks = cooldownTicks * (1 - RANK.cooldown * steps) * (1 - sheet.cooldown)
  return {
    cooldown: Math.round(ticks / 6) / 10,
    damage:
      power === 0
        ? null
        : Math.round(sheet.power * power * (1 + sheet.skillPower + RANK.power * steps)),
    extend:
      id === 'skill.addedTemper' ? (ADDED.ticks + ADDED.perRank * steps) / TICKS_PER_SEC : null,
  }
}

/** 지속 효과의 문장에 넣을 수. 비율은 %로, 거리는 m로 적는다 */
export function passiveValues(id: PassiveId, rank: number): number[] {
  const at = Math.min(Math.max(rank, 0), 3) as 0 | 1 | 2 | 3
  const percent = (share: number) => Math.round(share * 100)
  switch (id) {
    case 'passive.callus':
      return [percent(PASSIVES.callus[at])]
    case 'passive.evenBreath':
      return [percent(PASSIVES.evenBreath[at])]
    case 'passive.keenEye':
      return [percent(PASSIVES.keenEye[at])]
    case 'passive.sparkEye':
      return [percent(PASSIVES.sparkEye[at])]
    case 'passive.longArm':
      return [PASSIVES.longArm[at], PASSIVES.longArmReach[at]]
    case 'passive.bottleCraft':
      return [BOTTLE_HEAL * at]
  }
}
/** 병 손질의 단계마다 더하는 회복(%) */
const BOTTLE_HEAL = 8

/** 레벨마다의 문양 짝 */
export const ENGRAVING_PAIRS: readonly {
  level: number
  pair: readonly [EngravingId, EngravingId]
}[] = [
  { level: 3, pair: ['engraving.afterglow', 'engraving.strongFire'] },
  { level: 5, pair: ['engraving.deepQuench', 'engraving.wideQuench'] },
  { level: 7, pair: ['engraving.longTemper', 'engraving.layeredTemper'] },
  { level: 9, pair: ['engraving.longBoil', 'engraving.evenBoil'] },
  { level: 11, pair: ['engraving.whiteMastery', 'engraving.redMastery'] },
]
