// 고유 스킬이 쏘는 것(불덩이, 끌날)이 함께 쓰는 것. 투사체의 칸을 침과 불똥과 함께 쓰고 세계 틱에만 난다.
import type { JobSkillId } from '../../../shared/jobs.ts'
import type { Vec2 } from '../../../shared/types.ts'
import type { SimContext } from '../../context.ts'
import type { ProjectileState } from '../../entities.ts'
import { castWalls } from '../../world/collide.ts'
import type { SimWorld } from '../../world/world.ts'

/** 땅에서 뜬 높이(m). 그림에만 쓴다 */
const FLIGHT = 0.9

type OwnShot = Required<
  Pick<ProjectileState, 'radius' | 'facing' | 'left' | 'heated' | 'branch' | 'power'>
> & { id: JobSkillId; from?: Vec2; split?: true }

/** 플레이어의 자리나 `from`에서 하나를 쏜다. 다음 세계 틱부터 난다. 칸이 없으면 false다 */
export function fireOwn(ctx: SimContext, { from, ...shot }: OwnShot): boolean {
  const { player, projectiles } = ctx.state
  const index = projectiles.acquire()
  if (index < 0) return false
  const { x, z } = from ?? player
  const y = (ctx.world.land?.heightAt(x, z) ?? 0) + FLIGHT
  const made = projectiles.items[index]
  Object.assign(made, shot, { x, y, z, px: x, py: y, pz: z, pfacing: shot.facing })
  Object.assign(made, { level: player.level, damage: 0, owner: null, met: [], back: !!shot.split })
  const { gen } = made
  ctx.emit({ type: 'projectileFired', projectile: { index, gen }, attack: shot.id, x, z })
  return true
}

/** 이 틱에 가는 거리와, 벽에 막히지 않고 간 비율 */
export function passed(
  world: SimWorld,
  shot: Pick<ProjectileState, 'x' | 'z' | 'facing'>,
  step: number,
) {
  const { x, z, facing } = shot
  const share = castWalls(world, x, z, step * Math.cos(facing), step * Math.sin(facing), 0.05)
  return { share, gone: step * share }
}

/** 이 투사체에 처음 맞는 적인가. 처음이면 적어 둔다 */
export function markMet({ state: { enemies } }: SimContext, shot: ProjectileState, index: number) {
  const { gen } = enemies.items[index]
  shot.met ??= []
  if (shot.met.some((each) => each.index === index && each.gen === gen)) return false
  shot.met.push({ index, gen })
  return true
}
