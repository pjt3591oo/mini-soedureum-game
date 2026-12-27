import { BOIL } from '../../data/player.ts'
import { FIRST_WAVE_TICKS, REST_TICKS, WAVE_SIZES } from '../../data/waves.ts'
import {
  ARENA_CENTER,
  ARENA_GROUND,
  ARENA_SIZE,
  ARENA_SPAWN_DISTANCE,
  ARENA_STRUCTURES,
  ARENA_WORLD,
} from '../../data/world/arena.ts'
import { collidersOf } from '../world/collide.ts'
import { createSimWorld, type SimWorld } from '../world/world.ts'

export interface ArenaOptions {
  /** 이 수의 무리만 되풀이한다(주소의 foes). 빼면 소·중·대를 차례로 낸다 */
  foes?: number
  /** 봇과 측정은 표준 교전 세트('measure': 4·8·15체, 15~20 m, 650틱)로 잰다 */
  pace?: keyof typeof REST_TICKS
  /** 처음 하는 사람의 회차다. 첫 끓음 창이 안내를 읽는 동안 멈춰 있는다 */
  guided?: boolean
}

/** 전투 방의 sim 월드. 충돌체는 render가 그리는 `ARENA_STRUCTURES`에서 나온다 */
export function createArenaWorld({
  foes,
  pace = 'play',
  guided = false,
}: ArenaOptions = {}): SimWorld {
  return createSimWorld({
    def: ARENA_WORLD,
    colliders: ARENA_STRUCTURES.flatMap(collidersOf),
    area: ARENA_GROUND,
    arena: {
      center: ARENA_CENTER,
      size: ARENA_SIZE,
      spawnDistance: ARENA_SPAWN_DISTANCE[pace],
      firstWaveTicks: FIRST_WAVE_TICKS,
      sizes: WAVE_SIZES[pace],
      firstBoilTicks: guided ? BOIL.firstWaitTicks : 0,
      restTicks: REST_TICKS[pace],
      fixedCount: foes ?? null,
    },
  })
}
