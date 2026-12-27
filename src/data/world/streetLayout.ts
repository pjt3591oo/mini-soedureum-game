// 가라앉은 거리의 배치. 골짜기의 배치와 같은 모양이라 무리, 지점, 보스의 터를 다루는 규칙이 그대로 읽는다. 문, 둑, 바람은 없다.
import type { PoiId } from '../../shared/ids.ts'
import { STREET_REGION } from '../../shared/street.ts'
import { STREET_REACH, STREET_STAIR, STREET_YARD } from '../street.ts'
import { STREET_MAP } from './streetMap.ts'
import { STREET_PACKS } from './streetPacks.ts'
import type { StreetSpot } from './streetTypes.ts'
import { type PoiDef, type PoiKind, WORLD_DEF, type WorldLayout } from './worldDef.ts'

const { area, start, bell, chests, plate, exit, yard } = STREET_MAP
const { size, edgeBand } = WORLD_DEF

const poi = ({ id, x, z, facing }: StreetSpot, kind: PoiKind): PoiDef => ({
  ...{ id: id as PoiId, kind, region: STREET_REGION, district: null },
  ...{ at: { x, z }, facing, template: 'street', main: false },
})
const [left, right] = [area.x - area.halfX, area.x + area.halfX]
const [top, bottom] = [area.z - area.halfZ, area.z + area.halfZ]

export const STREET_LAYOUT: WorldLayout = {
  ...{ size, edgeBand, start: { x: start.x, z: start.z }, cornerCut: 0 },
  regions: [
    {
      id: STREET_REGION,
      area: {
        polygon: [
          { x: left, z: top },
          { x: right, z: top },
          { x: right, z: bottom },
          { x: left, z: bottom },
        ],
      },
      ...{ mediums: { water: 1, oil: 1, ash: 2 }, terrain: 'street', scatter: [] },
      ...{ packs: { onRoadGap: [0, 0], offRoadGap: [0, 0] }, packTable: [], roadElites: [] },
    },
  ],
  roads: [],
  pois: [
    poi(bell, 'sideBell'),
    ...chests.map((each) => poi(each, 'camp')),
    poi(plate, 'inscription'),
    {
      // 어귀는 남쪽의 길이다
      ...poi({ id: STREET_YARD, x: yard.x, z: yard.z, facing: Math.PI / 2 }, 'foremanYard'),
      boss: 'boss.oldRinger',
    },
  ],
  templates: { street: { radius: 0, structures: [], spawns: [] } },
  ...{ gates: [], banks: [], barriers: [], districts: [], courtyard: null },
  heatables: yard.bells.map((at) => ({ kind: 'ringerBell', at })),
  ...{ windZones: [], quietZones: [], packs: [], handPacks: STREET_PACKS },
  usables: [
    { kind: 'bell', poi: bell.id as PoiId, x: bell.x, z: bell.z, radius: 0.6 },
    ...chests.map(
      ({ id, x, z }) => ({ kind: 'chest', poi: id as PoiId, x, z, radius: 0.5 }) as const,
    ),
    { kind: 'plate', poi: plate.id as PoiId, x: plate.x, z: plate.z, radius: 0.5 },
    { kind: 'streetExit', poi: STREET_STAIR, x: exit.x, z: exit.z, radius: STREET_REACH },
  ],
}
