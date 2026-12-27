// 못골의 POI와 그 둘레의 건물(02의 3.1·4.1·8.2절). 자리는 월드 좌표로 적고 템플릿의 지역 좌표로 옮긴다.
// 카메라가 남서쪽에서 보므로 2 m가 넘는 것은 싸움터의 북쪽과 동쪽에만 둔다(04의 4.5절).
import type { PoiId } from '../../shared/ids.ts'
import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { ashAt, moduleAt, type Structure } from './structures.ts'
import { VILLAGE_STRUCTURES } from './villagePlaces.ts'
import type { PoiDef, TemplateDef, UsableDef } from './worldDef.ts'

/** 화면 아래쪽(카메라 쪽). POI의 정면이다 */
export const TO_CAMERA = toRadians(135)
/** 앞면이 카메라를 보게 놓은 모듈의 폭 방향 */
export const FACE_CAMERA = toRadians(45)

export const at = (x: number, z: number): Vec2 => ({ x, z })

// ── 쓰는 물건과 불빛 ──

export type PondPropKind =
  'lamp' | 'anvil' | 'quenchVat' | 'rattleRack' | 'chest' | 'brazier' | 'waterWheel'

export interface PondProp extends Vec2 {
  prop: PondPropKind
  poi: PoiId
  facing: number
  /** 처음 상태. 빼면 모델의 첫째 상태다. 담금통은 든 매질이다 */
  state?: string
}

/** 쓰는 물건과 불빛의 자리. 그리는 것과 막는 자리는 템플릿에 함께 들어가 있다 */
export const POND_PROPS: readonly PondProp[] = [
  prop('lamp', 'poi.sluiceBell', 368.5, 881.5),
  prop('lamp', 'poi.sluiceBell', 378.5, 885),
  // 첫 곁종이 켜지면 종에서 가까운 것부터 켜지는 물 위의 등 셋
  prop('lamp', 'poi.sluiceBell', 354, 879),
  prop('lamp', 'poi.sluiceBell', 346, 868),
  prop('lamp', 'poi.sluiceBell', 339, 855),
  prop('quenchVat', 'poi.oilVat', 500, 906),
  prop('lamp', 'poi.oilVat', 495.5, 902.5),
  prop('waterWheel', 'poi.millCamp', 632, 819),
  prop('chest', 'poi.millCamp', 632.5, 830.5),
  prop('brazier', 'poi.millCamp', 616, 831),
  prop('anvil', 'poi.pondAltar', 498, 762),
  prop('brazier', 'poi.pondAltar', 499.5, 752.5),
  prop('brazier', 'poi.pondAltar', 507.5, 760.5),
  prop('rattleRack', 'poi.pondAltar', 508, 752),
  prop('lamp', 'poi.jettyBell', 738.5, 902),
  prop('lamp', 'poi.jettyBell', 749.5, 904),
  prop('lamp', 'poi.gateBell', 536, 624),
  prop('lamp', 'poi.gateBell', 525, 621.5),
]

export function prop(kind: PondPropKind, poi: PoiId, x: number, z: number): PondProp {
  return { prop: kind, poi, x, z, facing: FACE_CAMERA }
}

/** 모루 제단에서 파도가 나오는 자리 넷(02의 8.2절). 모루에서 12 m, 기둥 사이다 */
export const POND_WAVE_SPOTS: readonly Vec2[] = [15, 135, 195, 255].map((degrees) => ({
  x: 498 + 12 * Math.cos(toRadians(degrees)),
  z: 762 + 12 * Math.sin(toRadians(degrees)),
}))

/** 쓰고 나면 모양이 바뀌는 것 */
const USED: ReadonlySet<PondPropKind> = new Set(['quenchVat', 'rattleRack', 'chest'])

export const placeProp = ({ prop: kind, poi, state, ...spot }: PondProp): Structure => ({
  ...moduleAt(kind, spot, spot.facing),
  ...(state && { state }),
  ...(USED.has(kind) && { key: `${kind}:${poi}` }),
})

/** 구역에 불이 들어오면 닦인 띠가 빛나는 곁종. 상태가 없는 것은 전투 방의 것이다 */
export const sideBell = (x: number, z: number): Structure => ({
  ...moduleAt('sideBellFrame', at(x, z), FACE_CAMERA),
  state: 'still',
})

// ── 무너진 벽 ──

