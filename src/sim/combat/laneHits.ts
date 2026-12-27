// 스킬의 적중 가운데 `burst`(skills.ts)로 되지 않는 것: 첫 적만 고르기, 이미 고른 적만 때리기.
import type { SkillId } from '../../shared/ids.ts'
import type { Shape } from '../../shared/types.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { skillShare } from './skillShare.ts'
import { type Blow, strikeEnemy } from './strike.ts'

/** 도형에 든 적. `facing` 쪽으로 가까운 차례다. 나방은 지나가며 태운다 */
export function nearestIn(
  ctx: SimContext,
  shape: Readonly<Shape>,
  x: number,
  z: number,
  facing: number,
): number[] {
  const { state } = ctx
  if (strikeMoths(ctx, shape, x, z, facing, 'skill') > 0) state.player.hitAt = state.tick
  const found: number[] = []
  ctx.bodies.queryShape(shape, x, z, facing, found)
  const along = (index: number) => {
    const enemy = state.enemies.items[index]
    return (enemy.x - x) * Math.cos(facing) + (enemy.z - z) * Math.sin(facing) - enemy.radius
  }
  return found.sort((a, b) => along(a) - along(b) || a - b)
}

/** 고른 적을 하나씩 때리고 유예를 새로 한다. 맞고 산 적을 돌려준다 */
export function strikeAlong(
  ctx: SimContext,
  skill: SkillId,
  indices: readonly number[],
  power: number,
  cracks?: Blow['cracks'],
): number[] {
  const { state } = ctx
  const share = power * skillShare(state, skill)
  return indices.filter((index) => {
    const blow: Blow = { power: share, source: 'skill', step: 0, ...(cracks && { cracks }) }
    const result = strikeEnemy(ctx, index, blow)
    if (result !== 'blocked') state.player.hitAt = state.tick
    return result === 'hit'
  })
}
