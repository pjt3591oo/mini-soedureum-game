// 솥지기의 터만 있는 작은 땅. 시험과 봇이 쓴다. 터의 크기와 어귀의 자리는 02의 3·10절과 같다. 배치 자료와 무관하다.
import { CAULDRON_KEEPER } from '../../src/data/bosses.ts'
import type { Structure } from '../../src/data/world/structures.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import { TAU } from '../../src/shared/math.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'

const CENTER = { x: 72, z: 58 }
/** 문서의 (886, 246) − (902, 230) */
const MOUTH = { x: -16, z: 16 }
const ENTRANCE = { x: CENTER.x + MOUTH.x, z: CENTER.z + MOUTH.z }
const FACING = Math.atan2(MOUTH.z, MOUTH.x)

/** 어귀 쪽만 트인 둥근 담 */
const POSTS = 66
const wall = Array.from({ length: POSTS }, (_, i): Structure => {
  const angle = (i / POSTS) * TAU
  const away = CAULDRON_KEEPER.yardRadius + 2
  return {
    ...{ kind: 'filler', x: away * Math.cos(angle), z: away * Math.sin(angle) },
    ...{ facing: angle + Math.PI / 2, width: 2.6, height: 1.2, depth: 0.8 },
  }
}).filter((_, i) => i > 2 && i < POSTS - 2)

const corner = (x: number, z: number): Vec2 => ({ x, z })
const POI = 'poi.keeperYard'

const LAYOUT: WorldLayout = {
  ...{ size: 128, edgeBand: 8, cornerCut: 20, start: { x: ENTRANCE.x - 8, z: ENTRANCE.z + 8 } },
  regions: [
    {
      id: 'region.slagFlat',
      area: { polygon: [corner(0, 0), corner(128, 0), corner(128, 128), corner(0, 128)] },
      ...{ mediums: { water: 20, oil: 70, ash: 10 }, terrain: 'flat', scatter: [] },
      ...{ packs: { onRoadGap: [40, 50], offRoadGap: [60, 80] }, packTable: [], roadElites: [] },
    },
  ],
  roads: [],
  pois: [
    {
      ...{ id: POI, kind: 'foremanYard', region: 'region.slagFlat' },
      ...{ district: null, at: CENTER, facing: FACING, template: 'yard' },
      ...{ main: true, boss: 'boss.cauldronKeeper' },
    },
  ],
  templates: { yard: { radius: CAULDRON_KEEPER.yardRadius + 3, structures: wall, spawns: [] } },
  gates: [
    {
      ...{ id: 'gate.keeperYard', kind: 'yardGate', at: ENTRANCE, facing: FACING, width: 6.8 },
      ...{ opens: { need: 'noWedgeInHand' }, yard: POI },
    },
  ],
  ...{ banks: [], barriers: [], districts: [], courtyard: null, heatables: [] },
  ...{ windZones: [], quietZones: [], packs: [], handPacks: [] },
}

export const KEEPER_YARD = { center: CENTER, entrance: ENTRANCE, poi: POI } as const
export const createKeeperWorld = (): GeneratedWorld =>
  generateWorld(LAYOUT, { terrains: { flat: { height: () => 0 } } })