const RUBBLE = { width: 2.4, depth: 1 }

/**
 * (x, z)에서 `degrees` 쪽으로 늘어놓은 벽 한 줄. L 뾰족창 벽, D 문틀, P 다발 기둥, G 박공 잔해,
 * W 민벽, B 부서진 벽 끝, S 버팀벽, R 난간, r 허리 아래의 밑돌, 빈칸 2 m의 틈. 앞면은 나아가는 쪽에서 +90°다
 */
export function ruin(x: number, z: number, degrees: number, row: string): Structure[] {
  const facing = toRadians(degrees)
  const placed: Structure[] = []
  let along = 0
  const next = (width: number): Vec2 => {
    const middle = along + width / 2
    along += width
    return { x: x + middle * Math.cos(facing), z: z + middle * Math.sin(facing) }
  }
  for (const each of row) {
    if (each === 'L') placed.push(moduleAt('lancetWall', next(4), facing))
    else if (each === 'D') placed.push(moduleAt('lancetDoorway', next(3.2), facing))
    else if (each === 'P') placed.push(moduleAt('clusteredPillar', next(0.9), facing))
    else if (each === 'G') placed.push(moduleAt('gableRubble', next(3), facing))
    else if (each === 'W') placed.push(moduleAt('plainWall', next(4), facing))
    else if (each === 'B') placed.push(moduleAt('brokenWallEnd', next(2), facing))
    else if (each === 'S') placed.push(moduleAt('buttress', next(0.9), facing))
    else if (each === 'R') placed.push(moduleAt('railing', next(3), facing))
    else if (each === 'r') {
      // 높이만 들쭉날쭉하다
      const height = 0.7 + 0.15 * (Math.round(along) % 4)
      const spot = next(RUBBLE.width)
      placed.push({ kind: 'filler', ...spot, facing, ...RUBBLE, height })
    } else next(2)
  }
  return placed
}

export const pillar = (x: number, z: number) => moduleAt('clusteredPillar', at(x, z), 0)
/** 밑동만 남은 기둥 */
export const stump = (x: number, z: number, height = 1.2): Structure => ({
  ...{ kind: 'filler', x, z, facing: toRadians(20), width: 1.1, height, depth: 1.1 },
})

/** 물가의 물풀 한 무더기. 발목 물과 깊은 물의 경계에 두어 걸을 수 있는 끝을 알린다 */
const reeds = (x: number, z: number): Structure[] =>
  [0, 1, 2, 3].map((i) => {
    const angle = x + i * 2.1
    const spot = at(x + 0.75 * i * Math.cos(angle), z + 0.75 * i * Math.sin(angle))
    return moduleAt('waterReed', spot, angle)
  })

/** 물에 잠긴 집. (x, z)는 북서쪽 귀이고 높은 벽은 북쪽과 동쪽에만 남았다 */
const drowned = (
  x: number,
  z: number,
  degrees: number,
  north: string,
  east: string,
): Structure[] => {
  const walls = ruin(x, z, degrees, north)
  const last = walls[walls.length - 1]
  const reach = last.width / 2 + 0.4
  const corner = at(last.x + reach * Math.cos(last.facing), last.z + reach * Math.sin(last.facing))
  return [...walls, ...ruin(corner.x, corner.z, degrees + 90, east)]
}

/** 담장 모듈이 겹쳐 틈이 없게 하는 간격(m) */
const WALL_STEP = 3.9

/**
 * 안뜰 담장의 앞마당 쪽. 가운데에서 `from`도를 시작으로 반경 `radius`인 호를 `turn`(1이나 −1) 쪽으로 두른다.
 * 걸음을 막는 것은 담장 띠이므로 벽이 이어져 보여야 한다. 기둥은 이음새에 세운다
 */
