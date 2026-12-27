// 몰아치기(01의 8.9절). 처치가 이어지는 수를 세고, 25마다 쇳울림을 예약한다(터뜨리는 것은 combat/spreeBurst.ts). 저장하지 않는다.
import { DELVE_HELP } from '../../data/delve.ts'
import { SPREE } from '../../data/spree.ts'
import type { SpreeView } from '../../shared/spree.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { dropOrbs } from './orbs.ts'
import type { RunState } from './run.ts'

/** 이보다 짧게 끊긴 것은 알리지 않는다 */
const TOLD_FROM = SPREE.steps[1].from

export interface SpreeState extends SpreeView {
  count: number
  step: number
  /** 남은 세계 틱. 슬로모 동안에는 늦게 준다 */
  left: number
  best: number
  /** 다음 8단계에 터질 쇳울림의 처치 수. 없으면 0이다 */
  burst: number
}
export const createSpree = (): SpreeState => ({ count: 0, step: 0, left: 0, best: 0, burst: 0 })

export const stepAt = (count: number): number =>
  SPREE.steps.findLastIndex(({ from }) => count >= from)

/** 지금 단이 더하는 비율. 회차가 없는 전투 방은 늘 첫 단이다 */
export const spreeOf = (run: Pick<RunState, 'spree'> | null | undefined) =>
  SPREE.steps[run?.spree.step ?? 0]

/** 처치 하나를 센다. `payKill`이 가장 먼저 부른다. 졸개도 한 마리다. 생명 방울도 여기서 떨어진다 */
export function countKill(ctx: SimContext, run: RunState, enemy: EnemyState): void {
  const { player } = ctx.state
  dropOrbs(ctx, run, enemy)
  // 함께 쓰러졌으면 이어질 것이 없다
  if (player.health <= 0) return
  const { spree } = run
  spree.count += 1
  spree.left = SPREE.keepTicks
  spree.best = Math.max(spree.best, spree.count)
  // 한 틱에 여럿을 죽여 두 번을 넘어도 한 번만 터진다
  if (spree.count % SPREE.burst.every === 0) spree.burst = spree.count
  const step = stepAt(spree.count)
  if (step === spree.step) return
  spree.step = step
  ctx.emit({ type: 'spreeRaised', step, count: spree.count, x: player.x, z: player.z })
}

/** 14단계. 남은 시간을 줄이고 다 되면 끊는다 */
export function tickSpree(ctx: SimContext, run: RunState): void {
  const { spree } = run
  if (!ctx.state.worldTicks || spree.count === 0) return
  const { longSpree } = DELVE_HELP
  const slow = run.delve?.pick.help === 'help.longSpree'
  if (slow && ctx.state.tick % longSpree.every === 0) return
  spree.left -= 1
  if (spree.left <= 0) endSpree(ctx, run)
}

/** 끊는다. 시간이 다 됐거나 쓰러졌을 때다. 기록은 남는다 */
export function endSpree(ctx: SimContext, run: RunState): void {
  const { spree } = run
  const { count } = spree
  const { x, z } = ctx.state.player
  Object.assign(spree, { count: 0, step: 0, left: 0, burst: 0 })
  if (count >= TOLD_FROM) ctx.emit({ type: 'spreeEnded', count, x, z })
}
