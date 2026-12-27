// 무리의 생성점(06의 9.2절 9단계). 구성, 매질, 정예는 여기서 정하고 레벨은 깨어날 때 정한다.
import type {
  EliteDef,
  HandPackDef,
  PackDef,
  PackId,
  PackRow,
  Range,
  WorldLayout,
} from '../../data/world/worldDef.ts'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import type { EliteId, EnemyId, Medium, PoiId } from '../../shared/ids.ts'
import { distance, TAU } from '../../shared/math.ts'
import { nextFloat, nextInt, type RngState } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import { distanceToLine, insidePolygon, sampleLine } from './geometry.ts'
import { fromLocal, standOf, streamOf } from './place.ts'
import { stepsTo, UNREACHED } from './reach.ts'

export interface SpawnMember {
  enemy: EnemyId
  medium: Medium
  elite: EliteId | null
  /** 되울림에서 하나 더 갖는 성질(echo/roster.ts) */
  elite2?: EliteId
  x: number
  z: number
  /** 졸개다(`MINOR`). 손으로 놓은 무리에만 있다 */
  minor?: true
  /** 뒤에 섞은 새 적이다(data/world/mixins.ts) */
  mixed?: true
  /** 깨어날 때의 생명과 보는 쪽. 손으로 놓은 무리에만 있다 */
  healthRatio?: number
  facing?: number
}

export interface PackSpawn {
  /** `청크 번호 × 64 + 청크 안 순번`. 저장에 들어간다(06의 8.1절) */
  id: number
  chunk: number
  x: number
  z: number
  /** `layout.regions`의 번호 */
  region: number
  /** 길 위의 무리면 `road`, POI의 무리면 그 POI */
  place: 'road' | 'wild' | PoiId
  pack: PackId
  members: readonly SpawnMember[]
  /** 박은 쐐기가 이보다 적으면 `fallback`으로 깨어난다 */
  minWedges: number
  fallback: readonly SpawnMember[] | null
}

export const SPAWNS_PER_CHUNK = 64
/** 쐐기가 모자랄 때 대신 깨어나는 무리(02의 9.6절) */
export const FALLBACK_PACK: PackId = 'pack.mixed'
/** 곁종 둘레에 생성점을 두지 않는 반경(02의 8.1절) */
export const BELL_CLEAR = 12
/** 시작 지점에서 이보다 가까이에는 무리를 두지 않는다(m) `[가설·M2]` */
export const START_CLEAR = 15
/** 길에서 이보다 떨어져야 길 밖이다(m) `[가설·M2]` */
export const WILD_MARGIN = 20
/** 적이 설 칸의 여유 거리. 큰 적도 지난다 */
export const SPAWN_CLEARANCE = 2
/** 구성원이 서는 고리의 반경(m) */
const RING: Range = [1.5, 4]
const WILD_TRIES = 8

export interface PackGround {
  layout: WorldLayout
  regions: Uint8Array
  clearance: Uint8Array
  /** 시작 지점에서의 걸음 수 */
  steps: Int32Array
  seed: number
}

const between = (rng: RngState, [min, max]: Range) => min + (max - min) * nextFloat(rng)
export const inCourtyard = ({ courtyard }: WorldLayout, at: Readonly<Vec2>): boolean =>
  courtyard !== null && distance(at, courtyard.center) <= courtyard.radius

export const chunkAt = ({ size }: WorldLayout, { x, z }: Readonly<Vec2>): number =>
  Math.floor(z / CHUNK_SIZE) * (size / CHUNK_SIZE) + Math.floor(x / CHUNK_SIZE)

/** `chunk`를 가운데로 한 정사각형의 청크를 번호 순으로 `out`에 담는다. 활성 청크(06의 9.4절)는 `reach`가 1이다 */
export function chunksAround(
  { size }: WorldLayout,
  chunk: number,
  reach: number,
  out: number[],
): number {
  const row = size / CHUNK_SIZE
  const i = chunk % row
  const j = Math.floor(chunk / row)
  out.length = 0
  for (let z = Math.max(j - reach, 0); z <= Math.min(j + reach, row - 1); z++) {
    for (let x = Math.max(i - reach, 0); x <= Math.min(i + reach, row - 1); x++)
      out.push(z * row + x)
  }
  return out.length
}

/** 비중대로 하나를 고른다. 비중의 합이 0이면 null */
function pick<T>(rng: RngState, rows: readonly T[], weightOf: (row: T) => number): T | null {
  let left = nextFloat(rng) * rows.reduce((sum, row) => sum + weightOf(row), 0)
  for (const row of rows) {
    left -= weightOf(row)
    if (left < 0) return row
  }
  return null
}

const MEDIUMS = ['water', 'oil', 'ash'] as const

