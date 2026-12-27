import { ECHO_TIERS, type EchoData, type EchoLock } from '../../shared/echo.ts'
import { isThreatened } from '../ai/threat.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { atBell } from '../pond/use.ts'
import { remember } from '../pond/view.ts'
import { canEcho, isCleared, isTongueOpen } from './tier.ts'

type Place = Pick<SimContext, 'state' | 'world'>

/** 지금 단계를 고르지 못하는 까닭. 처음 한 번은 어디서나 고른다 */
export function echoLock({ state, world }: Place, run: RunState): EchoLock | null {
  if (state.boss?.fighting) return 'boss'
  if (run.altar || run.delve || isThreatened(state)) return 'foe'
  return run.echo && !atBell({ state, world }) ? 'notAtBell' : null
}

export function createEchoView(place: Place, run: RunState): () => EchoData | null {
  return remember(
    () => {
      const { tier, open, beaten, sites, named } = run.echo ?? {}
      const can = canEcho(run)
      return [can, tier, open, beaten, sites, named, can && echoLock(place, run)] as const
    },
    () => {
      if (!canEcho(run)) return null
      const { echo } = run
      const { tier = 0, open = 1, beaten = [], sites = [], named = [] } = echo ?? {}
      return {
        ...{ tier, open, most: ECHO_TIERS, beaten, sites, named },
        tongueOpen: !!echo && isTongueOpen(echo),
        cleared: !!echo && isCleared(echo),
        lock: echoLock(place, run),
        get ticks() {
          return run.echo?.ticks ?? 0
        },
        get kills() {
          return run.echo?.kills ?? 0
        },
      }
    },
  )
}
