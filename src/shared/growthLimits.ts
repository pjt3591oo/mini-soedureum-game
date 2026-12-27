// 넓힌 성장의 칸 수와 상한. sim과 ui가 함께 읽는다. 숫자의 정본은 spec/growth.md다.
import type { LearnedSkillId, PassiveId, PassiveRank, SkillRank } from './growthIds.ts'
import type { SkillId } from './ids.ts'
import { isJobSkill, JOB_SKILL_LEVELS, JOB_SKILLS, jobOfSkill } from './jobs.ts'

/** 가방의 칸. 옛 저장의 16칸은 뒤를 비워 늘린다 */
export const BAG_SLOTS = 24
export const STASH_SIZE = 48
export const QUICK_SLOTS = 4
export const MARKS_MAX = 24

export const ATTRIBUTE_POINTS_PER_LEVEL = 3
/** 레벨 2부터 레벨마다 하나, 박은 쐐기마다 하나 */
export const skillPointsAt = (level: number, wedges: number): number => level - 1 + wedges
export const attributePointsAt = (level: number): number => ATTRIBUTE_POINTS_PER_LEVEL * (level - 1)
/** 한 능력치에 넣을 수 있는 최대 */
export const attributeCapAt = (level: number): number => level + 4
/** 단계 r로 올리는 데 드는 레벨. 0번은 쓰지 않는다 */
export const RANK_LEVELS = [0, 1, 3, 5, 7, 9] as const
export const PASSIVE_LEVELS = [0, 3, 6, 9] as const
/** 갈래를 고를 수 있는 단계 */
export const BRANCH_RANK = 2

/** 가진 수의 상한 */
export const GOODS_MAX = 5
export const CORDS_MAX = 2
export const MATERIALS_MAX = 999
/** 쓰는 물건이 함께 쓰는 재사용(플레이어 틱) */
export const GOOD_COOLDOWN_TICKS = 600

/** 배움 스킬을 익힐 수 있는 레벨 */
export const LEARN_LEVELS: Readonly<Record<LearnedSkillId, number>> = {
  'skill.hammerRush': 3,
  'skill.pinNail': 3,
  'skill.slagThrow': 5,
  'skill.quenchSplash': 5,
  'skill.emberCloak': 7,
  'skill.addedTemper': 7,
}
export const isLearned = (skill: SkillId): skill is LearnedSkillId =>
  Object.hasOwn(LEARN_LEVELS, skill)
/** 점수로 익히는 스킬이면 익힐 수 있는 레벨. 제단의 스킬과 직업의 첫 고유 스킬은 거저 얻으므로 null이다 */
export function boughtFrom(skill: SkillId): number | null {
  if (isLearned(skill)) return LEARN_LEVELS[skill]
  const job = jobOfSkill(skill)
  if (!job || !isJobSkill(skill)) return null
  const turn = JOB_SKILLS[job].indexOf(skill)
  return turn > 0 ? JOB_SKILL_LEVELS[turn] : null
}
/** 쓴 스킬 점수. 거저 얻은 스킬은 1단계가 거저이고, 점수로 익힌 스킬은 1단계부터 한 점씩 든다 */
export const skillPointsSpent = (
  owned: readonly SkillId[],
  ranks: Readonly<Partial<Record<SkillId, SkillRank>>>,
  passives: Readonly<Partial<Record<PassiveId, PassiveRank>>>,
): number =>
  owned.reduce((sum, id) => sum + (ranks[id] ?? 1) - (boughtFrom(id) === null ? 1 : 0), 0) +
  Object.values(passives).reduce<number>((sum, rank) => sum + rank, 0)