export function courtyardWall(
  radius: number,
  from: number,
  turn: 1 | -1,
  row: string,
): Structure[] {
  const step = (turn * WALL_STEP) / radius
  const spot = (angle: number) => at(512 + radius * Math.cos(angle), 512 + radius * Math.sin(angle))
  return [...row].flatMap((each, i) => {
    const angle = toRadians(from) + step * (i + 0.5)
    const facing = angle - Math.PI / 2
    const wall: Structure =
      each === 'L'
        ? moduleAt('lancetWall', spot(angle), facing)
        : { kind: 'filler', ...spot(angle), facing, width: 4, height: 1.6, depth: 1.2 }
    const joint = moduleAt('clusteredPillar', spot(angle - step / 2), facing)
    return i % 3 === 0 ? [joint, wall] : [wall]
  })
}

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.sluiceBell': [
    // 첫 걸음에서 보이는 것: 북쪽 벽 한 토막과 새김판
    ...ruin(327, 932, -28, 'BSW'),
    moduleAt('inscriptionPlate', at(330.5, 936.5), FACE_CAMERA),
    ...reeds(342, 911),
    ...reeds(330, 959),
    ...reeds(366, 943),
    ...reeds(414, 928),
    ...reeds(404, 904),
    ...reeds(408, 861),
    ...reeds(433, 892),
    // 물목에서 등잔집으로 가는 길가. 북쪽은 벽, 남쪽은 난간이다
    ...ruin(454, 877, 6, 'BSW rB'),
    ...ruin(464, 895, 6, 'RR R'),
    ...reeds(466, 897),
    sideBell(374, 880),
    ...VILLAGE_STRUCTURES,
    // 물목의 수문. 물에 선 벽과 문틀이다
    ...ruin(358, 862, 2, 'LDL P'),
    // 시작 못의 북쪽과 동쪽: 높은 벽
    ...ruin(320, 917, -28, 'rL PLr GP'),
    ...ruin(354, 901, 2, 'LLP rL  LPr DrL r'),
    // 식은 쇠문의 양옆. 문(폭 10 m) 바로 밖에 기둥이 선다
    ...ruin(403.2, 903.2, 45, 'LrP'),
    ...ruin(415.6, 915.6, 45, 'PrL'),
    ...ruin(421, 924, 113, 'L Pr LG'),
    // 남쪽과 서쪽: 허리 아래의 밑돌
    ...ruin(407, 951, 151, 'rr G rr  r G r'),
    ...ruin(366, 971, 176, 'r Gr  rr r G'),
    ...ruin(317, 972, 223, 'rG  r rr'),
    ...ruin(299, 946, 303, 'r rG  r'),
    // 마당 안의 엄폐물
    pillar(361, 908),
    pillar(386, 907),
    stump(343, 953),
    stump(388, 950, 1.5),
    moduleAt('gableRubble', at(357, 957), 0.5),
    moduleAt('fallenBell', at(329, 929), 0.3),
    ashAt(at(364, 910), 1.4, 0.4),
    // 물목 동쪽, 물에 잠긴 집
    ...drowned(392, 849, 4, 'LPL', 'rLr'),
    ...drowned(428, 852, -5, 'LLrL', 'LP'),
    ...ruin(436, 904, 8, 'r  G'),
    stump(458, 900),
  ],
  'poi.oilVat': [
    // 등잔집에서 야영지로 가는 길가
    ...ruin(541, 872, -18, 'WSB r'),
    ...ruin(549, 889, -18, 'R R'),
    ...ruin(586, 866, -57, 'SWB'),
    ...reeds(521, 872),
    ...reeds(536, 895),
    ...reeds(582, 884),
    ...reeds(595, 861),
    // 등잔집: 동쪽 벽과 북쪽 벽 한 조각만 남았고 서쪽이 트였다
    ...ruin(508, 900, 90, 'LrL'),
    ...ruin(497, 898.6, 0, 'LL'),
    ...ruin(494, 916, 0, 'r Gr'),
    stump(488, 911, 0.9),
    ashAt(at(505.5, 902), 1.5, 1),
    // 북쪽 물에 선 벽
    ...drowned(462, 860, 3, 'rLPL', 'Lr'),
    ...drowned(496, 864, -6, 'LL', 'PL'),
    ...drowned(524, 850, 8, 'LrLP', 'L Lr'),
    moduleAt('gableRubble', at(533, 896), 0.4),
    stump(553, 893, 0.9),
  ],
  'poi.millCamp': [
    moduleAt('chimney', at(641, 812), 0),
    ...reeds(621, 867),
    ...reeds(560, 803),
    // 잔교까지의 샛길
    moduleAt('jetty', at(726.6, 886.6), toRadians(19)),
    ...reeds(684, 887),
    ...reeds(702, 868),
    // 야영지에서 제단으로 오르는 길가
    ...ruin(583, 804, 48, 'BSW'),
    // 물방앗간: 북쪽과 동쪽 벽. 수차는 그 앞의 물길에 멈춰 있다
    ...ruin(609, 811, 3, 'LLP D L'),
    ...ruin(642, 817, 88, 'LrLP L'),
    pillar(612, 820),
    moduleAt('gableRubble', at(609, 824), 0.6),
    ...ruin(603, 846, 40, 'rr'),
    stump(636, 844, 1.4),
    stump(626, 824, 1),
    ...ruin(618, 861, 20, 'r rG'),
    ashAt(at(615, 815), 1.6, 0.8),
    // 샛길과 잔교 쪽
    ...drowned(650, 846, 8, 'LPL', 'rLP'),
    ...drowned(655, 806, -14, 'Lr', 'LL'),
    moduleAt('gableRubble', at(661, 885), 0.2),
    ...drowned(688, 861, 6, 'LLP', 'LrP'),
    stump(694, 896, 1),
    ...ruin(716, 877, 12, 'P  P'),
    // 야영지에서 제단으로
    ...drowned(560, 762, 38, 'LPL', 'Lr'),
    ...drowned(588, 784, 30, 'rL', 'LP'),
    moduleAt('gableRubble', at(556, 806), 1.1),
    stump(579, 797, 1.2),
    // 못 한가운데 솟은 벽
    ...ruin(520, 826, -12, 'LDL'),
    ...drowned(571, 832, -20, 'LP', 'Lr'),
    ...drowned(478, 822, 10, 'LrL', 'L'),
  ],
  'poi.pondAltar': [
    ...ruin(533, 750, 46, 'WS'),
    moduleAt('spireTip', at(528.5, 737), 0.4),
    ...reeds(504, 736),
    // 둘레의 기둥 여섯. 화면 아래쪽 둘은 밑동만 남았다
    pillar(509.6, 758.9),
    pillar(501.1, 750.4),
    pillar(489.5, 753.5),
    pillar(506.5, 770.5),
    stump(494.9, 773.6, 1.4),
    stump(486.4, 765.1, 1.4),
    ...ruin(484, 739, 2, 'LLP L'),
    ...ruin(516, 760, 92, 'LPrL'),
    ...ruin(478, 748, 105, 'r G'),
    ...ruin(484, 783, 10, 'r rG'),
    ashAt(at(504, 749), 1.5, 0.5),
    ashAt(at(490, 745), 1.3, 1.9),
    ...drowned(536, 722, 12, 'LrL', 'LP'),
    ...drowned(464, 728, -8, 'LPL', 'rL'),
    ...ruin(530, 716, 40, 'Pr'),
    stump(503, 729, 1),
  ],
  'poi.jettyBell': [
    ...reeds(719, 897),
    ...reeds(742, 910),
    ...reeds(742, 882),
    sideBell(744, 900),
    ...ruin(741, 890.6, 4, 'LP'),
    ...ruin(754, 893, 80, 'rG'),
    ...ruin(740, 910, 5, 'r r'),
    ...ruin(766, 880, 30, 'L LP'),
  ],
  'poi.gateBell': [
    ...reeds(522, 705),
    sideBell(530, 626),
    // 안뜰의 담장. 쐐기문(폭 7 m)의 양옆에서 앞마당 끝까지
    ...courtyardWall(98.6, 92.5, 1, 'LLrLLrLrLL'),
    ...courtyardWall(98.6, 87.5, -1, 'LrLLLrLLrL'),
    // 둘레길은 서쪽으로 숯막 숲, 동쪽으로 찌끼벌에 이어진다
    ...ruin(544.5, 640, 100, 'rGr'),
    // 못골에서 올라오는 길의 버팀 기둥
    pillar(502.5, 694),
    pillar(522.5, 690),
    pillar(531.5, 668),
    stump(492.5, 672, 1.5),
    stump(488, 652, 1.5),
    ...ruin(537, 646, 100, 'LPr'),
    moduleAt('gableRubble', at(498, 660), 0.9),
    moduleAt('fallenBell', at(524, 655), 0.4),
    stump(489, 662, 0.9),
    ...ruin(484, 641, 70, 'r Gr'),
    ashAt(at(520, 678), 1.6, 0.3),
  ],
}

