// 모루등과 굴림바퀴와 옛 종지기의 터만 있는 작은 땅. 시험이 쓴다. 되울림 2단계부터 들판에 서는 터와 같은 꼴이고, 굴의 마지막 방처럼 둥근 벽이 두른다.
import { YARDS } from '../../src/data/bosses.ts'
import type { Structure } from '../../src/data/world/structures.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import type { DeepBossId, StreetBossId } from '../../src/shared/ids.ts'
import { TAU } from '../../src/shared/math.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'

const CENTER = { x: 64, z: 60 }
const POSTS = 66
const POI = 'poi.bellowsYard'

export const DEEP_YARD = { center: CENTER, poi: POI } as const

/** 옛 종지기의 마당에 매단 종 셋 */
const BELLS = [0.5, 2.6, 4.7].map((angle) => ({
  kind: 'ringerBell' as const,
  at: { x: CENTER.x + 10 * Math.cos(angle), z: CENTER.z + 10 * Math.sin(angle) },
}))

/** 남쪽만 트인 둥근 담 */
const wall = (away: number) =>
  Array.from({ length: POSTS }, (_, i): Structure => {
    const angle = Math.PI / 2 + (i / POSTS) * TAU
    return {
      ...{ kind: 'filler', x: away * Math.cos(angle), z: away * Math.sin(angle) },
      ...{ facing: angle + Math.PI / 2, width: 2.6, height: 1.2, depth: 0.8 },
    }
  }).filter((_, i) => i > 2 && i < POSTS - 2)

export function createDeepWorld(boss: DeepBossId | StreetBossId): GeneratedWorld {
  const { yardRadius } = YARDS[boss]
  const layout: WorldLayout = {
    ...{ size: 128, edgeBand: 8, cornerCut: 20, start: { x: CENTER.x, z: CENTER.z + 26 } },
    regions: [
      {
        id: 'region.coldRidge',
        area: {
          polygon: [
            { x: 0, z: 0 },
            { x: 128, z: 0 },
            { x: 128, z: 128 },
            { x: 0, z: 128 },
          ],
        },
        ...{ mediums: { water: 70, oil: 10, ash: 20 }, terrain: 'flat', scatter: [] },
        ...{ packs: { onRoadGap: [40, 50], offRoadGap: [60, 80] }, packTable: [], roadElites: [] },
      },
    ],
    pois: [
      {
        ...{ id: POI, kind: 'foremanYard', region: 'region.coldRidge' },
        ...{ district: null, at: CENTER, facing: 0, template: 'yard', main: true, boss },
      },
    ],
    templates: { yard: { radius: yardRadius + 3, structures: wall(yardRadius + 2), spawns: [] } },
    ...{ roads: [], gates: [], banks: [], barriers: [], districts: [], courtyard: null },
    heatables: boss === 'boss.oldRinger' ? BELLS : [],
    ...{ windZones: [], quietZones: [], packs: [], handPacks: [] },
  }
  return generateWorld(layout, { terrains: { flat: { height: () => 0 } } })
}
