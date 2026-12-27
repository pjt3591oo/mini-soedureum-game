// 스킬 점수(spec/growth.md의 5.1절). 레벨 2부터 하나씩, 박은 쐐기마다 하나다. 남은 점수는 적지 않는다.
import { PASSIVE_FROM, PASSIVE_IDS } from '../../data/passives.ts'
import type { LearnedSkillId, PassiveId, SkillRank } from '../../shared/growthIds.ts'
import {
  boughtFrom,
  LEARN_LEVELS,
  PASSIVE_LEVELS,
  RANK_LEVELS,
  skillPointsAt,
  skillPointsSpent,
} from '../../shared/growthLimits.ts'
import type { SkillId } from '../../shared/ids.ts'
import { JOB_SKILLS, jobOfSkill } from '../../shared/jobs.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { RunState } from '../pond/run.ts'
import { passiveRank, rankOf } from './state.ts'

type Run = DeepReadonly<Pick<RunState, 'growth' | 'skills' | 'wedgesDriven' | 'job'>>
type Why = 'points' | 'cap' | 'level' | 'unavailable'

export const LEARNED_IDS = Object.keys(LEARN_LEVELS) as LearnedSkillId[]
const RANK_MAX = 5
const PASSIVE_MAX = 3

export const skillPointsLeft = (level: number, { skills, wedgesDriven, growth }: Run): number =>
  skillPointsAt(level, wedgesDriven) - skillPointsSpent(skills, growth.ranks, growth.passives)

/** 익히거나 올리지 못하는 까닭. 되면 null이다 */
export function rankLock(level: number, run: Run, skill: SkillId): Why | null {
  const isOwned = run.skills.includes(skill)
  const first = boughtFrom(skill)
  // 거저 얻는 스킬은 점수로 익히지 못하고, 다른 직업의 고유 스킬은 익히지 못한다
  if (!isOwned && (first === null || (jobOfSkill(skill) ?? run.job) !== run.job)) {
    return 'unavailable'
  }
  const rank = isOwned ? rankOf(run, skill) : 0
  if (rank >= RANK_MAX) return 'cap'
  if (level < Math.max(isOwned ? RANK_LEVELS[rank + 1] : 1, first ?? 1)) return 'level'
  return skillPointsLeft(level, run) > 0 ? null : 'points'
}

export function passiveLock(level: number, run: Run, passive: PassiveId): Why | null {
  const rank = passiveRank(run, passive)
  if (rank >= PASSIVE_MAX) return 'cap'
  if (level < Math.max(PASSIVE_LEVELS[rank + 1], PASSIVE_FROM[passive])) return 'level'
  return skillPointsLeft(level, run) > 0 ? null : 'points'
}

/** 지금 점수로 올리거나 익힐 수 있는 것 */
export const canRankNow = (level: number, run: Run): (SkillId | PassiveId)[] => [
  ...run.skills.filter((id) => !rankLock(level, run, id)),
  ...[...LEARNED_IDS, ...JOB_SKILLS[run.job]].filter(
    (id) => !run.skills.includes(id) && !rankLock(level, run, id),
  ),
  ...PASSIVE_IDS.filter((id) => !passiveLock(level, run, id)),
]

export const nextRank = (run: Run, skill: SkillId): SkillRank =>
  Math.min(rankOf(run, skill) + 1, RANK_MAX) as SkillRank
