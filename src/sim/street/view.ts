// 거리의 뷰. 보이는 값이 바뀔 때만 새로 만든다.
import { STREET_GATE } from '../../data/street.ts'
import { STREET_LAYOUT } from '../../data/world/streetLayout.ts'
import { STREET_MAP } from '../../data/world/streetMap.ts'
import type { PoiId } from '../../shared/ids.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { hasSlain } from '../echo/tier.ts'
import type { RunState } from '../pond/run.ts'
import { remember } from '../pond/view.ts'
import type { SimState } from '../state.ts'
import type { StreetData, StreetLogData } from '../view.ts'
import { isStreetOpen } from './state.ts'

const ELITES = (STREET_LAYOUT.handPacks ?? []).filter(({ members }) =>
  members.some(({ elite }) => elite),
).length

const ringerOf = (state: DeepReadonly<SimState>, run: RunState): StreetData['ringer'] => {
  if (state.boss?.boss === 'boss.oldRinger') return state.boss.fighting ? 'fight' : 'wait'
  const isDown = run.echo ? hasSlain(run.echo, 'boss.oldRinger') : !!run.ringerDown
  return isDown ? 'down' : 'shut'
}

export function createStreetView(
  state: DeepReadonly<SimState>,
  run: RunState,
): () => StreetData | null {
  return remember(
    () => {
      const { street } = run
      if (!street?.inside) return [null] as const
      const { land, chests, read } = street
      return [
        ...[street, land.rung.length, land.deadElites.length, chests.length, read],
        ringerOf(state, run),
      ] as const
    },
    () => {
      const { street } = run
      if (!street?.inside) return null
      const { land, chests, read } = street
      return {
        ...{ map: STREET_MAP, bell: land.rung.length > 0, read },
        chests: STREET_MAP.chests.map(({ id }) => chests.includes(id as PoiId)),
        ...{ elites: land.deadElites.length, elitesTotal: ELITES },
        ringer: ringerOf(state, run),
      }
    },
  )
}

export function createStreetLogView(
  state: DeepReadonly<SimState>,
  run: RunState,
): () => StreetLogData {
  const read = () => {
    const { street } = run
    return [
      isStreetOpen(run, state.land?.beaten.length ?? 0),
      ...[street?.entered ?? 0, !!street?.land.rung.length, street?.read ?? false],
      ...[street?.chests.length ?? 0, street?.land.deadElites.length ?? 0],
    ] as [boolean, number, boolean, boolean, number, number]
  }
  return remember(read, () => {
    const [open, entered, rung, seen, chests, elites] = read()
    return { open, gate: STREET_GATE, entered, rung, read: seen, chests, elites }
  })
}
