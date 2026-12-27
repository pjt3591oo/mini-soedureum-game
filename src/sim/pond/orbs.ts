// 생명 방울(01의 8.9절). 죽은 자리에 떨어지고, 가까이 가면 끌려와 생명을 조금 채운다. 저장하지 않는다.
import { DELVE_HELP } from '../../data/delve.ts'
import { isElite } from '../../data/enemies.ts'
import { ORBS } from '../../data/spree.ts'
import { distance, TAU } from '../../shared/math.ts'
import { nextInt } from '../../shared/rng.ts'
import type { OrbData } from '../../shared/spree.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import type { Pool } from '../pools.ts'
import { placeBody } from '../world/collide.ts'
import type { RunState } from './run.ts'

export class OrbState implements OrbData {
  alive = false
  gen = 0
  x = 0
  y = 0
  z = 0
  px = 0
  py = 0
  pz = 0
  /** 떨어진 뒤의 틱과, 끌려오기 시작한 뒤의 틱 */
  age = 0
  pulled = 0
}

/** 벽 속에 놓이지 않게만 하는 반경과, 여럿을 벌리는 거리(m) */
const RADIUS = 0.2
const SPREAD = 0.9

/** 빈 칸. 가득 찼으면 가장 오래된 것을 지운다 */
function takeSlot(orbs: Pool<OrbState>): number {
  const free = orbs.acquire()
  if (free >= 0) return free
  const oldest = orbs.items.reduce((found, each) => (each.age > found.age ? each : found))
  orbs.release(orbs.items.indexOf(oldest))
  return orbs.acquire()
}

/** 죽은 자리에 떨어뜨린다. 정예는 늘 셋이다. 저장하는 전리품의 난수를 쓰지 않는다 */
export function dropOrbs(ctx: SimContext, { orbs, delve }: RunState, enemy: EnemyState): void {
  const chance =
    ORBS.chance + (delve?.pick.help === 'help.moreOrbs' ? DELVE_HELP.moreOrbs.chance : 0)
  const { id, elite, x, z } = enemy
  const count = isElite({ id, elite })
    ? ORBS.elite
    : nextInt(ctx.state.rng.ai, 100) < chance
      ? 1
      : 0
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * TAU
    const away = count > 1 ? SPREAD : 0
    const spot = { x: x + away * Math.cos(turn), z: z + away * Math.sin(turn) }
    placeBody(ctx.world, spot, RADIUS)
    const y = ctx.world.land?.heightAt(spot.x, spot.z) ?? 0
    const orb = orbs.items[takeSlot(orbs)]
    const at = { x: spot.x, y, z: spot.z, px: spot.x, py: y, pz: spot.z }
    Object.assign(orb, at, { age: 0, pulled: 0 })
  }
}

/** 14단계(플레이어 틱). 끌려오기 시작하면 닿을 때까지 따라온다. 생명이 가득해도 줍는다 */
export function tickOrbs(ctx: SimContext, { orbs }: RunState): void {
  const { player } = ctx.state
  const { settleTicks, startStep, gainStep, maxStep, touch } = ORBS.pull
  for (let index = 0; index < orbs.items.length; index++) {
    const orb = orbs.items[index]
    if (!orb.alive) continue
    Object.assign(orb, { px: orb.x, py: orb.y, pz: orb.z })
    orb.age += 1
    if (orb.age > ORBS.lifeTicks) {
      orbs.release(index)
      continue
    }
    if (player.health <= 0) {
      orb.pulled = 0
      continue
    }
    if (orb.age <= settleTicks) continue
    const gap = distance(orb, player)
    if (orb.pulled === 0 && gap > ORBS.reach) continue
    const step = Math.min(startStep + gainStep * orb.pulled, maxStep)
    orb.pulled += 1
    if (gap > step + touch) {
      orb.x += ((player.x - orb.x) / gap) * step
      orb.z += ((player.z - orb.z) / gap) * step
      orb.y = ctx.world.land?.heightAt(orb.x, orb.z) ?? 0
      continue
    }
    orbs.release(index)
    const heal = Math.min(ORBS.heal * player.healthMax, player.healthMax - player.health)
    player.health += heal
    ctx.emit({ type: 'orbTaken', heal, x: player.x, z: player.z })
  }
}
