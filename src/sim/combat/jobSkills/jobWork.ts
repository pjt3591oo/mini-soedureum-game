// 고유 스킬을 거두는 한 곳. 쓰러지거나 되살아나거나 직업을 바꿀 때 부른다.
import { isJobSkill } from '../../../shared/jobs.ts'
import type { SimContext } from '../../context.ts'
import { endMotion } from '../../player/motion.ts'
import type { RunState } from '../../pond/run.ts'
import { dropBranchWork } from '../branches.ts'
import { endEffect } from '../effects.ts'
import { clearJobFields } from './jobFields.ts'

/** 하던 고유 스킬, 뒤따를 것, 나는 것, 남아 도는 것을 모두 거둔다 */
export function dropJobWork(ctx: SimContext, run: RunState): void {
  const { player, projectiles } = ctx.state
  if (player.cast && isJobSkill(player.cast.skill)) {
    endMotion(player)
    player.motionTick = 0
  }
  if (player.pulses.some(({ skill }) => isJobSkill(skill))) {
    player.pulses = player.pulses.filter(({ skill }) => !isJobSkill(skill))
  }
  delete player.bladeMarks
  delete player.uniqueWork
  for (const id of ['boon.fullForge', 'boon.gatheredForce', 'boon.nightSoles'] as const) {
    endEffect(ctx, run, id, 'death')
  }
  clearJobFields(ctx)
  dropBranchWork(ctx)
  projectiles.items.forEach((shot, index) => {
    if (!shot.alive || !isJobSkill(shot.id)) return
    const { gen, id, x, z } = shot
    delete shot.split
    projectiles.release(index)
    ctx.emit({ type: 'projectileEnded', projectile: { index, gen }, attack: id, x, z })
  })
}
