// 직업의 고유 스킬이 함께 쓰는 것: 커서의 자리, 도형으로 치기, 묶기, 몸을 옮기기. 수는 data/jobSkills.ts에 있다.
import { enemyOf } from '../../../data/enemies.ts'
import { BIND, JOB_HEATED } from '../../../data/jobSkills.ts'
import { BURNING, PUSH_TICKS } from '../../../data/mediums.ts'
import type { SkillId } from '../../../shared/ids.ts'
import { angleTo, distance } from '../../../shared/math.ts'
import type { Shape, Vec2 } from '../../../shared/types.ts'
import type { EnemyState } from '../../ai/enemyState.ts'
import { strikeMoths } from '../../ai/moths.ts'
import type { SimContext } from '../../context.ts'
import { castWalls } from '../../world/collide.ts'
import { playerPower } from '../damage.ts'
import { skillShare } from '../skillShare.ts'
import { addStatus, shove } from '../status.ts'
import { strikeEnemy } from '../strike.ts'

/** 커서 쪽의 자리. `reach`보다 멀면 거기까지, 벽이 있으면 벽까지다 */
export function spotAt(
  { state: { player }, world }: SimContext,
  reach: number,
  facing: number,
): Vec2 {
  const away = player.aim ? Math.min(distance(player, player.aim), reach) : reach
  const dx = away * Math.cos(facing)
  const dz = away * Math.sin(facing)
  const share = castWalls(world, player.x, player.z, dx, dz, 0.3)
  return { x: player.x + dx * share, z: player.z + dz * share }
}

export const heatedMul = (heated: boolean): number => (heated ? JOB_HEATED.power : 1)
/** 달군 형이 거는 불의 틱. 달구지 않았으면 0이다 */
export const heatedBurn = (heated: boolean): number => (heated ? JOB_HEATED.burningTicks : 0)

export function setAlight({ state: { player } }: SimContext, enemy: EnemyState, ticks: number) {
  if (ticks > 0) addStatus(enemy, 'status.burning', ticks, BURNING.power * playerPower(player))
}

export interface JobBlow {
  skill: SkillId
  shape: Shape
  x: number
  z: number
  facing: number
  /** W의 배수. 단계와 장비의 몫은 여기서 곱한다 */
  power: number
  burning?: number
  knockback?: number
  /** 이미 알린 스킬이면 `skillStruck`을 내지 않는다 */
  quiet?: true
  /** 이 적만 친다 */
  among?: (index: number) => boolean
}

export interface JobStruck {
  /** 막히지 않고 맞은 수와 그 가운데 죽은 수 */
  landed: number
  killed: number
  /** 맞고 산 적 */
  alive: number[]
}

/** 도형에 든 적과 나방을 한 번 친다. 치명타, 덮개, 방패, 처치 열기의 상한은 모두 `strikeEnemy`를 따른다 */
export function strikeShape(ctx: SimContext, blow: JobBlow): JobStruck {
  const { state } = ctx
  const { skill, shape, x, z, facing, burning = 0, knockback = 0, among } = blow
  const power = blow.power * skillShare(state, skill)
  if (!blow.quiet) ctx.emit({ type: 'skillStruck', skill, shape, facing, x, z })
  const swept = strikeMoths(ctx, shape, x, z, facing, 'skill')
  const found: number[] = []
  ctx.bodies.queryShape(shape, x, z, facing, found)
  const struck: JobStruck = { landed: 0, killed: 0, alive: [] }
  for (const index of found) {
    if (among && !among(index)) continue
    const result = strikeEnemy(ctx, index, { power, source: 'skill', step: 0 })
    if (result === 'blocked') continue
    struck.landed += 1
    if (result === 'kill') {
      struck.killed += 1
      continue
    }
    struck.alive.push(index)
    const enemy = state.enemies.items[index]
    if (knockback > 0) {
      const away = angleTo({ x, z }, enemy)
      shove(enemy, away, knockback, PUSH_TICKS)
    }
    setAlight(ctx, enemy, burning)
  }
  if (struck.landed > 0 || swept > 0) state.player.hitAt = state.tick
  return struck
}

/**
 * 적을 묶는다. 도편수와, 기절에 면역이거나 외피판이 남은 몸은 굳지 않고 느려지기만 한다. 정예는 묶이는 시간이 짧다.
 * 실제로 걸린 틱을 돌려준다
 */
export function holdEnemy(enemy: EnemyState, ticks: number): number {
  const { boss, immune } = enemyOf(enemy.id)
  const held = Math.round(ticks * (enemy.elite ? BIND.elite : 1))
  if (!boss && !immune.includes('status.stun') && addStatus(enemy, 'status.stagger', held)) {
    return held
  }
  addStatus(enemy, 'status.slow', held, BIND.slow)
  return held
}

/** 이 틱의 다음부터 `ticks`틱에 (dx, dz)를 옮긴다. 적의 몸은 지나가고 벽에는 막힌다 */
export function carryBody(
  { state: { player } }: SimContext,
  dx: number,
  dz: number,
  ticks: number,
) {
  player.glide = { x: dx / ticks, z: dz / ticks, left: ticks }
}
