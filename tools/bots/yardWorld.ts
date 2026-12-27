// 숯어미의 터만 있는 작은 땅. 시험과 봇이 쓴다. 터의 크기와 어귀의 자리는 02의 10절과 같다.
import { CHAR_MOTHER } from '../../src/data/bosses.ts'
import type { Structure } from '../../src/data/world/structures.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import { TAU } from '../../src/shared/math.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'

const CENTER = { x: 64, z: 72 }
/** 문서의 (136, 778) − (124, 800) */
const MOUTH = { x: 12, z: -22 }
const ENTRANCE = { x: CENTER.x + MOUTH.x, z: CENTER.z + MOUTH.z }
const FACING = Math.atan2(MOUTH.z, MOUTH.x)

/** 어귀 쪽만 트인 둥근 담 */
const POSTS = 60
const wall = Array.from({ length: POSTS }, (_, i): Structure => {
  const angle = (i / POSTS) * TAU
  const away = CHAR_MOTHER.yardRadius + 2
  return {
    ...{ kind: 'filler', x: away * Math.cos(angle), z: away * Math.sin(angle) },
    ...{ facing: angle + Math.PI / 2, width: 2.6, height: 1.2, depth: 0.8 },
  }
}).filter((_, i) => i > 2 && i < POSTS - 2)

const corner = (x: number, z: number): Vec2 => ({ x, z })

const LAYOUT: WorldLayout = {
  ...{ size: 128, edgeBand: 8, cornerCut: 20, start: { x: ENTRANCE.x + 4, z: ENTRANCE.z - 8 } },
  regions: [
    {
      id: 'region.charWood',
      area: { polygon: [corner(0, 0), corner(128, 0), corner(128, 128), corner(0, 128)] },
      ...{ mediums: { water: 35, oil: 0, ash: 65 }, terrain: 'flat', scatter: [] },
      ...{ packs: { onRoadGap: [40, 50], offRoadGap: [60, 80] }, packTable: [], roadElites: [] },
    },
  ],
  roads: [],
  pois: [
    {
      ...{ id: 'poi.charMotherYard', kind: 'foremanYard', region: 'region.charWood' },
      ...{ district: null, at: CENTER, facing: FACING, template: 'yard' },
      ...{ main: true, boss: 'boss.charMother' },
    },
  ],
  templates: { yard: { radius: CHAR_MOTHER.yardRadius + 3, structures: wall, spawns: [] } },
  gates: [
    {
      ...{ id: 'gate.charMotherYard', kind: 'yardGate', at: ENTRANCE, facing: FACING, width: 6.8 },
      ...{ opens: { need: 'noWedgeInHand' }, yard: 'poi.charMotherYard' },
    },
  ],
  ...{ banks: [], barriers: [], districts: [], courtyard: null, heatables: [] },
  ...{ windZones: [], quietZones: [], packs: [], handPacks: [] },
}

export const YARD = { center: CENTER, entrance: ENTRANCE, poi: 'poi.charMotherYard' } as const
export const createYardWorld = (): GeneratedWorld =>
  generateWorld(LAYOUT, { terrains: { flat: { height: () => 0 } } })
