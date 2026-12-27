// 열기를 식히는 자리(01의 5.4절, 06의 11.3절). 큰풀무의 찬바람과 능선의 바람 구간이다. 둑은 `player.bankDepth`가 잰다.
import { CHILLING } from '../../data/enemies.ts'
import { GREAT_BELLOWS } from '../../data/greatBellows.ts'
import { WIND_ZONE } from '../../data/places.ts'
import { FOE_FIELDS } from '../../data/streetFoes.ts'
import { distance } from '../../shared/math.ts'
import { blownAt } from '../ai/bellowsYard.ts'
import { inSoot } from '../ai/foeFields.ts'
import type { SimContext } from '../context.ts'
import { insidePolygon } from '../world/geometry.ts'

/** 플레이어가 찬바람 속에 서 있다. 이 안에서는 열기를 얻지 못한다 */
export const inColdBlast = (ctx: SimContext): boolean => blownAt(ctx, ctx.state.player)

/** 지금 자리의 식힘(초당 0.1 단위). 겹치면 큰 것 하나다. 자리가 바뀌면 `player.drain`에 적고 알린다 */
export function feelDrain(ctx: SimContext): number {
  const { player } = ctx.state
  const { x, z } = player
  const zones = ctx.world.land?.layout.windZones ?? []
  const cause = inColdBlast(ctx)
    ? 'coldBlast'
    : inSoot(ctx.state)
      ? 'soot'
      : zones.some((zone) => insidePolygon(x, z, zone))
        ? 'windZone'
        : nearChilling(ctx)
          ? 'elite'
          : null
  if (cause !== (player.drain ?? null)) {
    player.drain = cause
    if (cause) ctx.emit({ type: 'coolDrainStarted', cause, x, z })
  }
  if (cause === 'coldBlast') return GREAT_BELLOWS.coolPerSec
  if (cause === 'soot') return FOE_FIELDS.soot.coolPerSec
  if (cause === 'elite') return CHILLING.coolPerSec
  return cause === 'windZone' ? WIND_ZONE.coolPerSec : 0
}

/** 살아 있는 식힘 정예의 둘레인가(02의 9.5절) */
const nearChilling = ({ state: { enemies, player } }: SimContext): boolean =>
  enemies.items.some(
    (each) =>
      each.isTarget && each.elite === 'elite.chilling' && distance(each, player) <= CHILLING.radius,
  )
