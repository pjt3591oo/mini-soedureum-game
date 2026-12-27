// 못물병(01의 8.4절).
import { FLASK, HEAT } from '../../data/player.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { atMotionTick, startMotion } from '../player/motion.ts'
import { endBoil } from './boil.ts'
import { cleanse } from './effects.ts'
import { loseHeat, setHeat } from './heat.ts'

/** 6단계에서 마신다. 생명은 누른 틱에 차고, 가득해도 마실 수 있다. 비었으면 빈 병 소리만 난다 */
export function startFlask(ctx: SimContext): boolean {
  const { player } = ctx.state
  if (player.flask.charges === 0) {
    ctx.emit({ type: 'useDenied', intent: 'flask', reason: 'empty', blocker: null })
    return false
  }
  startMotion(player, 'flask', FLASK.ticks)
  player.flask.charges -= 1
  const heal = FLASK.heal * (1 + (player.gear?.flaskHeal ?? 0))
  const healed = Math.min(heal * player.healthMax, player.healthMax - player.health)
  player.health += healed
  const { run } = ctx.state
  if (uniqueWorn(run, 'unique.ladleBuckle') && run && cleanse(ctx, run)) {
    ctx.emit({ type: 'uniqueFired', unique: 'unique.ladleBuckle', x: player.x, z: player.z })
  }
  ctx.emit({ type: 'flaskUsed', left: player.flask.charges, healed })
  return true
}

/** 9단계. 마신 틱의 열기 비용. 끓음은 헛김 없이 끝난다 */
export function resolveFlask(ctx: SimContext): void {
  const { player } = ctx.state
  if (!atMotionTick(player, 'flask', 1)) return
  // 국자 버클. 열기를 잃지 않고 끓음도 이어진다
  if (uniqueWorn(ctx.state.run, 'unique.ladleBuckle')) return
  if (player.boil.state === 'none') loseHeat(ctx, FLASK.heatCost)
  else {
    endBoil(ctx, 'flask')
    setHeat(ctx, HEAT.max - FLASK.heatCost)
  }
}

/** 완전 담금이 1회분을 채운다. 가득이면 잠금도 시작하지 않는다 */
export function chargeFlask(ctx: SimContext): void {
  const { player } = ctx.state
  const { flask } = player
  if (player.flaskLock > 0 || flask.charges >= flask.max) return
  flask.charges += 1
  player.flaskLock = FLASK.lockTicks
  ctx.emit({ type: 'flaskCharged', left: flask.charges })
}
