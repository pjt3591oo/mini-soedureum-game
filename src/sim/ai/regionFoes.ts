// 지역마다 다른 적의 규칙(02의 9.8절). 잠복, 뜀, 빙 돌기, 옆걸음, 병사의 줄과 함께 찌르기, 잇는 내리침, 웅덩이. 모두 세계 틱이다.
import { AI, ATTACKS, attackOf } from '../../data/enemies.ts'
import {
  HOP,
  LOG_FLIGHT_TICKS,
  LURK,
  NET_FLIGHT_TICKS,
  PROWL,
  RANKS,
  SIDLE,
  SLAG_PUDDLE,
} from '../../data/regionFoes.ts'
import { angleDelta, angleTo, clamp, distance, toRadians, turnToward } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { isDisabled } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { beginAttack, tokenLimit, wallBetween } from './attacks.ts'
import type { EnemyState } from './enemyState.ts'
import { strengthOf } from './hazards.ts'
import { canGoStraight, prowl, takeSlot } from './steer.ts'
import { emerge, hideAtHome, isNear } from './streetFoes.ts'

// ── 5단계 ──

/** 숨은 물밑이와 서 있는 그루터기를 깨우고, 돌아온 것은 다시 숨긴다 */
export function readLurkers(ctx: SimContext): void {
  const { items } = ctx.state.enemies
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    const { id } = enemy
    if (!enemy.alive || (id !== 'enemy.mireLurker' && id !== 'enemy.stumpling')) continue
    if (enemy.hidden || enemy.dormant) {
      const { wake, ticks } = LURK[id]
      // 드러난 것은 맞거나 밀려도 깬다. `isNear`가 무리의 알림을 지운다
      const roused = enemy.health > 0 && (enemy.lastHit.source !== 'debug' || isDisabled(enemy))
      if (isNear(ctx, enemy, wake) || (enemy.dormant && roused)) emerge(ctx, index, ticks)
    } else if (enemy.lair && enemy.mode === 'idle' && !enemy.aware && enemy.health > 0) {
      enemy.lastHit.source = 'debug'
      enemy.moveX = 0
      enemy.moveZ = 0
      hideAtHome(enemy)
    }
  }
}

/** 뛰어서 다가오는 둘 */
const isHopper = ({ id }: EnemyState): boolean => id === 'enemy.mudHopper' || id === 'enemy.moldMaw'

/** 뜬 높이는 틱마다 다시 정한다. 히트스톱에 멈춘 몸은 그 높이에 머문다 */
export function landHoppers({ state }: SimContext): void {
  for (const enemy of state.enemies.items) {
    if (enemy.frozen) continue
    if (isHopper(enemy) || enemy.id === 'enemy.craneHook') delete enemy.aloft01
  }
}

/** `share`는 뛴 정도 0~1이다 */
const lift = (enemy: EnemyState, share: number): void => {
  enemy.aloft01 = HOP.height * Math.sin(Math.PI * clamp(share, 0, 1))
}

/** 예고 중의 몸짓. 뛰어올라 내려찍는 높이와, 손을 떠나는 장작과 그물 */
export function tickWindup(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  const { attack, motionTick, motionTicks } = enemy
  if (attack === 'attack.mudStomp') {
    const { leadTicks } = ATTACKS[attack].travel
    const since = motionTick - (motionTicks - leadTicks)
    if (since > 0) lift(enemy, since / leadTicks)
  } else if (attack === 'attack.hookDrop') {
    // 먼저 떠오르고, 옮겨 가는 동안 갈수록 빠르게 떨어진다
    const { leadTicks } = ATTACKS[attack].travel
    const since = motionTick - (motionTicks - leadTicks)
    enemy.aloft01 =
      since > 0
        ? 1 - clamp(since / leadTicks, 0, 1) ** 3
        : Math.sin((Math.PI / 2) * clamp(motionTick / (motionTicks - leadTicks), 0, 1))
  } else if (attack === 'attack.logToss' || attack === 'attack.netThrow') {
    const ticks = attack === 'attack.logToss' ? LOG_FLIGHT_TICKS : NET_FLIGHT_TICKS
    if (motionTick !== motionTicks - ticks + 1) return
    const hazard = enemy.hazard && ctx.state.hazards.get(enemy.hazard)
    if (!hazard || !enemy.hazard) return
    ctx.emit({
      ...{ type: 'logThrown', attack, target: { index, gen: enemy.gen } },
      ...{ hazard: { ...enemy.hazard }, x: enemy.x, z: enemy.z },
      ...{ toX: hazard.x, toZ: hazard.z, ticks },
    })
  }
}

