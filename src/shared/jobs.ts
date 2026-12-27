// 직업 넷과 고유 스킬 열둘의 ID(jobs.md). 수는 data/jobs.ts에 있다.
import type { SkillBranch, UniqueId } from './growthIds.ts'

export const JOB_IDS = ['job.quencher', 'job.bellows', 'job.chain', 'job.edge'] as const
/** 담금장이, 풀무잡이, 사슬꾼, 날벼림이 */
export type JobId = (typeof JOB_IDS)[number]
/** 직업을 적지 않은 옛 저장과 연습장 */
export const DEFAULT_JOB: JobId = 'job.quencher'

export type JobSkillId =
  | 'skill.leapSlam'
  | 'skill.steamBurst'
  | 'skill.fullForge'
  | 'skill.fireball'
  | 'skill.fireWall'
  | 'skill.emberRain'
  | 'skill.chainWhirl'
  | 'skill.weightPull'
  | 'skill.ironBind'
  | 'skill.edgeDash'
  | 'skill.bladeFan'
  | 'skill.edgeFlurry'

/** 직업마다 셋. 첫째는 처음부터 있고, 나머지는 그 레벨부터 점수로 익힌다 */
export const JOB_SKILLS: Readonly<Record<JobId, readonly [JobSkillId, JobSkillId, JobSkillId]>> = {
  'job.quencher': ['skill.leapSlam', 'skill.steamBurst', 'skill.fullForge'],
  'job.bellows': ['skill.fireball', 'skill.fireWall', 'skill.emberRain'],
  'job.chain': ['skill.chainWhirl', 'skill.weightPull', 'skill.ironBind'],
  'job.edge': ['skill.edgeDash', 'skill.bladeFan', 'skill.edgeFlurry'],
}
export const JOB_SKILL_LEVELS = [1, 3, 6] as const

const JOB_OF = new Map<string, JobId>(
  JOB_IDS.flatMap((job) => JOB_SKILLS[job].map((id) => [id, job] as const)),
)
/** 그 스킬이 어느 직업의 것인가. 함께 쓰는 스킬이면 null이다 */
export const jobOfSkill = (id: string): JobId | null => JOB_OF.get(id) ?? null
export const isJobSkill = (id: string): id is JobSkillId => JOB_OF.has(id)

/** 땅이나 몸에 남아 도는 고유 스킬. 순간의 것은 `skillStruck` 이벤트로만 온다 */
export interface JobFieldData {
  alive: boolean
  gen: number
  skill: JobSkillId
  heated: boolean
  branch: SkillBranch | null
  x: number
  z: number
  facing: number
  /** m. 불담은 길이의 반, 나머지는 반경이다 */
  radius: number
  /** 세계 틱 */
  left: number
  total: number
  /** 이름쇠가 바꾼 것. `unique.lingeringSteam`이면 남은 김 고리다(스킬은 김 터뜨리기) */
  unique?: UniqueId
}
