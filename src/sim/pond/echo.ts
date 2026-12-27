// 되울림 정예(02의 9.4절). 죽은 자리에 예고가 차고 터진다. 어떻게 죽여도 같고 적은 다치지 않는다.
import { enemyDamage } from '../../data/balance.ts'
import { ECHO } from '../../data/places.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { angleTo } from '../../shared/math.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { hitPlayer } from '../player/hurt.ts'
import { overlapsShape } from '../world/shapes.ts'

/** 13단계. 주인이 이미 없으므로 `owner`는 null이고 레벨을 예고에 적는다 */
export function leaveEcho(ctx: SimContext, { elite, elite2, level, x, z }: EnemyState): void {
  if (elite !== 'elite.echoing' && elite2 !== 'elite.echoing') return
  const { hazards } = ctx.state
  const index = hazards.acquire()
  if (index < 0) return
  const hazard = hazards.items[index]
  const attack = 'elite.echoing'
  const shape = { kind: 'circle', radius: ECHO.radius } as const
  Object.assign(hazard, { attack, shape, x, z, facing: 0, ground: true, elapsed: 0 })
  Object.assign(hazard, { total: ECHO.ticks, owner: null, level })
  hazard.damage = enemyDamage(level) * ECHO.damageMul
  const ref = { index, gen: hazard.gen }
  ctx.emit({
    ...{ type: 'telegraphStarted', hazard: ref, attack, shape },
    ...{ x, z, facing: 0, ground: true, ticks: ECHO.ticks },
  })
}

/** 10단계(세계 틱). 끊을 수 없다. 다 차면 한 번 판정한다 */
export function resolveEcho(ctx: SimContext, index: number): void {
  const { hazards, player } = ctx.state
  const hazard = hazards.items[index]
  hazard.elapsed += 1
  if (hazard.elapsed < hazard.total) return
  const { attack, shape, x, z, facing, ground, damage, level = 1, gen } = hazard
  if (!shape) return
  const reached = overlapsShape(shape, x, z, facing, player.x, player.z, PLAYER_RADIUS)
  const blow = { damage, level, facing: angleTo(hazard, player), ground, attack }
  const hit = reached && hitPlayer(ctx, blow) === 'hit'
  hazards.release(index)
  const ref = { index, gen }
  ctx.emit({ type: 'attackStruck', hazard: ref, attack, shape, x, z, facing, ground, hit })
}