/** 제 걸음이 따로 있는 적. 옮겼으면 true다 */
export function roam(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  const { id } = enemy
  if (id === 'enemy.charHound' || id === 'enemy.galeKite') {
    // 막 덮친 뒤에는 빠져나간다
    prowl(ctx, index, enemy.restLeft > 0 ? PROWL[id].away : PROWL[id].hold)
    return true
  }
  return id === 'enemy.castGuard' && march(ctx, index)
}

/** 보통의 걸음을 정한 뒤 몸에 맞게 고친다 */
export function gait(ctx: SimContext, index: number): void {
  const { state, world } = ctx
  const enemy = state.enemies.items[index]
  if (isHopper(enemy)) {
    // 번호마다 때를 어긋나게 하여 떼가 한꺼번에 뛰지 않는다
    const phase = (state.tick + index * 13) % HOP.every
    const isUp = phase < HOP.ticks
    enemy.moveX *= isUp ? HOP.speed : 0
    enemy.moveZ *= isUp ? HOP.speed : 0
    if (isUp) lift(enemy, (phase + 1) / HOP.ticks)
    return
  }
  if (enemy.id !== 'enemy.slagCrab' || enemy.mode !== 'chase') return
  if (distance(enemy, state.player) - enemy.radius < SIDLE.from + 1) return
  const side = Math.floor((state.tick + index * 29) / SIDLE.every) % 2 === 0 ? 1 : -1
  const turned = side * toRadians(SIDLE.degrees)
  const x = enemy.moveX * Math.cos(turned) - enemy.moveZ * Math.sin(turned)
  const z = enemy.moveX * Math.sin(turned) + enemy.moveZ * Math.cos(turned)
  const speed = Math.hypot(x, z)
  if (speed === 0 || world.walk.clearanceAt(enemy.x + x / speed, enemy.z + z / speed) < 1) return
  enemy.moveX = x
  enemy.moveZ = z
}

const isGuard = (enemy: EnemyState): boolean =>
  enemy.id === 'enemy.castGuard' && enemy.isTarget && enemy.aware && !enemy.passive

/** 병사는 플레이어를 마주 보는 줄에 제 칸을 잡는다. 앞줄부터 가까운 순으로 채운다. 혼자면 false다 */
function march(ctx: SimContext, index: number): boolean {
  const { enemies, player } = ctx.state
  const me = enemies.items[index]
  if (!canGoStraight(ctx, me, index)) return false
  squad.length = 0
  let x = 0
  let z = 0
  for (const each of enemies.items) {
    if (!isGuard(each) || distance(each, me) > RANKS.reach) continue
    squad.push({ enemy: each, away: distance(each, player), aside: 0 })
    x += each.x
    z += each.z
  }
  const middle = { x: x / squad.length, z: z / squad.length }
  const away = distance(middle, player)
  if (squad.length < 2 || away < 1) return false
  const front = angleTo(player, middle)
  squad.sort((a, b) => a.away - b.away)
  const row = Math.floor(squad.findIndex(({ enemy }) => enemy === me) / RANKS.row)
  const line = squad.slice(row * RANKS.row, (row + 1) * RANKS.row)
  for (const each of line) each.aside = angleDelta(front, angleTo(player, each.enemy))
  line.sort((a, b) => a.aside - b.aside)
  const spot = line.findIndex(({ enemy }) => enemy === me) - (line.length - 1) / 2
  const hold = me.radius + ATTACKS['attack.guardThrust'].pick.max - 0.35
  const reach = Math.max(away - 1.5, hold) + row * RANKS.deep
  // 가까이서는 줄이 활처럼 휘어 모두의 창이 닿는다
  const angle = front + (spot * RANKS.apart) / reach
  const slot = { x: player.x + reach * Math.cos(angle), z: player.z + reach * Math.sin(angle) }
  takeSlot(ctx, index, slot)
  return true
}
const squad: { enemy: EnemyState; away: number; aside: number }[] = []

