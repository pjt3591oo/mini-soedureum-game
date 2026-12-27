// 끓음 창(01의 5.5절, 06의 11.5절). 상태는 `player.boil`과 `player.boilLeft`다.
import { enemyOf } from '../../data/enemies.ts'
import { BOIL, HEAT } from '../../data/player.ts'
import { UNIQUE } from '../../data/uniques.ts'
import { distance } from '../../shared/math.ts'
import type { BoilEnd } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { staggerPlayer } from '../player/hurt.ts'
import { setHeat } from './heat.ts'
import { burstFizzle } from './rattles.ts'

/** 고른 끓음(문양)의 헛김이 남기는 열기(02의 14절) */
const EVEN_HEAT = 750

/** 담글 수 있는 적. 나방과 달굼 사물은 아니다. 감지했는지는 따지지 않는다 */
export const canQuench = (enemy: EnemyState): boolean =>
  enemy.isTarget && enemyOf(enemy.id).quenchable

/** 이 적이 있어야 창이 흐른다. 거리는 중심끼리 잰다 */
const hasFuel = ({ state: { player, enemies } }: SimContext): boolean =>
  enemies.items.some((enemy) => canQuench(enemy) && distance(enemy, player) <= BOIL.reach)

/** 열기가 1,000에 닿은 순간 `setHeat`가 부른다 */
export function openBoil(ctx: SimContext): void {
  const { player, run } = ctx.state
  if (player.boil.state !== 'none') return
  player.boilLeft = player.rules.boilTicks
  if (run) {
    const more = uniqueWorn(run, 'unique.deafHood') ? UNIQUE.deafHood.boilMore : 0
    player.boilLeft = Math.round(player.boilLeft * (1 + more))
    player.boilTotal = player.boilLeft
  }
  player.boil.left01 = 1
  player.boil.state = 'running'
  ctx.emit({ type: 'boilOpened', x: player.x, z: player.z })
  if (!hasFuel(ctx)) holdBoil(ctx)
}

/** 창을 멈춘다. 고정이 풀리고 감쇠의 유예를 이 틱부터 새로 센다 */
function holdBoil(ctx: SimContext): void {
  const { tick, player } = ctx.state
  player.boil.state = 'held'
  player.boilHeldAt = tick
  ctx.emit({ type: 'boilHeld', x: player.x, z: player.z })
}

/** 창을 닫는다. 열기는 부르는 쪽이 정한다. 끓고 있지 않으면 아무 일도 없다 */
export function endBoil(ctx: SimContext, reason: BoilEnd): void {
  const { player } = ctx.state
  if (player.boil.state === 'none') return
  player.boil.state = 'none'
  player.boil.left01 = 0
  player.boilLeft = 0
  player.boilWait = 0
  ctx.emit({ type: 'boilEnded', reason, x: player.x, z: player.z })
}

/** 12단계의 뒷부분. 담금 동작이 멈춰 둔 창(`quenching`)은 흐르지 않는다 */
export function tickBoil(ctx: SimContext): void {
  const { player } = ctx.state
  const { boil } = player
  if (boil.state === 'none' || boil.state === 'quenching' || player.health <= 0) return
  if (player.heat < HEAT.max) {
    endBoil(ctx, 'cooled')
    return
  }
  const fuel = hasFuel(ctx)
  if (boil.state === 'running' && !fuel) holdBoil(ctx)
  else if (boil.state === 'held' && fuel) {
    boil.state = 'running'
    ctx.emit({ type: 'boilResumed', x: player.x, z: player.z })
  }
  if (boil.state !== 'running') return
  // 첫 창은 안내를 읽는 동안 흐르지 않는다
  if (player.boilWait > 0) {
    player.boilWait -= 1
    return
  }

  player.boilLeft -= 1
  boil.left01 = player.boilLeft / (player.boilTotal ?? player.rules.boilTicks)
  if (player.boilLeft > 0) return
  // 헛김. 뜨임의 경직 면역은 듣지 않고, 구르는 중이면 구르기가 끝난 뒤에 굳는다
  endBoil(ctx, 'fizzle')
  const burst = burstFizzle(ctx)
  // 고른 끓음은 식어도 황열에 머물고 굳지 않는다. 끓는 솥귀를 달았으면 솥귀가 먼저다
  const even = !burst && !!ctx.state.run?.engravings.includes('engraving.evenBoil')
  setHeat(ctx, even ? EVEN_HEAT : 0)
  if (!burst && !even) staggerPlayer(ctx, BOIL.fizzleStaggerTicks)
}
