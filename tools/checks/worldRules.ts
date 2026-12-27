// 월드 검증기(06의 18.5절). 규칙마다 어긋난 것을 한 줄씩 돌려준다.

import { JOBS } from '../../src/data/jobs.ts'
import { MORE_PACKS } from '../../src/data/world/morePacks.ts'
import type {
  BankDef,
  GateDef,
  PoiDef,
  RoadDef,
  WorldLayout,
} from '../../src/data/world/worldDef.ts'
import { CHUNK_SIZE } from '../../src/shared/constants.ts'
import { hash, hashState } from '../../src/shared/hash.ts'
import type { BossId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { castWalls, distanceToCollider } from '../../src/sim/world/collide.ts'
import {
  type GeneratedWorld,
  type GenerateOptions,
  generateWorld,
} from '../../src/sim/world/generate.ts'
import {
  depthIn,
  distanceToLine,
  eachCellIn,
  insidePolygon,
  type LineSample,
  sampleLine,
} from '../../src/sim/world/geometry.ts'
import { BLOCK, NO_REGION, rimDistance, slopeOf, WALK_SLOPE } from '../../src/sim/world/ground.ts'
import {
  BELL_CLEAR,
  chunkAt,
  inCourtyard,
  SPAWN_CLEARANCE,
  SPAWNS_PER_CHUNK,
  START_CLEAR,
} from '../../src/sim/world/packs.ts'
import { ROAD_MARGIN, standOf } from '../../src/sim/world/place.ts'
import {
  enemyLevels,
  isBankOpen,
  isGateOpen,
  openPois,
  type Progress,
  sootStage,
} from '../../src/sim/world/progress.ts'
import { ANCHOR_REACH, flood, stepsTo, UNREACHED } from '../../src/sim/world/reach.ts'
import { shapeReach } from '../../src/sim/world/shapes.ts'
import { type ClosedGates, findLeak } from './worldLeaks.ts'

/** 둑의 안쪽으로 플레이어가 갈 수 있는 깊이(m) */
const BANK_STOP = 6
/** 달굼 사물과 둑의 경계 사이(02의 2.6절) */
const HEAT_CLEAR = 6
/** 관문에서 달굼 사물까지(06의 18.5절) */
const HEAT_REACH = 12
const POI_APART = 60
/** 주 진행 POI와 길 사이. 길의 배치 규칙 1·2가 함께 쓴다 */
const MAIN_REACH = 60
const LONGEST_EMPTY = 30
/** 탕도의 끝에서 도편수 터의 담까지. 문 앞에 서는 자리다 */
const YARD_REACH = 5
/** 샛길의 끝에서 곁종까지 */
const PATH_END_REACH = 10
/** 문의 설주는 길가에 설 수밖에 없다. 문짝의 끝에서 이만큼은 보지 않는다 */
const GATE_POSTS = 3
const MAX_LEVEL = 12
/** 큰풀무 터의 모루가 막는 반경(m) */
const ANVIL_SOLID = 1
/** 종판도 제 몸으로 막는다. 앞이나 뒤에서 두드린다. 반두께 0.15 m에 여유를 둔다 */
const PLATE_SOLID = 0.4
/** 달굼 사물을 두드릴 수 있는 거리(m). 가장 짧은 휘두름이다 */
const STRIKE_REACH = Math.min(
  ...Object.values(JOBS).flatMap(({ heads }) =>
    Object.values(heads).flatMap(({ light }) => light.map(shapeReach)),
  ),
)

export interface WorldProblem {
  rule: RuleId
  text: string
}

export type CountRange = readonly [min: number, max: number]
/** 꺾은 수와 쐐기를 들었는지(`+`)마다 닿는 POI의 수. 0에서는 쐐기를 들 수 없다 */
export type ReachCounts = Readonly<Record<string, number>>
export const reachKey = ({ slain, holding }: Progress) => `${slain.length}${holding ? '+' : '-'}`
/** 게임 월드의 기대값(06의 18.5절 표). 배치에서 구하지 않고 손으로 센 값이라야 배치의 잘못을 잡는다 */
export const WORLD_REACH: ReachCounts = {
  ...{ '0-': 34, '1+': 32, '1-': 36, '2+': 35, '2-': 37, '3+': 37, '3-': 40 },
}

export interface WorldCheckOptions {
  /** 게임 월드는 `WORLD_REACH`다 */
  reach: ReachCounts
  /** 데이터 수량. 빼면 보지 않는다 */
  counts?: Readonly<Partial<Record<keyof ReturnType<typeof countWorld>, CountRange>>>
}

export interface ReachRow {
  progress: Progress
  soot: number
  open: number
  reached: number
}

/** 꺾은 도편수의 부분집합마다 쐐기를 들었는지 둘. 아무도 꺾지 않고 든 상태는 없다 */
export function progressStates(layout: WorldLayout): Progress[] {
  const foremen = layout.pois.flatMap(({ kind, boss }) =>
    kind === 'foremanYard' && boss ? [boss] : [],
  )
  const subsets: BossId[][] = [[]]
  for (const boss of foremen) subsets.push(...subsets.map((each) => [...each, boss]))
  return subsets.flatMap((slain) =>
    (slain.length === 0 ? [false] : [true, false]).map((holding) => ({
      ...{ slain, holding, coldGateOpen: true },
    })),
  )
}

const ALL_OPEN = (layout: WorldLayout): Progress => ({
  ...{ slain: progressStates(layout).at(-1)?.slain ?? [], holding: false, coldGateOpen: true },
})

interface Closure extends ClosedGates {
  /** 닫힌 둑이 막은 칸 */
  bankCells: Uint8Array
}

function closureOf(world: GeneratedWorld, progress: Progress): Closure {
  const { def: layout, blocked } = world
  const gates = new Set<string>()
  const gateCells = new Uint8Array(blocked.length)
  const bankCells = new Uint8Array(blocked.length)
  for (const gate of layout.gates) {
    if (isGateOpen(layout, gate, progress)) continue
    gates.add(gate.id)
    for (const cell of world.gateCells[gate.id]) gateCells[cell] = 1
  }
  for (const { id, polygon } of layout.banks) {
    if (isBankOpen(layout, id, progress)) continue
    eachCellIn(polygon, layout.size, (cell) => {
      const at = centerOf(layout, cell)
      if (depthIn(at.x, at.z, polygon) > BANK_STOP) bankCells[cell] = 1
    })
  }
  return { gates, gateCells, bankCells }
}

const fillWith = ({ def, blocked }: GeneratedWorld, { gateCells, bankCells }: Closure) =>
  flood(
    blocked,
    def.size,
    def.start,
    gateCells.map((each, cell) => each | bankCells[cell]),
  )

/** 닫힌 문을 비집고 들어갈 자리 */
const leakOf = (world: GeneratedWorld, closure: Closure, open: Int32Array) =>
  findLeak(
    world,
    closure,
    flood(world.blocked, world.def.size, world.def.start, closure.gateCells),
    open,
  )

/** 지금 닫힌 문과 둑을 덮고 시작 지점에서 채운다 */
export const reachWith = (world: GeneratedWorld, progress: Progress): Int32Array =>
  fillWith(world, closureOf(world, progress))

/** `at`에서 `reach` 안의 닿는 칸에 서서 벽 너머가 아니라 바로 `at`에 닿는가 */
/** `solid`는 사물이 막는 반경이다. 저 자신에게 가로막히지 않게 그 앞까지만 본다 */
function canUse(
  world: GeneratedWorld,
  steps: Int32Array,
  at: Readonly<Vec2>,
  reach: number,
  solid = 0,
) {
  const { def, blocked } = world
  for (let j = Math.floor(at.z - reach); j <= at.z + reach; j++) {
    for (let i = Math.floor(at.x - reach); i <= at.x + reach; i++) {
      if (i < 0 || j < 0 || i >= def.size || j >= def.size) continue
      const [x, z] = [i + 0.5, j + 0.5]
      const [dx, dz] = [at.x - x, at.z - z]
      if (steps[j * def.size + i] === UNREACHED || Math.hypot(dx, dz) > reach) continue
      const ahead = Math.max(1 - solid / Math.hypot(dx, dz), 0)
      if (castWalls(world, x, z, dx * ahead, dz * ahead, 0) < 1) continue
      // 절벽과 담장 띠에는 충돌체가 없다
      const isCut = Array.from({ length: 9 }, (_, n) => n / 8).some((t) => {
        const cell = Math.floor(z + dz * t) * def.size + Math.floor(x + dx * t)
        return (blocked[cell] & (BLOCK.barrier | BLOCK.slope | BLOCK.edge)) !== 0
      })
      if (!isCut) return true
    }
  }
  return false
}
const reaches = (world: GeneratedWorld, steps: Int32Array, poi: PoiDef) =>
  canUse(world, steps, standOf(world.def, poi), ANCHOR_REACH)

const centerOf = ({ size }: WorldLayout, cell: number): Vec2 => ({
  x: (cell % size) + 0.5,
  z: Math.floor(cell / size) + 0.5,
})

export function hashWorld(world: GeneratedWorld): number {
  const { heights, blocked, clearance, region } = world
  const { seed, structures, colliders, gateCells, spawns, spawnsByChunk } = world
  return hash(
    ...[heights, blocked, clearance, region].map(hashBytes),
    hashState({ seed, structures, colliders, gateCells, spawns, spawnsByChunk }),
  )
}

function hashBytes({ buffer, byteOffset, byteLength }: Float32Array | Uint8Array): number {
  let h = byteLength
  for (const word of new Uint32Array(buffer, byteOffset, byteLength / 4)) {
    h = Math.imul(h ^ word, 0x01000193)
    h ^= h >>> 15
  }
  return h >>> 0
}

export function countWorld({ pois, banks, districts, regions, gates, heatables }: WorldLayout) {
  const kind = (wanted: PoiDef['kind']) => pois.filter((each) => each.kind === wanted).length
  return {
    ...{ poi: pois.length, main: pois.filter(({ main }) => main).length },
    ...{ sideBell: kind('sideBell'), camp: kind('camp'), anvilAltar: kind('anvilAltar') },
    ...{ quenchVat: kind('quenchVat'), moldPit: kind('moldPit') },
    ...{ inscription: kind('inscription'), foremanYard: kind('foremanYard') },
    ...countGates(gates),
    ...{ greatBell: kind('greatBell'), bank: banks.length, district: districts.length },
    ...{ region: regions.length, gate: gates.length, heatable: heatables.length },
  }
}

interface Context {
  world: GeneratedWorld
  layout: WorldLayout
  options: WorldCheckOptions
  roads: { road: RoadDef; samples: LineSample[] }[]
  /** 문과 둑을 모두 연 채움 */
  open: Int32Array
}
type Rule = (context: Context) => string[]

const text = ({ x, z }: Readonly<Vec2>) => `(${x.toFixed(1)}, ${z.toFixed(1)})`
const bankOf = (layout: WorldLayout, poi: PoiDef): BankDef | undefined =>
  layout.banks.find(({ id }) => id === poi.behind)
const nearRoad = (layout: WorldLayout, at: Readonly<Vec2>) =>
  Math.min(...layout.roads.map(({ points, closed }) => distanceToLine(at.x, at.z, points, closed)))
const endsOf = ({ points, closed }: RoadDef): readonly Vec2[] =>
  closed ? [] : [points[0], points[points.length - 1]]

const RULES = {
  /** 생성은 `validateWorld`가 두 번 돌려 견준다 */
  결정성: () => [],
  /** 가리키는 것이 모두 있고 이름이 겹치지 않는다. 어긋나면 월드를 만들지 않는다 */
  참조: () => [],

  높이: ({ world: { heights } }) => {
    const bad = heights.findIndex((each) => !Number.isFinite(each))
    return bad < 0 ? [] : [`${bad}번 격자점의 높이가 ${heights[bad]}`]
  },

  지역: ({ world: { region }, layout }) => {
    const found: string[] = []
    const empty = region.indexOf(NO_REGION)
    if (empty >= 0) found.push(`${text(centerOf(layout, empty))}에 지역이 없다`)
    const painted = new Uint8Array(region.length)
    let doubled = -1
    for (const { area } of layout.regions) {
      if (!('polygon' in area)) continue
      eachCellIn(area.polygon, layout.size, (cell) => {
        if (painted[cell]) doubled = cell
        painted[cell] = 1
      })
    }
    if (doubled >= 0) found.push(`${text(centerOf(layout, doubled))}에서 두 지역이 겹친다`)
    for (const { id, at, region: name } of layout.pois) {
      const actual = layout.regions[region[cellOf(layout, at)]]?.id
      if (actual !== name) found.push(`${id}가 ${name}이 아니라 ${actual}에 있다`)
    }
    return found
  },

  가장자리: ({ world, layout }) => {
    const found = layout.pois
      .filter(({ at, template }) => {
        return rimDistance(layout, at.x, at.z) < layout.templates[template].radius
      })
      .map(({ id }) => `${id}가 가장자리의 산비탈에 걸친다`)
    const open = world.blocked.findIndex((each, cell) => {
      const { x, z } = centerOf(layout, cell)
      return each === 0 && rimDistance(layout, x, z) < 0
    })
    if (open >= 0) found.push(`가장자리의 ${text(centerOf(layout, open))}를 걸을 수 있다`)
    return found
  },

  길: ({ world, layout, roads }) =>
    roads.flatMap(({ road, samples }, index) => {
      const reach = road.width / 2 - 0.5
      for (const at of samples) {
        for (const side of [-reach, 0, reach]) {
          const spot = { x: at.x - at.dirZ * side, z: at.z + at.dirX * side }
          const cell = cellOf(layout, spot)
          const name = `${index}번 길(${road.kind})의 ${text(spot)}`
          if (world.blocked[cell] !== 0) return [`${name}가 막혔다(${world.blocked[cell]})`]
          const slope = slopeOf(world.heights, layout.size, cell)
          if (slope > WALK_SLOPE) return [`${name}의 경사가 ${slope.toFixed(2)}`]
        }
      }
      return []
    }),

  도달성: ({ world, layout, open: all, options: { reach } }) =>
    progressStates(layout).flatMap((progress) => {
      const closure = closureOf(world, progress)
      const steps = fillWith(world, closure)
      const open = new Set(openPois(layout, progress))
      const state = `꺾음 ${progress.slain.length}, 쐐기 ${progress.holding ? '있음' : '없음'}`
      const wrong = layout.pois.flatMap((poi) => {
        const reached = reaches(world, steps, poi)
        if (reached === open.has(poi)) return []
        return [`${state}: ${poi.id}에 ${reached ? '닿으면 안 되는데 닿는다' : '닿지 않는다'}`]
      })
      // 문과 둑의 자료가 틀리면 위의 두 쪽이 함께 틀린다. 손으로 센 수와 견준다
      const wanted = reach[reachKey(progress)]
      if (open.size !== wanted)
        wrong.push(`${state}: 열린 POI가 ${open.size}곳. ${wanted}곳이어야 한다`)
      const leak = leakOf(world, closure, all)
      if (leak) wrong.push(`${state}: 닫혔는데 몸이 ${text(leak)}로 샌다`)
      return wrong
    }),

  문: ({ layout: { gates, pois, courtyard } }) => {
    const { coldGate, wedgeGate } = countGates(gates)
    const found: string[] = []
    if (coldGate !== 1) found.push(`식은 쇠문이 ${coldGate}개다. 하나여야 한다`)
    const wanted = courtyard ? 1 : 0
    if (wedgeGate !== wanted) found.push(`쐐기문이 ${wedgeGate}개다. ${wanted}개여야 한다`)
    for (const { id, kind } of pois) {
      if (kind !== 'foremanYard') continue
      const own = gates.filter((each) => each.kind === 'yardGate' && each.yard === id).length
      if (own !== 1) found.push(`${id}의 문이 ${own}개다. 하나여야 한다`)
    }
    return found
  },

  '식은 쇠문': ({ world, layout, open }) => {
    const closure = closureOf(world, { ...ALL_OPEN(layout), coldGateOpen: false })
    const steps = fillWith(world, closure)
    const found = layout.pois
      .filter((poi) => stepsTo(steps, layout.size, standOf(layout, poi)) !== UNREACHED)
      .map(({ id }) => `식은 쇠문을 열지 않고 ${id}에 닿는다`)
    const home = world.region[cellOf(layout, layout.start)]
    const out = steps.findIndex((each, cell) => each !== UNREACHED && world.region[cell] !== home)
    if (out >= 0) found.push(`식은 쇠문을 열지 않고 ${text(centerOf(layout, out))}로 나간다`)
    const leak = leakOf(world, closure, open)
    if (leak) found.push(`식은 쇠문이 닫혔는데 몸이 ${text(leak)}로 샌다`)
    return found
  },

  출구: ({ world, layout, open }) =>
    layout.regions.flatMap(({ id, exits }, index) => {
      if (exits === undefined) return []
      const found = countExits(world, open, index)
      return found === exits ? [] : [`${id}의 출구가 ${found}개다. ${exits}개여야 한다`]
    }),

  레벨: ({ layout }) => {
    const found: string[] = []
    const within = (name: string, value: number, [min, max]: CountRange, state: string) => {
      if (value < min || value > max) found.push(`${name} 레벨 ${value}(${state})`)
    }
    for (const { slain } of progressStates(layout)) {
      for (let level = 1; level <= MAX_LEVEL; level++) {
        const state = `꺾음 ${slain.length}, 플레이어 ${level}`
        const { common, elite, foreman } = enemyLevels(slain.length, level)
        for (const each of common) within('일반', each, [3, 10], state)
        within('정예', elite, [4, 10], state)
        // 셋을 다 꺾으면 남은 도편수가 없다
        if (slain.length < 3) within('도편수', foreman, [5, 11], state)
      }
    }
    for (const { id, level } of layout.regions) {
      const wanted = id === 'region.pondVillage' ? '1~2' : '공식'
      const actual = level ? level.join('~') : '공식'
      if (actual !== wanted) found.push(`${id}의 레벨이 ${actual}. ${wanted}이어야 한다`)
    }
    const yard = layout.courtyard?.level.join('~')
    if (yard && yard !== '9~11') found.push(`안뜰의 레벨이 ${yard}. 9~11이어야 한다`)
    return found
  },

  '열기 관문': ({ world, layout, open }) => {
    const plain = layout.heatables.filter(({ kind }) => kind !== 'bellPlate')
    return [
      ...layout.gates
        .filter(({ kind }) => kind === 'wedgeGate')
        .filter(({ at }) => {
          return !plain.some((each) => each.kind === 'wedge' && distance(at, each.at) <= HEAT_REACH)
        })
        .map(({ id }) => `${id}의 ${HEAT_REACH} m 안에 쐐기가 없다`),
      // 종판은 안뜰의 둑이 걷힌 뒤에만 쓴다
      ...plain.flatMap(({ kind, at }) =>
        layout.banks
          .filter(({ polygon }) => depthIn(at.x, at.z, polygon) > -HEAT_CLEAR)
          .map(({ id }) => `${kind} ${text(at)}가 ${id}에서 ${HEAT_CLEAR} m 안이다`),
      ),
      // 두드려야 하는 모든 상태에서 앞에 설 수 있어야 한다
      ...layout.heatables.flatMap(({ kind, at }) => {
        const holding = progressStates(layout).filter((each) => each.holding)
        const states = kind === 'wedge' ? holding.map((each) => reachWith(world, each)) : [open]
        const solids = {
          wedge: 0,
          bellowsAnvil: ANVIL_SOLID,
          bellPlate: PLATE_SOLID,
          ringerBell: 0,
        }
        const missed = states.filter(
          (steps) => !canUse(world, steps, at, STRIKE_REACH, solids[kind]),
        ).length
        return missed === 0
          ? []
          : [
              `${kind} ${text(at)}를 두드릴 자리에 닿지 않는다(상태 ${states.length}가지 중 ${missed})`,
            ]
      }),
    ]
  },

  'POI 간격': ({ layout: { pois } }) =>
    pois.flatMap((a, i) =>
      pois.slice(i + 1).flatMap((b) => {
        const away = distance(a.at, b.at)
        return away >= POI_APART ? [] : [`${a.id}와 ${b.id}가 ${away.toFixed(1)} m`]
      }),
    ),

  '배치 1 길에서 60 m': ({ layout }) =>
    layout.pois
      .filter(({ main, at }) => main && nearRoad(layout, at) > MAIN_REACH)
      .map(({ id, at }) => `${id}가 길에서 ${nearRoad(layout, at).toFixed(1)} m`),

  '배치 2 빈 길 30 m': ({ layout, roads }) => {
    const main = layout.pois.filter((each) => each.main)
    return roads.flatMap(({ road, samples }, index) => {
      if (road.kind !== 'runner' && road.kind !== 'sidePath') return []
      let from: number | null = null
      let longest = 0
      for (const at of samples) {
        if (main.some((poi) => distance(poi.at, at) <= MAIN_REACH)) from = null
        else {
          from ??= at.along
          longest = Math.max(longest, at.along - from)
        }
      }
      if (longest <= LONGEST_EMPTY) return []
      return [`${index}번 길(${road.kind})에 ${longest.toFixed(1)} m가 비었다`]
    })
  },

  '배치 3 탕도 끝의 터': ({ layout }) => {
    const ends = layout.roads.filter(({ kind }) => kind === 'runner').flatMap(endsOf)
    return layout.pois
      .filter(({ kind, at, template }) => {
        const reach = layout.templates[template].radius + YARD_REACH
        return kind === 'foremanYard' && !ends.some((end) => distance(end, at) <= reach)
      })
      .map(({ id }) => `${id}가 탕도의 끝이 아니다`)
  },

  '배치 4 샛길 끝의 곁종': ({ layout }) => {
    const ends = layout.roads.filter(({ kind }) => kind === 'sidePath').flatMap(endsOf)
    return layout.regions.flatMap(({ id }) => {
      const bells = layout.pois.filter(({ kind, region }) => kind === 'sideBell' && region === id)
      const far = bells.some(({ at }) => ends.some((end) => distance(end, at) <= PATH_END_REACH))
      return bells.length < 2 || far ? [] : [`${id}의 곁종이 모두 샛길 끝이 아니다`]
    })
  },

  '배치 5 담금통의 매질': ({ layout }) =>
    layout.pois.flatMap(({ id, kind, region, medium }) => {
      if (kind !== 'quenchVat') return []
      const mediums = layout.regions.find((each) => each.id === region)?.mediums
      if (!medium || !mediums) return [`${id}에 매질이 없다`]
      const least = Math.min(...Object.values(mediums))
      if (mediums[medium] === least) return []
      return [`${id}의 매질 ${medium}이 ${region}에서 가장 드문 것이 아니다`]
    }),

  둑: ({ layout, roads }) => [
    ...layout.pois.flatMap((poi) => {
      const { x, z } = poi.at
      const own = bankOf(layout, poi)
      const found =
        own && depthIn(x, z, own.polygon) <= BANK_STOP
          ? [`${poi.id}가 ${own.id}의 ${BANK_STOP} m 안쪽에 있지 않다`]
          : []
      for (const { id, polygon } of layout.banks) {
        if (id !== poi.behind && insidePolygon(x, z, polygon)) found.push(`${poi.id}가 ${id} 안`)
      }
      return found
    }),
    ...roads.flatMap(({ road, samples }, index) =>
      layout.banks.flatMap(({ id, polygon }) => {
        // 둑 안에서 끝나는 샛길은 그 안의 POI로 가는 길이다
        const leadsIn = endsOf(road).some(({ x, z }) => insidePolygon(x, z, polygon))
        if (road.kind === 'sidePath' && leadsIn) return []
        const hit = samples.find(({ x, z }) => insidePolygon(x, z, polygon))
        return hit ? [`${index}번 길(${road.kind})이 ${text(hit)}에서 ${id}에 걸린다`] : []
      }),
    ),
  ],

  '바람 구간': ({ layout: { pois, windZones } }) =>
    pois
      .filter(({ at }) => windZones.some((zone) => insidePolygon(at.x, at.z, zone)))
      .map(({ id }) => `${id}가 바람 구간 안이다`),

  구역: ({ world, layout }) => {
    const chunks = (layout.size / CHUNK_SIZE) ** 2
    const row = layout.size / CHUNK_SIZE
    const found: string[] = []
    const owners = new Uint8Array(chunks)
    for (const { id, bell, chunks: own } of layout.districts) {
      for (const chunk of own) owners[chunk] += 1
      const seen = new Set(own.slice(0, 1))
      for (const at of seen) {
        const near = [at - row, at + row]
        if (at % row > 0) near.push(at - 1)
        if (at % row < row - 1) near.push(at + 1)
        for (const each of near) if (own.includes(each)) seen.add(each)
      }
      if (seen.size !== own.length) found.push(`${id}가 이어져 있지 않다`)
      const at = layout.pois.find((poi) => poi.id === bell)?.at
      if (at && world.districtAt(at.x, at.z) !== id) found.push(`${bell}이 ${id} 밖에 있다`)
    }
    owners.forEach((count, chunk) => {
      if (count !== 1) found.push(`${chunk}번 청크의 구역이 ${count}개다`)
    })
    for (const { id, at, district } of layout.pois) {
      const actual = world.districtAt(at.x, at.z)
      if (actual !== district) found.push(`${id}의 구역이 ${actual}. 표에는 ${district}`)
    }
    return found
  },

  '길가의 충돌체': ({ world, layout, roads }) =>
    world.colliders
      .filter((collider) => {
        const { gate, x, z, halfX, halfZ } = collider
        if (gate) return false
        const posts = layout.gates.some(
          ({ at, width }) => distance(at, { x, z }) <= width / 2 + GATE_POSTS,
        )
        return (
          !posts &&
          roads.some(({ road: { points, closed, width }, samples }) => {
            const clear = width / 2 + ROAD_MARGIN
            // 긴 담은 가운데가 멀어도 끝이 길에 닿는다. 겉까지의 거리를 잰다
            if (distanceToLine(x, z, points, closed) >= clear + Math.hypot(halfX, halfZ))
              return false
            return samples.some((at) => distanceToCollider(at, collider) < clear)
          })
        )
      })
      .map((each) => `충돌체 ${text(each)}가 길에서 ${ROAD_MARGIN} m 안이다`),

  생성점: ({ world, layout, roads, open }) => {
    const { spawns, clearance } = world
    const found: string[] = []
    const seen = new Set<number>()
    const elites = (list: typeof spawns) =>
      list.flatMap(({ members }) => members).filter(({ elite }) => elite).length
    for (const spawn of spawns) {
      const { id, chunk, place, members, pack } = spawn
      const bad = (what: string) => found.push(`무리 ${id} ${text(spawn)}: ${what}`)
      if (seen.has(id)) bad('번호가 겹친다')
      seen.add(id)
      if (Math.floor(id / SPAWNS_PER_CHUNK) !== chunk || chunkAt(layout, spawn) !== chunk) {
        bad(`번호의 청크가 자리와 다르다(${chunk})`)
      }
      const kind = layout.packs.find((each) => each.id === pack)
      const wanted = kind?.members.reduce((sum, { min }) => sum + min, 0) ?? 1
      if (members.length < wanted) bad(`${pack}의 적이 ${members.length}체뿐이다`)
      // 죽은 표시가 비트 하나씩이고, 저장은 무리마다 정예 하나만 기억한다
      if (members.length > MOST_MEMBERS) bad(`적이 ${members.length}마리다`)
      if (elites([spawn]) > 1) bad('정예가 둘 이상이다')
      if (spawn.minWedges > 0 && !spawn.fallback) bad('쐐기가 모자랄 때의 구성이 없다')
      const { mediums } = layout.regions[spawn.region]
      for (const member of [...members, ...(spawn.fallback ?? [])]) {
        const cell = cellOf(layout, member)
        if (clearance[cell] < SPAWN_CLEARANCE || open[cell] === UNREACHED) {
          bad(`${member.enemy}가 설 수 없는 ${text(member)}에 있다`)
        }
        if (mediums[member.medium] === 0) bad(`지역에 없는 매질 ${member.medium}`)
        const inWind = layout.windZones.some((zone) => insidePolygon(spawn.x, spawn.z, zone))
        if (inWind && member.elite === 'elite.chilling') bad('바람 구간의 식힘 정예')
      }
      if (place !== 'road' && place !== 'wild') continue

      const { onRoadGap, offRoadGap } = layout.regions[spawn.region].packs
      const yard = inCourtyard(layout, spawn) ? layout.courtyard : null
      const table = yard ? yard.packTable : layout.regions[spawn.region].packTable
      if (!table.some((each) => each.pack === pack && hasPassed(layout, open, spawn, each.from))) {
        bad(`여기에 나올 수 없는 ${pack}`)
      }
      if (distance(spawn, layout.start) < START_CLEAR) bad('시작 지점에 붙어 있다')
      if (layout.quietZones.some((zone) => insidePolygon(spawn.x, spawn.z, zone))) {
        bad('무리를 두지 않는 자리다')
      }
      for (const { id: poi, kind: poiKind, at, template } of layout.pois) {
        const radius = layout.templates[template].radius
        const clear = poiKind === 'sideBell' ? Math.max(BELL_CLEAR, radius) : radius
        if (distance(spawn, at) <= clear) bad(`${poi}에 붙어 있다`)
      }
      const apart = (yard ? yard.packGap : onRoadGap)[0] / 2
      const wild = (yard ? yard.packGap : offRoadGap)[0]
      for (const other of spawns) {
        if (other === spawn) continue
        const least = place === 'wild' && other.place === 'wild' ? Math.max(apart, wild) : apart
        // 지역마다 간격이 다르므로 둘 가운데 좁은 쪽으로 본다
        const otherYard = inCourtyard(layout, other) ? layout.courtyard : null
        const packs = layout.regions[other.region].packs
        const otherApart = (otherYard ? otherYard.packGap : packs.onRoadGap)[0] / 2
        const limit = other.region === spawn.region && yard === otherYard ? least : otherApart
        const packed = FILLING.has(pack) || FILLING.has(other.pack) ? FILLING_APART : least
        if (distance(spawn, other) < Math.min(least, limit, packed))
          bad(`무리 ${other.id}와 너무 가깝다`)
      }
    }
    for (const { id, template } of layout.pois) {
      const wanted = layout.templates[template].spawns.length
      const own = spawns.filter(({ place }) => place === id)
      // 손으로 놓으면 한 자리를 둘로 나눌 수 있다. 위 단에 따로 선 무리가 그렇다
      const placed = layout.handPacks?.filter(({ poi }) => poi === id).length ?? wanted
      if (own.length !== placed || own.length < wanted) {
        found.push(`${id}의 무리가 ${own.length}개다. ${Math.max(placed, wanted)}개여야 한다`)
      }
      const strong = layout.templates[template].spawns.filter(({ elite }) => elite).length
      if (elites(own) !== strong) {
        found.push(`${id}의 정예가 ${elites(own)}체다. ${strong}체여야 한다`)
      }
    }
    layout.regions.forEach(({ id, roadElites }, index) => {
      // 안뜰의 정예는 둘레길의 것이 아니고, 채움 무리의 정예는 길의 수에 넣지 않는다
      const own = spawns.filter(
        ({ place, region, pack }) => place === 'road' && region === index && !FILLING.has(pack),
      )
      const actual = elites(own.filter((each) => !inCourtyard(layout, each)))
      if (actual !== roadElites.length) {
        found.push(`${id}의 길 위 정예가 ${actual}. ${roadElites.length}이어야 한다`)
      }
    })
    layout.regions.forEach(({ id }, index) => {
      const isField = ({ place, region }: (typeof spawns)[number]) =>
        region === index && (place === 'road' || place === 'wild')
      if (!spawns.some(isField)) found.push(`${id}에 떠도는 무리가 없다`)
    })
    roads.forEach(({ road, samples }, index) => {
      const gap = emptiest(world, open, samples)
      if (gap) {
        found.push(
          `${index}번 길(${road.kind})의 ${text(gap.at)}까지 ${gap.length.toFixed(0)} m에 무리가 없다`,
        )
      }
    })
    return found
  },

  '데이터 수량': ({ layout, options: { counts = {} } }) => {
    const actual = countWorld(layout)
    return (Object.keys(counts) as (keyof typeof actual)[]).flatMap((name) => {
      const [min, max] = counts[name] ?? [0, Number.POSITIVE_INFINITY]
      if (actual[name] >= min && actual[name] <= max) return []
      return [`${name}가 ${actual[name]}개다. ${min}~${max}개여야 한다`]
    })
  },
} satisfies Record<string, Rule>

export type RuleId = keyof typeof RULES
export const RULE_IDS = Object.keys(RULES) as RuleId[]

/** 무리 하나의 가장 많은 마릿수 */
const MOST_MEMBERS = 31
/** 채움 무리는 길 위 간격보다 촘촘히 놓는다(m, 02의 9.6절) */
const FILLING_APART = 24
const FILLING: ReadonlySet<string> = new Set(MORE_PACKS.map(({ id }) => id))

const cellOf = ({ size }: WorldLayout, { x, z }: Readonly<Vec2>) =>
  Math.floor(z) * size + Math.floor(x)

function hasPassed(
  layout: WorldLayout,
  open: Int32Array,
  at: Readonly<Vec2>,
  from: PoiDef['id'] | undefined,
): boolean {
  const poi = layout.pois.find(({ id }) => id === from)
  if (!poi) return true
  const passed = stepsTo(open, layout.size, standOf(layout, poi))
  return passed !== UNREACHED && open[cellOf(layout, at)] >= passed
}

/**
 * 무리를 놓을 수 있는데도 비어 있는 길이가 길 위 간격의 상한을 넘는 곳. 무리에서 간격 하한의 절반 안,
 * POI, 조용한 자리, 시작 지점, 설 수 없는 자리는 길이에 넣지 않는다
 */
function emptiest(
  { def: layout, clearance, region, spawns }: GeneratedWorld,
  open: Int32Array,
  samples: readonly LineSample[],
): { at: LineSample; length: number } | null {
  let empty = 0
  let most = 0
  let last: LineSample | null = null
  for (const at of samples) {
    const step = last ? at.along - last.along : 0
    last = at
    const cell = cellOf(layout, at)
    const here = layout.regions[region[cell]]
    if (!here) continue
    const yard = inCourtyard(layout, at) ? layout.courtyard : null
    const [min, max] = yard ? yard.packGap : here.packs.onRoadGap
    if (spawns.some((each) => distance(each, at) < min / 2)) {
      empty = 0
      most = 0
      continue
    }
    const isUsable =
      clearance[cell] >= SPAWN_CLEARANCE &&
      open[cell] !== UNREACHED &&
      distance(at, layout.start) >= START_CLEAR &&
      !layout.quietZones.some((zone) => insidePolygon(at.x, at.z, zone)) &&
      layout.pois.every(({ at: poi, kind, template }) => {
        const { radius } = layout.templates[template]
        return distance(at, poi) > (kind === 'sideBell' ? Math.max(BELL_CLEAR, radius) : radius)
      }) &&
      (yard ?? here).packTable.some((row) => hasPassed(layout, open, at, row.from))
    if (!isUsable) continue
    empty += step
    // 간격이 다른 지역을 지나면 넓은 쪽으로 본다
    most = Math.max(most, max)
    if (empty > most) return { at, length: empty }
  }
  return null
}

function countGates(gates: readonly GateDef[]) {
  const count = (wanted: GateDef['kind']) => gates.filter(({ kind }) => kind === wanted).length
  return { coldGate: count('coldGate'), wedgeGate: count('wedgeGate'), yardGate: count('yardGate') }
}

/** 지역의 경계를 걸어서 넘는 칸을 이웃한 것끼리 묶은 수 */
function countExits({ def, region }: GeneratedWorld, open: Int32Array, index: number): number {
  const { size } = def
  const doors = new Set<number>()
  open.forEach((step, cell) => {
    if (step === UNREACHED || region[cell] !== index) return
    // 월드의 가장자리는 걸을 수 없으므로 배열의 밖을 보지 않는다
    for (const next of [cell - 1, cell + 1, cell - size, cell + size]) {
      if (open[next] !== UNREACHED && region[next] !== index) doors.add(cell)
    }
  })
  let groups = 0
  while (doors.size > 0) {
    groups += 1
    const [first] = doors
    const queue = [first]
    doors.delete(first)
    for (const cell of queue) {
      for (const dj of [-size, 0, size]) {
        for (const di of [-1, 0, 1]) if (doors.delete(cell + dj + di)) queue.push(cell + dj + di)
      }
    }
  }
  return groups
}

/** 가리키는 것이 없거나 이름이 겹치는 것. 생성기가 읽기 전에 본다 */
export function checkReferences(layout: WorldLayout, { terrains }: GenerateOptions): string[] {
  const { regions, pois, templates, gates, banks, districts, packs, courtyard, size } = layout
  const { roads, heatables, start } = layout
  const found: string[] = []
  const unique = (what: string, ids: readonly string[]) => {
    for (const id of new Set(ids.filter((each, i) => ids.indexOf(each) !== i))) {
      found.push(`${what} ${id}가 둘 이상이다`)
    }
  }
  const need = (what: string, id: string | null | undefined, ids: readonly string[]) => {
    if (id && !ids.includes(id)) found.push(`${what} ${id}가 없다`)
  }
  const [poiIds, bankIds, districtIds, packIds] = [pois, banks, districts, packs].map((list) =>
    list.map(({ id }: { id: string }) => id),
  )
  unique('POI', poiIds)
  unique('둑', bankIds)
  unique('구역', districtIds)
  unique('무리', packIds)
  unique(
    '문',
    gates.map(({ id }: GateDef) => id),
  )
  unique(
    '지역',
    regions.map(({ id }) => id),
  )
  if (size % CHUNK_SIZE !== 0) found.push(`한 변 ${size}가 청크로 나누어지지 않는다`)
  for (const { terrain } of regions) need('지형', terrain, Object.keys(terrains))
  for (const { id, template, behind, district, kind, boss, elite } of pois) {
    need('템플릿', template, Object.keys(templates))
    need('둑', behind, bankIds)
    need('구역', district, districtIds)
    if (kind === 'foremanYard' && !boss) found.push(`${id}에 도편수가 없다`)
    const strong = templates[template]?.spawns.some((each) => each.elite) ?? false
    if (strong !== (elite !== undefined)) {
      found.push(`${id}의 정예가 ${strong ? '템플릿' : 'POI'}에만 있다`)
    }
  }
  unique(
    '도편수',
    pois.flatMap(({ boss }) => boss ?? []),
  )
  const spots: [string, Readonly<Vec2>][] = [
    ['시작 지점', start],
    ...[...pois, ...gates].map(({ id, at }): [string, Vec2] => [id, at]),
    ...heatables.map(({ kind, at }): [string, Vec2] => [kind, at]),
    ...roads.flatMap(({ points }, i) => points.map((at): [string, Vec2] => [`${i}번 길`, at])),
  ]
  for (const [name, { x, z }] of spots) {
    if (!(x >= 0 && z >= 0 && x < size && z < size)) {
      found.push(`${name}의 자리 (${x}, ${z})가 월드 밖이다`)
    }
  }
  roads.forEach(({ points }, i) => {
    if (points.length < 2) found.push(`${i}번 길의 점이 ${points.length}개다`)
  })
  for (const { id } of gates) {
    if (!/^gate\.\w+$/.test(id)) found.push(`문 ${id}의 이름이 gate.으로 시작하지 않는다`)
  }
  const chunkCount = (size / CHUNK_SIZE) ** 2
  for (const { id, chunks } of districts) {
    for (const chunk of chunks) {
      if (!Number.isInteger(chunk) || chunk < 0 || chunk >= chunkCount) {
        found.push(`${id}의 ${chunk}번 청크가 없다`)
      }
    }
  }
  const tabled = [
    ...regions,
    ...(courtyard ? [{ id: '안뜰', packTable: courtyard.packTable }] : []),
  ]
  for (const { id, packTable } of tabled) {
    const isBad = packTable.some(({ weight }) => !(weight >= 0))
    if (isBad || !(packTable.reduce((sum, { weight }) => sum + weight, 0) > 0)) {
      found.push(`${id}의 무리 비중이 틀렸다`)
    }
  }
  for (const { id, members } of packs) {
    if (members.some(({ min, max }) => !(min >= 0 && max >= min))) {
      found.push(`${id}의 적의 수가 틀렸다`)
    }
  }
  for (const { yard } of gates) need('POI', yard, poiIds)
  for (const { bell } of districts) need('POI', bell, poiIds)
  const tables = [...regions.map((each) => each.packTable), courtyard?.packTable ?? []]
  for (const { pack, from, minWedges } of tables.flat()) {
    need('무리', pack, packIds)
    need('POI', from, poiIds)
    if (minWedges) need('무리', 'pack.mixed', packIds)
  }
  return found
}

/** 만들어 둔 월드를 모든 규칙으로 본다 */
export function checkWorld(world: GeneratedWorld, options: WorldCheckOptions): WorldProblem[] {
  const { def: layout } = world
  const roads = layout.roads.map((road) => ({
    road,
    samples: sampleLine(road.points, road.closed ?? false, 0.5),
  }))
  const open = reachWith(world, ALL_OPEN(layout))
  const context: Context = { world, layout, options, roads, open }
  return RULE_IDS.flatMap((rule) =>
    (RULES[rule] as Rule)(context).map((line) => ({ rule, text: line })),
  )
}

export interface WorldReport {
  problems: WorldProblem[]
  /** 참조가 어긋나면 만들지 않아 null이다 */
  world: GeneratedWorld | null
}

/** 월드를 두 번 만들어 견주고 모든 규칙으로 본다 */
export function validateWorld(
  layout: WorldLayout,
  options: GenerateOptions & WorldCheckOptions,
): WorldReport {
  const missing = checkReferences(layout, options)
  if (missing.length > 0) {
    return { problems: missing.map((line) => ({ rule: '참조', text: line })), world: null }
  }
  const world = generateWorld(layout, options)
  const problems = checkWorld(world, options)
  const hashes = [world, generateWorld(layout, options)].map(hashWorld)
  if (hashes[0] !== hashes[1]) {
    problems.unshift({ rule: '결정성', text: `두 번 만든 해시가 다르다: ${hashes.join(', ')}` })
  }
  return { problems, world }
}

/** 진행 상태마다 닿는 POI의 수(06의 18.5절 표) */
export const reachTable = (world: GeneratedWorld): ReachRow[] =>
  progressStates(world.def).map((progress) => {
    const steps = reachWith(world, progress)
    return {
      progress,
      soot: sootStage(progress),
      open: openPois(world.def, progress).length,
      reached: world.def.pois.filter((poi) => reaches(world, steps, poi)).length,
    }
  })
