// 남아 도는 고유 스킬의 칸(`state.jobFields`). 땅의 셋(불담, 불비, 쇠그물)은 세계 틱에 돌고,
// 몸의 셋(사슬 돌리기, 온 불 벼림, 열두 번 벼림)은 동작이나 상태를 틱마다 비추기만 한다.
import { FORGE } from '../../../data/jobSkills.ts'
import type { JobSkillId } from '../../../shared/jobs.ts'
import type { SimContext } from '../../context.ts'
import { JobFieldState } from '../../entities.ts'
import type { PlayerState } from '../../player/playerState.ts'
import { Pool } from '../../pools.ts'
import { branchOf, effectOf } from '../effects.ts'

/** 재사용을 끝까지 줄여도 땅의 셋은 둘씩, 몸의 셋은 하나씩이라 모자라지 않는다 */
const SIZE = 12

export type JobFieldStart = Pick<
  JobFieldState,
  'skill' | 'heated' | 'branch' | 'x' | 'z' | 'facing' | 'radius' | 'total' | 'power' | 'unique'
>

export function placeJobField({ state }: SimContext, start: JobFieldStart): void {
  state.jobFields ??= new Pool(SIZE, () => new JobFieldState())
  const index = state.jobFields.acquire()
  if (index < 0) return
  const field = state.jobFields.items[index]
  delete field.unique
  Object.assign(field, start, { left: start.total })
}

type BodySkill = 'skill.chainWhirl' | 'skill.edgeFlurry' | 'skill.fullForge'
const BODY_SKILLS: readonly BodySkill[] = [
  'skill.chainWhirl',
  'skill.edgeFlurry',
  'skill.fullForge',
]

type Seen = Pick<JobFieldState, 'heated' | 'left' | 'total' | 'radius'>

/** 지금 몸에서 돌고 있는가. 아니면 null이다 */
function seenOn(ctx: SimContext, player: PlayerState, skill: BodySkill): Seen | null {
  if (skill === 'skill.fullForge') {
    const forge = effectOf(ctx.state.run, 'boon.fullForge')
    if (!forge || forge.left === null || player.health <= 0) return null
    const heated = forge.amount > FORGE.more
    return { heated, left: forge.left, total: forge.total, radius: 1 }
  }
  const { cast, motion, motionTick } = player
  if (motion !== 'skill' || cast?.skill !== skill || !cast.work) return null
  const left = cast.hitTick - motionTick
  if (left <= 0) return null
  const { ticks: total, radius } = cast.work
  return { heated: cast.heated, left, total, radius }
}

/** 8단계(플레이어 틱). 몸을 따라오는 칸을 고친다. 끝났으면 비운다 */
export function followBody(ctx: SimContext): void {
  const { state } = ctx
  const { player, run } = state
  for (const skill of BODY_SKILLS) {
    const seen = seenOn(ctx, player, skill)
    const items = state.jobFields?.items ?? []
    let index = items.findIndex((each) => each.alive && each.skill === skill)
    if (!seen) {
      if (index >= 0) state.jobFields?.release(index)
      continue
    }
    const { x, z, facing } = player
    const now = { ...seen, x, z, facing, branch: branchOf(run, skill) }
    if (index < 0) {
      placeJobField(ctx, { skill, power: 0, ...now })
      index = state.jobFields?.items.findIndex((each) => each.alive && each.skill === skill) ?? -1
    }
    const field = state.jobFields?.items[index]
    if (field) Object.assign(field, now)
  }
}

export function clearJobFields({ state }: SimContext, only?: (skill: JobSkillId) => boolean): void {
  state.jobFields?.items.forEach((each, index) => {
    if (each.alive && (!only || only(each.skill))) state.jobFields?.release(index)
  })
}