// ── POI ──

export interface Place {
  poi: Omit<PoiDef, 'template' | 'facing'>
  radius: number
  stand?: Vec2
  spawns?: readonly { x: number; z: number; size: 'small' | 'medium' | 'large'; elite?: true }[]
}

const POND = { region: 'region.pondVillage', main: true } as const

const PLACES: readonly Place[] = [
  {
    poi: {
      ...{ id: 'poi.sluiceBell', kind: 'sideBell', ...POND },
      ...{ district: 'district.sluice', at: at(374, 880) },
    },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.oilVat', kind: 'quenchVat', ...POND },
      ...{ district: 'district.sluice', at: at(500, 906), medium: 'oil' },
    },
    radius: 5,
    stand: at(498.2, 907.8),
  },
  {
    poi: {
      ...{ id: 'poi.millCamp', kind: 'camp', ...POND },
      ...{ district: 'district.jetty', at: at(620, 836) },
      elite: { enemy: 'enemy.shambler', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [{ x: 621, z: 837, size: 'medium', elite: true }],
  },
  {
    poi: {
      ...{ id: 'poi.pondAltar', kind: 'anvilAltar', ...POND },
      ...{ district: 'district.sluice', at: at(498, 762) },
      ...{ gives: 'skill.ringIron', wave: 'wave.pondAltar' },
    },
    radius: 14,
    stand: at(496.6, 763.4),
  },
  {
    poi: {
      ...{ id: 'poi.jettyBell', kind: 'sideBell', ...POND },
      ...{ district: 'district.jetty', at: at(744, 900) },
    },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.gateBell', kind: 'sideBell', main: true, region: 'region.greatFoundry' },
      ...{ district: 'district.gate', at: at(530, 626) },
    },
    radius: 6,
  },
]

