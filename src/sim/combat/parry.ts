// 모루 서기(02의 11절). 플레이어가 맞는 한 곳(player/hurt.ts)이 부른다.
import { enemyOf } from '../../data/enemies.ts'
import { OLD_BRANCH } from '../../data/learnedSkills.ts'
import { PARRY_STAGGER_TICKS, skillOf } from '../../data/skills.ts'
import type { EntityRef } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { endMotion } from '../player/motion.ts'
import type { PlayerState } from '../player/playerState.ts'
import { branchOf } from './effects.ts'
import { gainStruckHeat } from './heat.ts'
import { lightOil } from './oil.ts'
import { skillShare } from './skillShare.ts'
import { burst } from './skills.ts'
import { addStatus } from './status.ts'
import { strikeEnemy } from './strike.ts'

const STANCE = 'skill.anvilStance'

/** 받는 자세의 타격 구간인가 */
function isReady({ cast, motion, motionTick }: PlayerState): boolean {
  if (motion !== 'skill' || cast?.skill !== STANCE) return false
  return motionTick > skillOf(STANCE).windup && motionTick <= cast.hitTick
}

/**
 * 받아쳤으면 true다. 때린 적에게 되치고, 열기를 얻고, 자세가 이 틱에 끝난다. 달군 비용은 자세를 시작할 때 이미 냈다.
 * 같은 틱에 겹친 다른 공격도 함께 막지만 되치는 것은 처음 하나다. `facing`은 때린 쪽에서 플레이어를 보는 방향이다
 */
export function parry(ctx: SimContext, by: EntityRef | null, facing: number): boolean {
  const { player, enemies, tick } = ctx.state
  if (player.parriedAt === tick) return true
  if (!isReady(player)) return false
  const heated = player.cast?.heated ?? false
  const { heatGain, heated: more, ...def } = skillOf(STANCE)
  const { b: pays } = OLD_BRANCH.anvilStance
  const isPaying = branchOf(ctx.state.run, STANCE) === 'b'
  const power = (isPaying ? pays.power : def.power) * skillShare(ctx.state, STANCE)
  player.parriedAt = tick
  player.hitAt = tick
  // 버티고 부르기는 끝까지 서서 세기만 한다. 열기는 처음 막은 것만 준다
  if (branchOf(ctx.state.run, STANCE) === 'c' && player.cast) {
    const { x, z, cast } = player
    if (!cast.held) gainStruckHeat(ctx, heatGain)
    cast.held = (cast.held ?? 0) + 1
    const target = by && { ...by }
    ctx.emit({ type: 'parried', target, heated, facing: facing + Math.PI, x, z })
    return true
  }
  endMotion(player)
  // 이 틱의 6단계는 이미 지났다
  player.motionTick = 0
  const { x, z } = player
  const back = facing + Math.PI
  ctx.emit({ type: 'parried', target: by && { ...by }, heated, facing: back, x, z })
  gainStruckHeat(ctx, heatGain + (isPaying ? pays.heat : 0))
  const enemy = by && enemies.get(by)
  if (by && enemy?.isTarget) {
    const result = strikeEnemy(ctx, by.index, { power, source: 'skill', step: 0, counter: true })
    // 보스는 경직되지 않는다
    if (result === 'hit' && !enemyOf(enemy.id).boss) {
      addStatus(enemy, 'status.stagger', PARRY_STAGGER_TICKS)
    }
  }
  if (!heated) return true
  for (const { radius, power: share } of more.rings) {
    const shape = { kind: 'circle', radius } as const
    burst(ctx, { skill: STANCE, shape, power: share, x, z, facing: back }, 0, 0)
    lightOil(ctx, shape, x, z, back)
  }
  return true
}