export function placePacks(ground: PackGround): PackSpawn[] {
  const { layout, regions, clearance, steps, seed } = ground
  const { size, start, pois, roads, templates, quietZones, windZones } = layout
  if (layout.handPacks) return numbered(handPacksOf(ground, layout.handPacks), true)
  const packs: PackSpawn[] = []
  const packDefs = new Map<string, PackDef>(layout.packs.map((each) => [each.id, each]))
  const poiSteps = new Map(pois.map((poi) => [poi.id, stepsTo(steps, size, standOf(layout, poi))]))
  const cellAt = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * size + Math.floor(x)
  const canStand = (at: Readonly<Vec2>) =>
    at.x >= 0 &&
    at.z >= 0 &&
    at.x < size &&
    at.z < size &&
    clearance[cellAt(at)] >= SPAWN_CLEARANCE &&
    steps[cellAt(at)] !== UNREACHED

  const rowsAt = (at: Readonly<Vec2>): readonly PackRow[] => {
    const region = layout.regions[regions[cellAt(at)]]
    const table =
      layout.courtyard && inCourtyard(layout, at) ? layout.courtyard.packTable : region?.packTable
    return (table ?? []).filter(({ from }) => {
      if (!from) return true
      const passed = poiSteps.get(from) ?? UNREACHED
      return passed !== UNREACHED && steps[cellAt(at)] >= passed
    })
  }

  /** 무리의 가운데 둘레에서 설 수 있는 자리. 없으면 가운데다 */
  const spotNear = (rng: RngState, at: Readonly<Vec2>): Vec2 => {
    for (let tried = 0; tried < 12; tried++) {
      const angle = nextFloat(rng) * TAU
      const away = between(rng, RING)
      const spot = { x: at.x + away * Math.cos(angle), z: at.z + away * Math.sin(angle) }
      if (canStand(spot)) return spot
    }
    return { x: at.x, z: at.z }
  }

  const memberOf = (
    rng: RngState,
    at: Readonly<Vec2>,
    enemy: EnemyId,
    elite: EliteId | null = null,
  ): SpawnMember => {
    const { mediums } = layout.regions[regions[cellAt(at)]]
    const medium = pick(rng, MEDIUMS, (each) => mediums[each]) ?? 'water'
    return { enemy, medium, elite, ...spotNear(rng, at) }
  }

  const membersOf = (rng: RngState, at: Readonly<Vec2>, id: PackId): SpawnMember[] =>
    (packDefs.get(id)?.members ?? []).flatMap(({ enemy, min, max }) =>
      Array.from({ length: min + nextInt(rng, max - min + 1) }, () => memberOf(rng, at, enemy)),
    )

  const add = (
    rng: RngState,
    at: Readonly<Vec2>,
    place: PackSpawn['place'],
    rows: readonly PackRow[],
  ): PackSpawn | null => {
    const row = pick(rng, rows, ({ weight }) => weight)
    if (!row) return null
    const spawn: PackSpawn = {
      ...{ id: 0, chunk: chunkAt(layout, at), x: at.x, z: at.z, region: regions[cellAt(at)] },
      ...{ place, pack: row.pack, members: membersOf(rng, at, row.pack) },
      minWedges: row.minWedges ?? 0,
      fallback: row.minWedges ? membersOf(rng, at, FALLBACK_PACK) : null,
    }
    packs.push(spawn)
    return spawn
  }

  // ── POI의 무리 ──
  pois.forEach((poi, index) => {
    const rng = streamOf(seed, index, 'poiPack')
    for (const { size: wanted, elite, ...local } of templates[poi.template].spawns) {
      const at = fromLocal(poi.at, poi.facing, local)
      if (!canStand(at)) continue
      const rows = rowsAt(at).filter(({ pack }) => packDefs.get(pack)?.size === wanted)
      const spawn = add(rng, at, poi.id, rows)
      if (spawn && elite && poi.elite) join(rng, spawn, poi.elite)
    }
  })

  function join(rng: RngState, spawn: PackSpawn, { enemy, mod }: EliteDef): void {
    const member = memberOf(rng, spawn, enemy, mod)
    spawn.members = [...spawn.members, member]
    if (spawn.fallback) spawn.fallback = [...spawn.fallback, member]
  }

  const isOpenGround = (at: Readonly<Vec2>, apart: number) =>
    canStand(at) &&
    distance(at, start) >= START_CLEAR &&
    pois.every((poi) => {
      const clear = Math.max(
        templates[poi.template].radius,
        poi.kind === 'sideBell' ? BELL_CLEAR : 0,
      )
      return distance(at, poi.at) > clear
    }) &&
    !quietZones.some((zone) => insidePolygon(at.x, at.z, zone)) &&
    packs.every((each) => distance(at, each) >= apart)

  // ── 길 위 ──
  roads.forEach(({ points, closed, width }, index) => {
    const rng = streamOf(seed, index, 'roadPack')
    let next: number | null = null
    for (const { x, z, along, dirX, dirZ } of sampleLine(points, closed ?? false, 1)) {
      const region = layout.regions[regions[cellAt({ x, z })]]
      if (!region) continue
      const { courtyard } = layout
      const gap =
        courtyard && inCourtyard(layout, { x, z }) ? courtyard.packGap : region.packs.onRoadGap
      next ??= between(rng, gap) / 2
      if (along < next) continue
      const side = (nextFloat(rng) - 0.5) * width
      const at = { x: x - dirZ * side, z: z + dirX * side }
      if (!isOpenGround(at, gap[0] / 2)) continue
      if (add(rng, at, 'road', rowsAt(at))) next = along + between(rng, gap)
    }
  })

  // ── 길 밖 ──
  const chunks = (size / CHUNK_SIZE) ** 2
  for (let chunk = 0; chunk < chunks; chunk++) {
    const rng = streamOf(seed, chunk, 'wildPack')
    const left = (chunk % (size / CHUNK_SIZE)) * CHUNK_SIZE
    const top = Math.floor(chunk / (size / CHUNK_SIZE)) * CHUNK_SIZE
    for (let tried = 0; tried < WILD_TRIES; tried++) {
      const at = { x: left + nextFloat(rng) * CHUNK_SIZE, z: top + nextFloat(rng) * CHUNK_SIZE }
      const region = layout.regions[regions[cellAt(at)]]
      if (!region) continue
      const yard = inCourtyard(layout, at) ? layout.courtyard : null
      const onRoad = yard ? yard.packGap : region.packs.onRoadGap
      const gap = yard ? yard.packGap : region.packs.offRoadGap
      if (!isOpenGround(at, onRoad[0] / 2)) continue
      if (packs.some((each) => each.place === 'wild' && distance(at, each) < gap[0])) continue
      const isWild = roads.every(
        ({ points, closed, width }) =>
          distanceToLine(at.x, at.z, points, closed) >= width / 2 + WILD_MARGIN,
      )
      // 안뜰은 좁아 길가도 길 밖으로 친다
      if (isWild || yard) add(rng, at, 'wild', rowsAt(at))
    }
  }

  // ── 길 위의 정예 ──
  layout.regions.forEach(({ roadElites }, index) => {
    const rng = streamOf(seed, index, 'roadElite')
    const free = packs.filter(
      (each) => each.place === 'road' && each.region === index && !inCourtyard(layout, each),
    )
    for (const elite of roadElites) {
      // 바람 구간의 식힘과 겹치면 둘을 가려 볼 수 없다(02의 4.4절)
      const fits = free.filter(
        (each) =>
          elite.mod !== 'elite.chilling' ||
          !windZones.some((zone) => insidePolygon(each.x, each.z, zone)),
      )
      if (fits.length === 0) continue
      const spawn = fits[nextInt(rng, fits.length)]
      free.splice(free.indexOf(spawn), 1)
      join(rng, spawn, elite)
    }
  })

  return numbered(packs)
}