/** 내지르기 시작한 병사의 곁에서 닿는 병사가 같은 틱에 함께 내지른다. 토큰이 남은 만큼이다 */
export function joinThrust(ctx: SimContext, leader: number): void {
  const { state, world } = ctx
  const { enemies, player, tokens } = state
  const first = enemies.items[leader]
  if (first.attack !== 'attack.guardThrust') return
  const attack = ATTACKS['attack.guardThrust']
  let joined = 0
  for (let index = 0; index < enemies.items.length && joined < RANKS.joins; index++) {
    const enemy = enemies.items[index]
    if (enemy === first || !isGuard(enemy) || enemy.attack || enemy.frozen) continue
    if (enemy.restLeft > 0 || isDisabled(enemy) || enemy.push.left > 0) continue
    if (enemy.mode !== 'chase' && enemy.mode !== 'circle') continue
    if (distance(enemy, first) > RANKS.joinReach) continue
    if (distance(enemy, player) - enemy.radius > attack.pick.max + RANKS.slack) continue
    const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
    if (off > toRadians(2 * AI.aimDegrees.near) || wallBetween(world, enemy, player)) continue
    if (tokens.melee >= tokenLimit(state, 'melee')) return
    if (!beginAttack(ctx, index, attack, player)) return
    joined += 1
  }
}

/** 큰메꾼의 첫 내리침이 끝나면 조금 돌아서 더 넓은 둘째를 잇는다. 이었으면 true다 */
export function chainSledge(ctx: SimContext, index: number): boolean {
  const { enemies, player } = ctx.state
  const enemy = enemies.items[index]
  if (enemy.attack !== 'attack.sledgeFirst' || player.health <= 0) return false
  enemy.facing = turnToward(enemy.facing, angleTo(enemy, player), toRadians(35))
  return beginAttack(ctx, index, attackOf('attack.sledgeSecond'), player)
}

// ── 13단계 ──

/** 쓰러진 찌끼게가 남길 웅덩이의 피해. 남기지 않으면 0이다 */
export const puddleOf = (enemy: EnemyState): number =>
  enemy.id === 'enemy.slagCrab' && enemy.lastHit.source !== 'debug'
    ? strengthOf(enemy) * SLAG_PUDDLE.damageMul
    : 0

/** 주인 없는 예고를 놓는다. 칸이 없거나 이미 많으면 놓지 않는다 */
export function layPuddle(
  ctx: SimContext,
  { x, z, level }: Readonly<Vec2 & { level: number }>,
  damage: number,
): void {
  const { hazards } = ctx.state
  const { radius, ticks, most } = SLAG_PUDDLE
  const attack = 'foe.slagPuddle'
  if (hazards.items.filter((each) => each.alive && each.attack === attack).length >= most) return
  const index = hazards.acquire()
  if (index < 0) return
  const hazard = hazards.items[index]
  const shape = { kind: 'circle', radius } as const
  Object.assign(hazard, { attack, shape, x, z, facing: 0, ground: true, elapsed: 0 })
  Object.assign(hazard, { total: ticks, owner: null, level, damage })
  ctx.emit({
    ...{ type: 'telegraphStarted', hazard: { index, gen: hazard.gen }, attack, shape },
    ...{ x, z, facing: 0, ground: true, ticks },
  })
}
