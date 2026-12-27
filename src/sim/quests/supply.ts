// 그 지역에 그 적이 한 번에 몇이나 서는가. 되울림은 단계마다 무리에 다른 적을 섞으므로, 사냥의 수를 이것에 맞춘다.
import type { ReadyEnemyId } from '../../data/enemies.ts'
import type { EnemyId, RegionId } from '../../shared/ids.ts'
import { STREET_REGION } from '../../shared/street.ts'
import { echoRoster } from '../echo/roster.ts'
import { streetLand } from '../street/world.ts'
import type { Land } from '../world/land.ts'
import { isPit } from '../world/pits.ts'
import type { SimWorld } from '../world/world.ts'

/** 땅과 단계가 같으면 늘 같다 */
const known = new WeakMap<Land['spawns'], Map<string, ReadonlyMap<EnemyId, number>>>()

/** 다 섰을 때의 수다. 마을 둘레의 굴에 숨은 무리는 뺀다 */
export function supplyOf(
  world: SimWorld,
  region: RegionId,
  enemy: ReadyEnemyId,
  tier: number,
): number {
  const land = region === STREET_REGION ? streetLand() : world.land
  if (!land) return 0
  const { spawns, layout } = land
  const tables = known.get(spawns) ?? new Map<string, ReadonlyMap<EnemyId, number>>()
  known.set(spawns, tables)
  const key = `${region} ${tier}`
  const found = tables.get(key)
  if (found) return found.get(enemy) ?? 0
  const table = new Map<EnemyId, number>()
  for (const spawn of spawns) {
    if (layout.regions[spawn.region]?.id !== region || isPit(spawn.place)) continue
    for (const each of echoRoster(spawn, spawn.members, tier)) {
      table.set(each.enemy, (table.get(each.enemy) ?? 0) + 1)
    }
  }
  tables.set(key, table)
  return table.get(enemy) ?? 0
}
