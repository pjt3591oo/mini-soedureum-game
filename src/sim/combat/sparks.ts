// 불똥 뿌리기의 불똥(02의 11절). 투사체의 칸을 침과 함께 쓴다. 세계 틱에만 난다.
import { OLD_BRANCH } from '../../data/learnedSkills.ts'
import { SPARKS, skillOf } from '../../data/skills.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { toRadians } from '../../shared/math.ts'
import type { Shape } from '../../shared/types.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import type { ProjectileState } from '../entities.ts'
import { castWalls } from '../world/collide.ts'
import { branchOf } from './effects.ts'
import { startField } from './fields.ts'
import { lightOil } from './oil.ts'
import { skillShare } from './skillShare.ts'
import { strikeEnemy } from './strike.ts'

const SPARK = 'skill.sparkCast'
/** 땅에서 뜬 높이(m). 그림에만 쓴다 */
const FLIGHT = 0.9
const STEP = SPARKS.speed / TICKS_PER_SEC

const isSpark = ({ id }: ProjectileState): boolean => id === SPARK
/** 플레이어가 쏜 것인가. 불똥과 고유 스킬의 불덩이와 끌날이다 */
export const isOwnShot = ({ id }: ProjectileState): boolean => id.startsWith('skill.')

/** 질의 결과. 틱마다 다시 쓴다 */
const hits: number[] = []

/** 8단계. 타격의 마지막 틱에 다섯이 부채꼴을 고르게 나눠 나간다. 다음 세계 틱부터 난다 */
export function castSparks(ctx: SimContext, facing: number, heated: boolean): void {
  const { player, projectiles, run } = ctx.state
  const { shape: plain } = skillOf(SPARK)
  if (plain?.kind !== 'sector') return
  const branch = branchOf(run, SPARK)
  const { a, b } = OLD_BRANCH.sparkCast
  const count = branch === 'a' ? a.count : SPARKS.count
  const degrees = branch === 'a' ? a.degrees : branch === 'b' ? b.degrees : plain.degrees
  const shape = { ...plain, degrees }
  const { x, z } = player
  ctx.emit({ type: 'skillStruck', skill: SPARK, shape, facing, x, z })
  player.sparkMarks = []
  const y = (ctx.world.land?.heightAt(x, z) ?? 0) + FLIGHT
  const gap = toRadians(shape.degrees) / count
  for (let i = 0; i < count; i++) {
    const index = projectiles.acquire()
    if (index < 0) return
    const toward = facing + (i - (count - 1) / 2) * gap
    const spark = projectiles.items[index]
    Object.assign(spark, { id: SPARK, radius: SPARKS.radius, x, y, z, px: x, py: y, pz: z })
    spark.facing = toward
    spark.pfacing = toward
    spark.level = player.level
    spark.damage = 0
    spark.left = Math.round(shape.radius / STEP)
    spark.owner = null
    spark.heated = heated
    ctx.emit({
      type: 'projectileFired',
      ...{ projectile: { index, gen: spark.gen }, attack: SPARK, x, z },
    })
  }
}

/** 8단계(세계 틱). 불똥을 옮기고 첫 적이나 벽, 사거리의 끝에서 멈춘다 */
export function flySparks(ctx: SimContext): void {
  const { items } = ctx.state.projectiles
  for (let index = 0; index < items.length; index++) {
    const spark = items[index]
    if (spark.alive && isSpark(spark)) fly(ctx, index, spark)
  }
}

function fly(ctx: SimContext, index: number, spark: ProjectileState): void {
  const { state, world } = ctx
  const { x, z, facing, radius } = spark
  const dirX = Math.cos(facing)
  const dirZ = Math.sin(facing)
  const share = castWalls(world, x, z, STEP * dirX, STEP * dirZ, 0.05)
  let gone = STEP * share
  const lane = (length: number): Shape => ({ kind: 'lane', length, width: 2 * radius })
  // 가까운 적 하나에서 멈춘다
  let found = -1
  ctx.bodies.queryShape(lane(gone), x, z, facing, hits)
  let nearest = Number.POSITIVE_INFINITY
  for (const each of hits) {
    const enemy = state.enemies.items[each]
    const along = (enemy.x - x) * dirX + (enemy.z - z) * dirZ - enemy.radius
    if (along >= nearest) continue
    nearest = along
    found = each
  }
  if (found >= 0) gone = Math.min(gone, Math.max(nearest, 0))
  // 나방은 태우고 지나간다. 기름은 달구지 않은 불똥도 붙인다
  let landed = strikeMoths(ctx, lane(gone), x, z, facing, 'skill') > 0
  lightOil(ctx, lane(gone), x, z, facing)
  spark.x = x + gone * dirX
  spark.z = z + gone * dirZ
  if (world.land) spark.y = world.land.heightAt(spark.x, spark.z) + FLIGHT
  spark.left -= 1
  if (found >= 0 && mark(ctx, found)) {
    const power = skillOf(SPARK).power * skillShare(state, SPARK)
    landed = strikeEnemy(ctx, found, { power, source: 'skill', step: 0 }) !== 'blocked' || landed
  }
  if (landed) state.player.hitAt = state.tick
  if (found < 0 && share === 1 && spark.left > 0) return
  state.projectiles.release(index)
  if (spark.heated) {
    const { furrow } = SPARKS
    const back = furrow.length / 2
    startField(
      ...([
        ctx,
        'fireFurrow',
        spark.x - back * dirX,
        spark.z - back * dirZ,
        facing,
        furrow,
      ] as const),
    )
  }
  ctx.emit({
    type: 'projectileEnded',
    ...{ projectile: { index, gen: spark.gen }, attack: SPARK, x: spark.x, z: spark.z },
  })
}

/** 이 적에게 아직 듣는가. 셋째 불똥부터는 멈추기만 한다 */
function mark({ state: { player, enemies, run } }: SimContext, index: number): boolean {
  const most = branchOf(run, SPARK) === 'b' ? OLD_BRANCH.sparkCast.b.perTarget : SPARKS.perTarget
  const { gen } = enemies.items[index]
  player.sparkMarks ??= []
  const known = player.sparkMarks.find(({ target }) => target.index === index && target.gen === gen)
  if (known && known.count >= most) return false
  if (known) known.count += 1
  else player.sparkMarks.push({ target: { index, gen }, count: 1 })
  return true
}
