// 습격받는 수레. 수레는 길을 막는 몸이고, 곁에 붙은 적이 버팀을 깎는다.
import { SIEGE } from '../../data/fieldEvents.ts'
import { moduleAt, type Structure } from '../../data/world/structures.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleTo } from '../../shared/math.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { enterMode } from '../ai/attacks.ts'
import { stand, walkTo } from '../ai/steer.ts'
import { isDisabled } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { collidersOf, distanceToCollider } from '../world/collide.ts'
import type { Collider } from '../world/world.ts'
import { callCrowd } from './crowd.ts'
import type { FieldEventState } from './state.ts'

/** 수레의 구조물. 결과를 보이는 동안까지 서 있다 */
export const cartOf = ({ x, z, facing }: DeepReadonly<FieldEventState>): Structure =>
  moduleAt('siegeCart', { x, z }, facing)
export const cartCollider = (event: DeepReadonly<FieldEventState>): Collider =>
  collidersOf(cartOf(event))[0]

export function startSiege(ctx: SimContext, event: FieldEventState): void {
  sendWave(ctx, event)
}

function sendWave(ctx: SimContext, event: FieldEventState): void {
  const wave = event.wave
  const made = callCrowd(ctx, event, SIEGE.waves[wave], SIEGE.ring, wave)
  made.forEach((slot, i) => {
    if (i < made.length * SIEGE.siegers) ctx.state.enemies.items[slot].sieger = true
  })
  event.wave += 1
  event.next = SIEGE.every
  const { id, x, z } = event
  ctx.emit({ type: 'fieldEventWave', event: id, wave, count: made.length, x, z })
}

/** 5단계. 수레로 가서 붙는다. 맞았거나 수레가 없으면 플레이어를 쫓는다 */
export function seekCart(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  const event = ctx.state.run?.fieldEvent
  if (event?.id !== 'event.siege' || event.stage !== 'run' || enemy.health < enemy.healthMax) {
    delete enemy.sieger
    return false
  }
  if (enemy.mode !== 'chase') enterMode(enemy, 'chase')
  if (isBeside(event, enemy)) {
    stand(enemy)
    enemy.facing = angleTo(enemy, event)
  } else walkTo(ctx, index, event)
  return true
}

const isBeside = (
  event: FieldEventState,
  { x, z, radius }: { x: number; z: number; radius: number },
): boolean => distanceToCollider({ x, z }, cartCollider(event)) - radius <= SIEGE.reach

/** 지켰으면 true, 부서졌으면 false, 아직이면 null이다 */
export function tickSiege(ctx: SimContext, event: FieldEventState): boolean | null {
  const { state } = ctx
  if (state.worldTicks) {
    const collider = cartCollider(event)
    let count = 0
    for (const each of event.members) {
      const enemy = state.enemies.get(each)
      if (!enemy?.sieger || isDisabled(enemy)) continue
      if (distanceToCollider(enemy, collider) - enemy.radius <= SIEGE.reach) count += 1
    }
    if (count > 0) {
      event.health = Math.max(event.health - (count * SIEGE.gnaw) / TICKS_PER_SEC, 0)
      if (event.left % SIEGE.tell === 0) {
        const { x, z } = event
        ctx.emit({ type: 'cartStruck', health01: event.health / SIEGE.health, x, z })
      }
    }
  }
  if (event.health <= 0) return false
  if (event.wave >= SIEGE.waves.length) return event.members.length === 0 ? true : null
  event.next -= 1
  if (event.next <= 0 || event.members.length <= SIEGE.callAt) sendWave(ctx, event)
  return null
}