/** 손으로 놓은 무리를 그대로 옮긴다. 난수를 쓰지 않는다 */
function handPacksOf({ layout, regions }: PackGround, packs: readonly HandPackDef[]): Unnumbered[] {
  return packs.map(({ id, at, poi, batch = 0, members }) => ({
    ...{ batch, chunk: chunkAt(layout, at), x: at.x, z: at.z },
    region: regions[Math.floor(at.z) * layout.size + Math.floor(at.x)],
    ...{ place: poi ?? 'road', pack: id, minWedges: 0, fallback: null },
    members: members.map(({ dx, dz, elite = null, ...rest }) => ({
      ...{ ...rest, elite, x: at.x + dx, z: at.z + dz },
    })),
  }))
}

type Unnumbered = Omit<PackSpawn, 'id'> & { batch?: number }

/**
 * 청크 순으로 늘어놓고 번호를 붙인다. `byRegion`이면 배치에 더한 차례와 지역이 먼저다. 저장이 번호로
 * 죽은 정예를 기억하므로, 지역을 더해도 앞서 만든 무리의 번호가 밀리지 않아야 한다
 */
function numbered(packs: readonly Unnumbered[], byRegion = false): PackSpawn[] {
  const counts = new Map<number, number>()
  const order = (a: Unnumbered, b: Unnumbered) =>
    (a.batch ?? 0) - (b.batch ?? 0) || a.region - b.region
  return [...packs]
    .sort((a, b) => (byRegion ? order(a, b) : 0) || a.chunk - b.chunk)
    .map(({ batch: _, ...each }) => {
      const within = counts.get(each.chunk) ?? 0
      counts.set(each.chunk, within + 1)
      return { ...each, id: each.chunk * SPAWNS_PER_CHUNK + within }
    })
}
