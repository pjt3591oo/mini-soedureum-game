// 사건의 적을 둘레에 세운다. 자리와 원형은 시드로 정하고 전투의 난수를 쓰지 않는다.
import type { ReadyEnemyId } from '../../data/enemies.ts'
import { MEDIUM_IDS } from '../../data/mediums.ts'
import { hash } from '../../shared/hash.ts'
import type { RegionId } from '../../shared/ids.ts'
import { TAU } from '../../shared/math.ts'
import { spawnEnemy } from '../ai/spawn.ts'
import type { SimContext } from '../context.ts'
import { regionAt } from '../pond/rewards.ts'
import { canGo } from '../world/collide.ts'
import type { FieldEventState } from './state.ts'

type Four = readonly [ReadyEnemyId, ReadyEnemyId, ReadyEnemyId, ReadyEnemyId]
/** 지역마다의 네 종 */
const LOCALS: Readonly<Record<RegionId, Four>> = {
  'region.pondVillage': ['enemy.mudHopper', 'enemy.gaffer', 'enemy.mireLurker', 'enemy.netCaster'],
  'region.charWood': ['enemy.charHound', 'enemy.logThrower', 'enemy.stumpling', 'enemy.branchHorn'],
  'region.slagFlat': ['enemy.slagCrab', 'enemy.spewer', 'enemy.oilLeech', 'enemy.slagRoller'],
  'region.coldRidge': ['enemy.galeKite', 'enemy.frostBell', 'enemy.icicleBack', 'enemy.rimeStilt'],
  // 큰메꾼은 사건의 떼에 서지 않는다. 둘째 자리도 병사다
  'region.greatFoundry': ['enemy.castGuard', 'enemy.castGuard', 'enemy.craneHook', 'enemy.moldMaw'],
  // 거리에서는 사건이 나지 않는다. 표를 채우는 값이다
  'region.sunkenStreet': [
    'enemy.castGuard',
    'enemy.castGuard',
    'enemy.castGuard',
    'enemy.castGuard',
  ],
}
/** 여덟 자리를 돌아가며 채운다. 다섯이 그 지역의 적이고 셋째만 둘이다 */
const formsAt = (region: RegionId | null): readonly ReadyEnemyId[] => {
  const [first, second, third, fourth] = LOCALS[region ?? 'region.greatFoundry']
  return [
    ...([first, 'enemy.shambler', second, third] as const),
    ...([fourth, 'enemy.sparker', third, 'enemy.lidbearer'] as const),
  ]
}
/** 넷에 하나만 온전하고 나머지는 졸개로 서는 원형이 아닌 것. 부싯돌이는 스스로 약하고 뚜껑지기는 늘 온전하다 */
const WHOLE: readonly ReadyEnemyId[] = ['enemy.sparker', 'enemy.lidbearer']
const TRIES = 12

/** `count`체를 세우고 선 칸의 번호를 돌려준다. 자리가 없는 것은 건너뛴다 */
export function callCrowd(
  ctx: SimContext,
  event: FieldEventState,
  count: number,
  [least, most]: readonly [number, number],
  wave: number,
): number[] {
  const { world, state } = ctx
  const made: number[] = []
  const forms = formsAt(regionAt(ctx, event))
  for (let i = 0; i < count; i++) {
    const seed = hash(state.playTicks, event.kills, wave, i, 'crowd')
    const id = forms[(i + wave) % forms.length]
    for (let k = 0; k < TRIES; k++) {
      const angle = ((i + (hash(seed, k) % 100) / 100) / count + k / TRIES) * TAU
      const away = least + ((hash(seed, k, 'away') % 100) / 100) * (most - least)
      const [dx, dz] = [away * Math.cos(angle), away * Math.sin(angle)]
      const at = { x: event.x + dx, z: event.z + dz }
      if (world.walk.clearanceAt(at.x, at.z) < 1) continue
      // 가운데에서 곧장 닿는 자리만 쓴다. 담이나 물 너머에 서지 않는다
      if (!canGo(world, at.x, at.z, -dx * 0.6, -dz * 0.6, 0.3)) continue
      const minor = !WHOLE.includes(id) && (i + wave) % 5 !== 0
      const slot = spawnEnemy(ctx, {
        ...{ id, ...at, medium: MEDIUM_IDS[seed % MEDIUM_IDS.length], level: event.level },
        ...{ aware: true, passive: false },
        ...(minor && { minor: true as const }),
      })
      if (slot < 0) return made
      event.members.push({ index: slot, gen: state.enemies.items[slot].gen })
      made.push(slot)
      break
    }
  }
  return made
}
