// 직업 바꾸기(jobs.md의 3절). 울린 곁종 곁에서 거저다. 옛 직업의 고유 스킬은 잊고 그 점수는 저절로 돌아온다.
import type { SkillSlotIndex } from '../../shared/growth.ts'
import { isJobSkill, JOB_IDS, JOB_SKILLS, type JobId } from '../../shared/jobs.ts'
import type { RejectReason } from '../../shared/types.ts'
import { dropJobWork } from '../combat/jobSkills/jobWork.ts'
import type { SimContext } from '../context.ts'
import { doffSkill, wearSkill } from '../player/build.ts'
import { requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import { atBell, canTidy, skillLockOf } from '../pond/use.ts'

export function changeJob(ctx: SimContext, run: RunState, job: JobId): RejectReason | null {
  if (!JOB_IDS.includes(job)) return 'invalid'
  const lock = skillLockOf(ctx.state)
  if (lock) return lock
  if (!canTidy(ctx)) return 'foe'
  if (!atBell(ctx)) return 'notAtBell'
  if (run.job === job) return null
  const { player } = ctx.state
  // 하던 고유 스킬과 남아 도는 것을 먼저 거둔다
  dropJobWork(ctx, run)
  const [oldFirst] = JOB_SKILLS[run.job]
  const [first] = JOB_SKILLS[job]
  // 옛 첫 스킬의 칸, 옛 고유 스킬의 칸, 빈 칸의 차례로 든다. 없으면 가지기만 한다
  const ids = player.skills.map(({ id }) => id)
  const places = [
    ids.indexOf(oldFirst),
    ids.findIndex((id) => id !== null && isJobSkill(id)),
    ids.indexOf(null),
  ]
  const slot = places.find((each) => each >= 0)
  ids.forEach((id, i) => {
    if (id && isJobSkill(id)) doffSkill(player, i)
  })
  if (player.benched) {
    player.benched = player.benched.filter(({ id }) => !id || !isJobSkill(id))
    if (player.benched.length === 0) delete player.benched
  }
  run.job = job
  run.skills = [...run.skills.filter((id) => !isJobSkill(id)), first].sort()
  const shared = <T>(each: Readonly<Record<string, T>>) =>
    Object.fromEntries(Object.entries(each).filter(([id]) => !isJobSkill(id)))
  run.growth.ranks = shared(run.growth.ranks)
  run.growth.branches = shared(run.growth.branches)
  if (slot !== undefined) wearSkill(player, slot as SkillSlotIndex, first)
  refreshGear(player, run)
  ctx.emit({ type: 'jobChanged', job, x: player.x, z: player.z })
  requestSave(ctx, run, 'skill')
  return null
}