/** 월드 좌표를 `TO_CAMERA`를 보는 POI의 지역 좌표로 옮긴다. `sim/world/place.ts`의 `fromLocal`을 되돌린 것이다 */
function toLocal<T extends Vec2>(center: Readonly<Vec2>, each: T): T {
  const [dx, dz] = [each.x - center.x, each.z - center.z]
  const [cos, sin] = [Math.cos(TO_CAMERA), Math.sin(TO_CAMERA)]
  return { ...each, x: dx * cos + dz * sin, z: dz * cos - dx * sin }
}

export const poisOf = (places: readonly Place[]): PoiDef[] =>
  places.map(({ poi }) => ({
    ...poi,
    facing: TO_CAMERA,
    // 자리마다 둘레의 건물이 달라 템플릿도 하나씩이다
    template: poi.id,
  }))

export const templatesOf = (
  places: readonly Place[],
  ruins: Readonly<Record<string, readonly Structure[]>>,
  props: readonly PondProp[],
): Record<string, TemplateDef> =>
  Object.fromEntries(
    places.map(({ poi: { id, at: center }, radius, stand, spawns = [] }): [string, TemplateDef] => [
      id,
      {
        radius,
        ...(stand && { stand: toLocal(center, stand) }),
        structures: [...ruins[id], ...props.filter((each) => each.poi === id).map(placeProp)].map(
          (each) => toLocal(center, { ...each, facing: each.facing - TO_CAMERA }),
        ),
        spawns: spawns.map((each) => toLocal(center, each)),
      },
    ]),
  )

export const POND_POIS: readonly PoiDef[] = poisOf(PLACES)
export const POND_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  POND_PROPS,
)

const USES: Partial<Record<PondPropKind, Pick<UsableDef, 'kind' | 'radius'>>> = {
  quenchVat: { kind: 'vat', radius: 0.9 },
  chest: { kind: 'chest', radius: 0.5 },
  anvil: { kind: 'altar', radius: 0.6 },
  rattleRack: { kind: 'rack', radius: 0.5 },
}

/** F로 쓰는 것(01의 7.2절). 곁종은 POI의 자리에 있다 */
export const usablesOf = (places: readonly Place[], props: readonly PondProp[]): UsableDef[] => [
  ...places.flatMap(({ poi: { id, kind, at: spot } }): UsableDef[] =>
    kind === 'sideBell' ? [{ kind: 'bell', poi: id, ...spot, radius: 0.6 }] : [],
  ),
  ...props.flatMap(({ prop: kind, poi, x, z }): UsableDef[] => {
    const use = USES[kind]
    return use ? [{ ...use, poi, x, z }] : []
  }),
]
export const POND_USABLES: readonly UsableDef[] = usablesOf(PLACES, POND_PROPS)
