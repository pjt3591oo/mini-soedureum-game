import { enemyHealth } from '../../data/balance.ts'
import { isReadyBoss } from '../../data/bosses.ts'
import { tierHealth } from '../../data/echo.ts'
import {
  ELITE,
  ENEMIES,
  enemyOf,
  type FoeId,
  hasEliteScale,
  MINOR,
  type ReadyEnemyId,
} from '../../data/enemies.ts'
import { MOTHS } from '../../data/moths.ts'
import type { EliteId, EnemyId, Medium } from '../../shared/ids.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { placeBody } from '../world/collide.ts'
import { landHere } from '../world/land.ts'
import { cancelHazard, cancelOwned } from './hazards.ts'
import { hatchMoths, isSwarm, releaseMoths } from './moths.ts'
import { hideAtHome } from './streetFoes.ts'

export const isReadyEnemy = (id: EnemyId): id is ReadyEnemyId => Object.hasOwn(ENEMIES, id)

export interface SpawnOptions {
  id: FoeId
  x: number
  z: number
  medium: Medium
  level: number
  /** 나타날 때 이미 플레이어를 감지했다 */
  aware: boolean
  passive: boolean
  elite?: EliteId | null
  /** 되울림에서 하나 더 갖는 성질 */
  elite2?: EliteId
  /** 졸개다. 생명과 보상이 작다 */
  minor?: true
  /** 가득 찬 생명에 대한 비율과 처음 보는 쪽 */
  healthRatio?: number
  facing?: number
  /** 무리의 구성원이면 `Land.spawns`의 번호와 그 안의 순번 */
  owner?: { pack: number; member: number }
  /** 나방 떼의 마리 수와, 도편수가 부른 것이라 보상이 없는가 */
  count?: number
  fuel?: boolean
  /** 무리에 들지 않는다. 플레이어가 멀어지면 사라진다 */
  loose?: true
}

/** 적 하나를 깨운다. 풀이 가득 찼으면 -1 */
export function spawnEnemy(ctx: SimContext, options: SpawnOptions): number {
  const { enemies, player } = ctx.state
  const index = enemies.acquire()
  if (index < 0) return -1
  const { id, medium, level, aware, passive, elite = null, elite2 } = options
  const def = enemyOf(id)
  const enemy = enemies.items[index]
  enemy.id = id
  enemy.x = options.x
  enemy.z = options.z
  placeBody(ctx.world, enemy, def.radius)
  if (ctx.world.land) enemy.y = ctx.world.land.heightAt(enemy.x, enemy.z)
  enemy.facing = options.facing ?? Math.atan2(player.z - enemy.z, player.x - enemy.x)
  enemy.px = enemy.x
  enemy.py = enemy.y
  enemy.pz = enemy.z
  enemy.pfacing = enemy.facing
  enemy.homeX = enemy.x
  enemy.homeZ = enemy.z

  enemy.motion = 'idle'
  enemy.motionTick = 0
  enemy.motionTicks = 0
  enemy.freezeTicks = 0
  enemy.frozen = false

  enemy.level = level
  enemy.healthMax =
    enemyHealth(def.healthMul, level) *
    tierHealth(tierOf(ctx.state)) *
    (hasEliteScale({ id, elite }) ? ELITE.healthMul : 1) *
    (options.minor ? MINOR.healthMul : 1)
  enemy.health = enemy.healthMax * (options.healthRatio ?? 1)
  enemy.medium = medium
  enemy.elite = elite
  if (elite2) enemy.elite2 = elite2
  else delete enemy.elite2
  // 겹껍질은 판이 있는 원형에만 듣는다
  const isPlated = elite === 'elite.plated' || elite2 === 'elite.plated'
  enemy.plates = def.plates + (isPlated && def.plates > 0 ? 1 : 0)
  enemy.platesMax = enemy.plates
  enemy.shield = def.frontShield
  enemy.shieldWear = 0
  enemy.executable = false
  for (const status of enemy.statuses) {
    status.left = 0
    status.power = 0
  }

  enemy.mode = 'wake'
  enemy.modeTicks = 0
  enemy.aware = aware
  enemy.passive = passive
  enemy.attack = null
  enemy.hazard = null
  enemy.missed = false
  enemy.disabledLeft = 0
  enemy.direct = false
  enemy.restLeft = 0
  enemy.token = null
  enemy.turn = index % 2 === 0 ? 1 : -1
  enemy.moveX = 0
  enemy.moveZ = 0
  enemy.push.left = 0
  enemy.lastHit.source = 'debug'
  enemy.lastHit.facing = 0

  const owner = landHere(ctx.state)?.owners[index]
  if (owner) {
    owner.pack = options.owner?.pack ?? -1
    owner.member = options.owner?.member ?? 0
    owner.knew = aware
  }

  if (enemy.hidden) enemy.hidden = false
  delete enemy.cracked
  delete enemy.bound
  delete enemy.thinCrack
  delete enemy.minor
  delete enemy.kindled
  delete enemy.open
  delete enemy.aloft01
  delete enemy.ram
  delete enemy.lit
  delete enemy.flung
  delete enemy.spent
  delete enemy.loose
  delete enemy.bounty
  delete enemy.sieger
  delete enemy.lamp
  delete enemy.lamplit
  delete enemy.lair
  delete enemy.dormant
  delete enemy.loosed
  if (options.loose) enemy.loose = true
  if (options.minor) enemy.minor = true
  if (id === 'enemy.lampBearer') enemy.lamp = 'lit'
  if (ctx.state.land && !ctx.state.run?.delve && !aware && !passive) hideAtHome(enemy)
  if (id === 'enemy.sootMoths') {
    enemy.fuel = options.fuel ?? false
    hatchMoths(ctx, index, options.count ?? MOTHS.perSwarm)
    return index
  }
  if (options.fuel || enemy.fuel !== undefined) enemy.fuel = options.fuel ?? false
  // 도편수는 제 이벤트를 낸다(ai/foreman.ts)
  if (isReadyBoss(id)) return index
  const target = { index, gen: enemy.gen }
  ctx.emit({ type: 'enemyWoke', target, id, medium, x: enemy.x, z: enemy.z })
  return index
}

/** 쥐고 있던 토큰을 돌려준다 */
export function releaseToken(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  if (enemy.token) ctx.state.tokens[enemy.token] -= 1
  enemy.token = null
}

/** 예고와 토큰을 거두고 칸을 비운다. 죽음의 이벤트와 보상은 부르는 쪽의 일이다 */
export function removeEnemy(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  cancelHazard(ctx, enemy.hazard)
  enemy.hazard = null
  releaseToken(ctx, index)
  if (isSwarm(enemy)) releaseMoths(ctx, index)
  if (enemyOf(enemy.id).boss) cancelOwned(ctx, { index, gen: enemy.gen })
  const here = landHere(ctx.state)
  if (here) here.owners[index].pack = -1
  ctx.state.enemies.release(index)
}
