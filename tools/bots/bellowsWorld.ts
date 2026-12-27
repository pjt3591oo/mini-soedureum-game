// 큰풀무의 터만 있는 작은 땅. 시험과 봇이 쓴다. 터의 크기와 어귀, 모루의 자리는 02의 3·10절과 같다. 배치 자료와 무관하다.
import { GREAT_BELLOWS } from '../../src/data/greatBellows.ts'
import { moduleAt, type Structure } from '../../src/data/world/structures.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import { TAU } from '../../src/shared/math.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'

const CENTER = { x: 60, z: 56 }
/** 문서의 (720, 108) − (736, 90) */
const MOUTH = { x: -16, z: 18 }
const ENTRANCE = { x: CENTER.x + MOUTH.x, z: CENTER.z + MOUTH.z }
const FACING = Math.atan2(MOUTH.z, MOUTH.x)

/** 어귀 쪽만 트인 둥근 담 */
const POSTS = 66
const wall = Array.from({ length: POSTS }, (_, i): Structure => {
  const angle = (i / POSTS) * TAU
  const away = GREAT_BELLOWS.yardRadius + 2
  return {
    ...{ kind: 'filler', x: away * Math.cos(angle), z: away * Math.sin(angle) },
    ...{ facing: angle + Math.PI / 2, width: 2.6, height: 1.2, depth: 0.8 },
  }
}).filter((_, i) => i > 2 && i < POSTS - 2)

/** 문서의 (729, 88), (743, 88), (736, 92)를 터의 가운데에서 잰 것 */
const ANVILS: readonly Vec2[] = [
  { x: -7, z: -2 },
  { x: 7, z: -2 },
  { x: 0, z: 2 },
]
/** 틀의 것은 터가 보는 방향만큼 돌아가 놓인다. 모루가 제자리에 오게 미리 거꾸로 돌린다 */
const anvils = ANVILS.map(({ x, z }) => {
  const cos = Math.cos(FACING)
  const sin = Math.sin(FACING)
  return moduleAt('anvil', { x: x * cos + z * sin, z: z * cos - x * sin }, -FACING)
})

const corner = (x: number, z: number): Vec2 => ({ x, z })
const POI = 'poi.bellowsYard'

const LAYOUT: WorldLayout = {
  ...{ size: 128, edgeBand: 8, cornerCut: 20, start: { x: ENTRANCE.x - 8, z: ENTRANCE.z + 8 } },
  regions: [
    {
      id: 'region.coldRidge',
      area: { polygon: [corner(0, 0), corner(128, 0), corner(128, 128), corner(0, 128)] },
      ...{ mediums: { water: 70, oil: 10, ash: 20 }, terrain: 'flat', scatter: [] },
      ...{ packs: { onRoadGap: [40, 50], offRoadGap: [60, 80] }, packTable: [], roadElites: [] },
    },
  ],
  roads: [],
  pois: [
    {
      ...{ id: POI, kind: 'foremanYard', region: 'region.coldRidge' },
      ...{ district: null, at: CENTER, facing: FACING, template: 'yard' },
      ...{ main: true, boss: 'boss.greatBellows' },
    },
  ],
  templates: {
    yard: { radius: GREAT_BELLOWS.yardRadius + 3, structures: [...wall, ...anvils], spawns: [] },
  },
  gates: [
    {
      ...{ id: 'gate.bellowsYard', kind: 'yardGate', at: ENTRANCE, facing: FACING, width: 6.8 },
      ...{ opens: { need: 'noWedgeInHand' }, yard: POI },
    },
  ],
  ...{
    banks: [],
    barriers: [],
    districts: [],
    courtyard: null,
    heatables: ANVILS.map(({ x, z }) => ({
      kind: 'bellowsAnvil',
      at: { x: CENTER.x + x, z: CENTER.z + z },
    })),
  },
  ...{ windZones: [], quietZones: [], packs: [], handPacks: [] },
}

export const BELLOWS_YARD = {
  center: CENTER,
  entrance: ENTRANCE,
  poi: POI,
  anvils: LAYOUT.heatables.map(({ at }) => at),
} as const
/** `more`는 바람 구간이나 둑을 겹쳐 보는 시험이 쓴다 */
export const createBellowsWorld = (more: Partial<WorldLayout> = {}): GeneratedWorld =>
  generateWorld({ ...LAYOUT, ...more }, { terrains: { flat: { height: () => 0 } } })
