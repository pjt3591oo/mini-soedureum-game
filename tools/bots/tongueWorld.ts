// 먼동종 앞의 전장만 있는 작은 땅. 시험과 봇이 쓴다. 종, 아가리, 종판, 어귀의 자리는 02의 2.5절에서 옮긴 것이다.
import { BELL_TONGUE } from '../../src/data/bellTongue.ts'
import { BELL_PLATES, GREAT_BELL } from '../../src/data/world/courtyardTerrain.ts'
import { moduleAt } from '../../src/data/world/structures.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'

const SOUTH = Math.PI / 2
const SIZE = 192
const BELL = { x: 96, z: 50 }
/** 월드의 자리를 이 땅의 자리로 */
const moved = ({ x, z }: Readonly<Vec2>): Vec2 => ({
  x: x - GREAT_BELL.x + BELL.x,
  z: z - GREAT_BELL.z + BELL.z,
})
const PLATES = BELL_PLATES.map(moved)
const CENTER = { x: BELL.x, z: BELL.z + BELL_TONGUE.ahead }
const ENTRANCE = { x: BELL.x, z: BELL.z + BELL_TONGUE.mouth }

const corner = (x: number, z: number): Vec2 => ({ x, z })
/** 템플릿은 지점이 보는 쪽을 +x로 적는다 */
const local = ({ x, z }: Vec2): Vec2 => ({ x: z - BELL.z, z: BELL.x - x })

const LAYOUT: WorldLayout = {
  ...{ size: SIZE, edgeBand: 8, cornerCut: 20, start: { x: ENTRANCE.x, z: ENTRANCE.z + 8 } },
  regions: [
    {
      id: 'region.greatFoundry',
      area: { polygon: [corner(0, 0), corner(SIZE, 0), corner(SIZE, SIZE), corner(0, SIZE)] },
      ...{ mediums: { water: 0, oil: 100, ash: 0 }, terrain: 'flat', scatter: [] },
      ...{ packs: { onRoadGap: [40, 50], offRoadGap: [60, 80] }, packTable: [], roadElites: [] },
    },
  ],
  roads: [],
  pois: [
    {
      ...{ id: 'poi.greatBell', kind: 'greatBell', region: 'region.greatFoundry' },
      ...{ district: null, at: BELL, facing: SOUTH, template: 'bell' },
      ...{ main: true, boss: 'boss.bellTongue' },
    },
  ],
  templates: {
    bell: {
      radius: 40,
      stand: { x: 18, z: 0 },
      structures: [
        moduleAt('greatBell', { x: 0, z: 0 }, -SOUTH),
        ...PLATES.map((at) => moduleAt('bellPlate', local(at), 0)),
      ],
      spawns: [],
    },
  },
  gates: [],
  ...{ banks: [], barriers: [], districts: [], courtyard: null },
  heatables: PLATES.map((at) => ({ kind: 'bellPlate', at })),
  ...{ windZones: [], quietZones: [], packs: [], handPacks: [] },
}

export const TONGUE_YARD = {
  ...{ bell: BELL, center: CENTER, entrance: ENTRANCE, plates: PLATES },
  poi: 'poi.greatBell',
} as const
export const createTongueWorld = (): GeneratedWorld =>
  generateWorld(LAYOUT, { terrains: { flat: { height: () => 0 } } })
