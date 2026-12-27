// 고유 스킬 열둘을 저마다의 함수로 보낸다. 부르는 곳은 8단계의 `resolveSkill`과 11단계다.
import type { SkillId } from '../../../shared/ids.ts'
import { isJobSkill } from '../../../shared/jobs.ts'
import type { SimContext } from '../../context.ts'
import { atMotionTick } from '../../player/motion.ts'
import type { Cast } from '../../player/playerState.ts'
import {
  burnWall,
  callRain,
  dropEmber,
  flyBall,
  leadRain,
  raiseWall,
  throwBall,
  walkWall,
} from './bellows.ts'
import { endNet, pullWeight, throwNet, whirl } from './chain.ts'
import { dash, flurry, flyBlade, scatter } from './edge.ts'
import { fullForge, leapSlam, scaldField, steamBurst } from './quencher.ts'

type Work = (ctx: SimContext, cast: Cast) => void

/** 몸이 움직이거나 여러 번 치는 것은 틱마다 일한다 */
const EVERY_TICK: Partial<Record<SkillId, Work>> = {
  'skill.leapSlam': leapSlam,
  'skill.chainWhirl': whirl,
  'skill.edgeDash': dash,
  'skill.edgeFlurry': flurry,
}
/** 나머지는 판정 틱에 한 번이다 */
const AT_HIT: Partial<Record<SkillId, Work>> = {
  'skill.steamBurst': steamBurst,
  'skill.fullForge': fullForge,
  'skill.fireball': throwBall,
  'skill.fireWall': raiseWall,
  'skill.emberRain': callRain,
  'skill.weightPull': pullWeight,
  'skill.ironBind': throwNet,
  'skill.bladeFan': scatter,
}

/** 8단계. 하고 있는 고유 스킬의 한 틱이다 */
export function resolveJobSkill(ctx: SimContext, cast: Cast): void {
  const { player } = ctx.state
  if (player.frozen || player.motion !== 'skill') return
  EVERY_TICK[cast.skill]?.(ctx, cast)
  if (atMotionTick(player, 'skill', cast.hitTick)) AT_HIT[cast.skill]?.(ctx, cast)
}

/** 8단계(세계 틱). 불덩이와 끌날을 옮긴다 */
export function flyJobShots(ctx: SimContext): void {
  const { items } = ctx.state.projectiles
  for (let index = 0; index < items.length; index++) {
    const shot = items[index]
    if (!shot.alive || !isJobSkill(shot.id)) continue
    if (shot.id === 'skill.fireball') flyBall(ctx, index, shot)
    else flyBlade(ctx, index, shot)
  }
}

const GROUND_SKILLS: ReadonlySet<SkillId> = new Set([
  'skill.fireWall',
  'skill.emberRain',
  'skill.ironBind',
])

/** 11단계(세계 틱). 땅에 남은 셋과 가시지 않는 김의 시간과 효과 */
export function tickJobFields(ctx: SimContext): void {
  const { jobFields } = ctx.state
  if (!jobFields) return
  jobFields.items.forEach((field, index) => {
    if (!field.alive) return
    const { skill } = field
    const { unique } = field
    const isSteam = unique === 'unique.lingeringSteam'
    if (!isSteam && !GROUND_SKILLS.has(skill)) return
    field.left -= 1
    const isC = field.branch === 'c'
    if (unique === 'unique.walkingWall' || (isC && skill === 'skill.fireWall')) walkWall(ctx, field)
    if (unique === 'unique.rainFollower' || (isC && skill === 'skill.emberRain'))
      leadRain(ctx, field)
    if (isSteam || unique === 'unique.nailedNet') scaldField(ctx, field, unique)
    if (skill === 'skill.fireWall') burnWall(ctx, field)
    if (skill === 'skill.emberRain') dropEmber(ctx, field)
    if (field.left > 0) return
    if (skill === 'skill.ironBind') endNet(ctx, field)
    jobFields.release(index)
  })
}
