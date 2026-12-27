// 탕도 갈고리(02의 11절, spec/growth.md의 5.2절). 띠의 첫 적을 때려 내 앞으로 끌어온다. 달군 형은 띠 안의 모두다.
import { CRACK } from '../../data/effects.ts'
import { HOOK, LEARNED } from '../../data/learnedSkills.ts'
import { distance } from '../../shared/math.ts'
import { wallBetween } from '../ai/attacks.ts'
import type { SimContext } from '../context.ts'
import { branchOf } from './effects.ts'
import { nearestIn, strikeAlong } from './laneHits.ts'
import { displace } from './status.ts'

const HOOK_ID = 'skill.runnerHook'

export function throwHook(ctx: SimContext, facing: number, heated: boolean): void {
  const { player, enemies, run } = ctx.state
  const { x, z } = player
  const branch = branchOf(run, HOOK_ID)
  const { width } = LEARNED[HOOK_ID].shape
  const length = branch === 'a' ? HOOK.long : LEARNED[HOOK_ID].shape.length
  const shape = { kind: 'lane', length, width } as const
  ctx.emit({ type: 'skillStruck', skill: HOOK_ID, shape, facing, x, z })
  // 사슬은 벽을 넘지 못한다
  const met = nearestIn(ctx, shape, x, z, facing).filter(
    (index) => !wallBetween(ctx.world, player, enemies.items[index]),
  )
  const isPulling = branch === 'b'
  const power = isPulling ? HOOK.strike.power : LEARNED[HOOK_ID].power
  const cracks = isPulling ? { stacks: HOOK.strike.cracks, ticks: CRACK.ticks } : undefined
  for (const index of strikeAlong(ctx, HOOK_ID, heated ? met : met.slice(0, 1), power, cracks)) {
    const enemy = enemies.items[index]
    const away = distance(player, enemy)
    const drag = away - enemy.radius - HOOK.stop
    if (drag <= 0) continue
    const dx = ((player.x - enemy.x) / away) * drag
    const dz = ((player.z - enemy.z) / away) * drag
    if (!displace(enemy, dx, dz, HOOK.pullTicks)) continue
    // 끌려오는 동안에는 쉬는 시간이 줄지 않는다
    enemy.restLeft = Math.max(enemy.restLeft, HOOK.holdTicks)
  }
}
