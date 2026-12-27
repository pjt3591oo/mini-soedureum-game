// 생성한 월드의 땅과, 그 위에 덮는 문과 둑(06의 9.3절). 월드는 바뀌지 않고 바뀌는 것은 상태(`LandState`)뿐이다.
import type { BankDef, WorldLayout } from '../../data/world/worldDef.ts'
import type { BankId, DistrictId, ForemanId, PoiId } from '../../shared/ids.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import { distanceToCollider } from './collide.ts'
import { distanceToSegment, eachCellIn, insidePolygon } from './geometry.ts'
import type { PackSpawn } from './packs.ts'
import { deadInPit } from './pits.ts'
import { isBankOpen, isGateOpen, type Progress, sootStage } from './progress.ts'
import type { ShoreGrid } from './shore.ts'
import type { WalkGrid } from './walkGrid.ts'
import type { SimWorld } from './world.ts'

/** 둑의 안쪽으로 갈 수 있는 깊이(m)와 초당 식는 열기(0.1 단위). 01의 5.1·14.5절 */
export const BANK = { stop: 6, coolPerSec: 200 } as const

/** 생성한 월드에만 있는 것. 전투 방의 `SimWorld.land`는 null이다 */
export interface Land extends ShoreGrid {
  readonly layout: WorldLayout
  /** 칸마다 막힌 까닭의 비트(`BLOCK`) */
  readonly blocked: Uint8Array
  /** 배치의 문마다, 닫혔을 때 덮는 칸 */
  readonly gates: readonly GateCover[]
  readonly banks: readonly BankCover[]
  readonly spawns: readonly PackSpawn[]
  readonly spawnsByChunk: readonly (readonly number[])[]
  heightAt(x: number, z: number): number
  districtAt(x: number, z: number): DistrictId | null
  /** 지금의 문과 둑. 회차가 아닌 월드에서는 null이고, 그때 문은 닫힌 충돌체로 보이고 둑은 없다 */
  readonly now: DeepReadonly<LandState> | null
}

/** 회차마다 바뀌는 것. 해시에 들어간다. POI(M2-5)도 여기에 더한다 */
export interface LandState {
  sootStage: 0 | 1 | 2 | 3
  /** 문의 id마다 열렸는가 */
  gates: Record<string, boolean>
  /** 걷힌 둑은 true. 없는 둑도 걷힌 것으로 둔다 */
  banks: Record<BankId, boolean>
  /** 플레이어가 선 청크. 3단계가 적는다 */
  chunk: number
  /** 적의 칸마다, 돌아가는 길에 마지막으로 1 m를 나아간 자리와 그 뒤의 세계 틱 */
  returns: { x: number; z: number; ticks: number }[]
  /** 적의 칸마다, 어느 무리의 몇째 구성원인가. 무리가 아니면 `pack`이 -1이다. `knew`는 감지한 것을 무리에 알렸는가 */
  owners: { pack: number; member: number; knew: boolean }[]
  /** `Land.spawns`의 번호마다 */
  packs: PackState[]
  /** 파도가 맡아 둔 칸. 무리는 이만큼을 남기고 깨어난다 */
  reserved: number
  // 아래 셋은 저장에 들어간다(06의 12.1절 6~8). ID 순이다
  /** 울린 곁종. `bells.rung` */
  rung: PoiId[]
  /** 꺾은 도편수. `foremen.beaten` */
  beaten: ForemanId[]
  /** 처치한 정예의 `PackSpawn.id`. 생성점 하나에 정예는 하나다. `world.deadElites` */
  deadElites: number[]
  /** 되울림의 단계. 무리의 구성이 이것을 본다. 이야기에는 칸이 없다 */
  tier?: number
}

interface Lands {
  land?: LandState
  run?: { street?: { inside: boolean; land: LandState } }
}
/** 지금 선 땅의 무리와 울린 종. 가라앉은 거리에 있는 동안은 거리의 것이고, `state.land`는 늘 골짜기의 것이다 */
export function landHere(state: Lands): LandState | undefined
export function landHere(state: DeepReadonly<Lands>): DeepReadonly<LandState> | undefined
export function landHere({ land, run }: DeepReadonly<Lands>): DeepReadonly<LandState> | undefined {
  return run?.street?.inside ? run.street.land : land
}

/** 무리 하나의 상태(06의 9.4절). 저장하지 않는다. 불러오면 정예만 빼고 모두 다시 생긴다 */
export interface PackState {
  /** 산 구성원이 모두 적의 칸에 나와 있다 */
  awake: boolean
  /** 죽은 구성원의 비트 */
  dead: number
  /** 청크가 비활성이 된 틱. 활성이거나 아직 가 본 적이 없으면 -1 */
  inactiveSince: number
  /** 마지막으로 구성원이 죽은 틱. 기다리는 재생성이 없으면 -1 */
  diedAt: number
  /** 어느 구성으로 나왔는가. null이면 다음에 깨어날 때 박은 쐐기를 보고 정한다 */
  cast: 'own' | 'fallback' | null
}

/** 회차를 시작하는 진행. 이름은 저장의 것이다 */
export interface LandProgress extends Progress {
  slain: readonly ForemanId[]
  rung?: readonly PoiId[]
  deadElites?: readonly number[]
  /** 굴에서 쓰러진 자리를 되짚는다 */
  spentSpawns?: readonly string[]
  tier?: number
}

const NEW_RUN: LandProgress = { slain: [], holding: false, coldGateOpen: false }

export function createLandState(
  { layout, spawns }: Land,
  enemies: number,
  progress: LandProgress = NEW_RUN,
): LandState {
  const isOpen = (id: BankId) => isBankOpen(layout, id, progress)
  return {
    sootStage: sootStage(progress) as LandState['sootStage'],
    gates: Object.fromEntries(
      layout.gates.map((gate) => [gate.id, isGateOpen(layout, gate, progress)]),
    ),
    banks: {
      'bank.charWood': isOpen('bank.charWood'),
      'bank.slagFlat': isOpen('bank.slagFlat'),
      'bank.coldRidge': isOpen('bank.coldRidge'),
      'bank.courtyard': isOpen('bank.courtyard'),
    },
    chunk: -1,
    returns: Array.from({ length: enemies }, () => ({ x: 0, z: 0, ticks: 0 })),
    owners: Array.from({ length: enemies }, () => ({ pack: -1, member: 0, knew: false })),
    packs: spawns.map((each) => ({
      ...{ awake: false, dead: deadInPit(each, progress.spentSpawns) },
      ...{ inactiveSince: -1, diedAt: -1, cast: null },
    })),
    reserved: 0,
    rung: [...(progress.rung ?? [])].sort(),
    beaten: [...progress.slain].sort(),
    deadElites: [...(progress.deadElites ?? [])].sort((a, b) => a - b),
    ...(progress.tier && { tier: progress.tier }),
  }
}

// ── 덮개 ──

/** 닫혔을 때 여유 거리의 상한을 정하는 칸들 */
export interface Cover {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly depth: number
  /** 막힌 칸이 0, 그 둘레가 1과 2. 나머지는 255로 덮지 않는다. 길찾기는 2까지만 가린다 */
  readonly limit: Uint8Array
}
export interface GateCover extends Cover {
  readonly id: string
}
export interface BankCover extends Cover {
  readonly id: BankId
  readonly polygon: readonly Readonly<Vec2>[]
}
const HALO = 2

export function coverOf(cells: readonly number[], size: number): Cover {
  let [left, top, right, bottom] = [size, size, 0, 0]
  for (const cell of cells) {
    left = Math.min(left, (cell % size) - HALO)
    right = Math.max(right, (cell % size) + HALO)
    top = Math.min(top, Math.floor(cell / size) - HALO)
    bottom = Math.max(bottom, Math.floor(cell / size) + HALO)
  }
  const width = Math.max(right - left + 1, 0)
  const depth = Math.max(bottom - top + 1, 0)
  const limit = new Uint8Array(width * depth).fill(255)
  for (const cell of cells) {
    const at = (Math.floor(cell / size) - top) * width + (cell % size) - left
    for (let dj = -HALO; dj <= HALO; dj++) {
      for (let di = -HALO; di <= HALO; di++) {
        const each = at + dj * width + di
        limit[each] = Math.min(limit[each], Math.max(Math.abs(di), Math.abs(dj)))
      }
    }
  }
  return { left, top, width, depth, limit }
}

export function bankCoverOf({ id, polygon }: BankDef, size: number): BankCover {
  const cells: number[] = []
  eachCellIn(polygon, size, (cell) => cells.push(cell))
  return { ...coverOf(cells, size), id, polygon }
}

export function limitAt({ left, top, width, depth, limit }: Cover, x: number, z: number): number {
  const i = Math.floor(x) - left
  const j = Math.floor(z) - top
  return i < 0 || j < 0 || i >= width || j >= depth ? 255 : limit[j * width + i]
}

const posts = new WeakMap<SimWorld, readonly Cover[]>()

/**
 * 문마다 문설주가 막는 칸. 문설주는 길의 폭 안에 서고 생성한 뒤에 더해져 보행 격자에 없다(app/pondStage.ts).
 * 문이 열려도 남는다. 같은 월드의 것은 한 번만 만든다
 */
function postsOf(world: SimWorld, { layout, size }: Land): readonly Cover[] {
  const known = posts.get(world)
  if (known) return known
  const near: number[] = []
  const found = layout.gates.map(({ at, width }) => {
    const cells = new Set<number>()
    const reach = width / 2 + HALO
    world.queryColliders(at.x, at.z, reach, near)
    for (const index of near) {
      const collider = world.colliders[index]
      if (collider.gate !== null) continue
      for (let j = Math.floor(at.z - reach); j <= at.z + reach; j++) {
        for (let i = Math.floor(at.x - reach); i <= at.x + reach; i++) {
          const center = { x: i + 0.5, z: j + 0.5 }
          if (world.walk.clearanceAt(center.x, center.z) === 0) continue
          if (distanceToCollider(center, collider) < 0.5) cells.add(j * size + i)
        }
      }
    }
    return coverOf([...cells], size)
  })
  posts.set(world, found)
  return found
}

/**
 * 지금의 문과 둑을 덮은 월드. sim의 모든 시스템은 이것을 읽는다. 상태를 볼 때마다 읽으므로 다시 만들지 않는다.
 * 열린 문은 충돌체와 막힌 칸이 함께 빠지고, 닫힌 둑은 길찾기에서만 막힌 칸이다.
 */
export function openWorld(world: SimWorld, now: DeepReadonly<LandState> | undefined): SimWorld {
  if (!world.land || !now) return world
  const land: Land = { ...world.land, now }
  const { colliders, walk } = world
  const jambs = postsOf(world, land)
  const live: WalkGrid = {
    x: walk.x,
    z: walk.z,
    size: walk.size,
    clearanceAt(x, z) {
      let least = walk.clearanceAt(x, z)
      if (least === 0) return 0
      for (const gate of land.gates) {
        if (!now.gates[gate.id]) least = Math.min(least, limitAt(gate, x, z))
      }
      for (const jamb of jambs) least = Math.min(least, limitAt(jamb, x, z))
      for (const bank of land.banks) {
        if (!now.banks[bank.id]) least = Math.min(least, limitAt(bank, x, z))
      }
      return least
    },
  }
  return {
    ...world,
    land,
    walk: live,
    queryColliders(x, z, r, out) {
      const count = world.queryColliders(x, z, r, out)
      let kept = 0
      for (let i = 0; i < count; i++) {
        const { gate } = colliders[out[i]]
        if (gate === null || !now.gates[gate]) out[kept++] = out[i]
      }
      if (kept !== count) out.length = kept
      return kept
    },
  }
}

// ── 둑 ──

/** 닫힌 둑 안의 자리. `depth`가 0이면 둑 밖이고 나머지 값은 뜻이 없다 */
export interface BankSpot {
  depth: number
  /** 경계에서 안쪽을 보는 단위 벡터 */
  inX: number
  inZ: number
}

/** 닫힌 둑의 경계에서 안쪽으로 얼마나 들어왔는가. 걷힌 둑은 보지 않는다 */
export function probeBank({ banks, now }: Land, x: number, z: number, out: BankSpot): number {
  out.depth = 0
  if (!now) return 0
  for (const bank of banks) {
    const { left, top, width, depth, polygon } = bank
    if (now.banks[bank.id] || x < left || z < top || x > left + width || z > top + depth) continue
    if (!insidePolygon(x, z, polygon)) continue
    let least = Number.POSITIVE_INFINITY
    let edge = 0
    for (let i = 0; i < polygon.length; i++) {
      const away = distanceToSegment(x, z, polygon[i], polygon[(i + 1) % polygon.length])
      if (away >= least) continue
      least = away
      edge = i
    }
    const a = polygon[edge]
    const b = polygon[(edge + 1) % polygon.length]
    const length = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2) || 1
    const normalX = -(b.z - a.z) / length
    const normalZ = (b.x - a.x) / length
    // 다각형의 도는 방향을 묻지 않는다. 점이 안에 있으므로 점 쪽이 안쪽이다
    const side = (x - a.x) * normalX + (z - a.z) * normalZ < 0 ? -1 : 1
    out.depth = least
    out.inX = normalX * side
    out.inZ = normalZ * side
    return least
  }
  return 0
}

const spot: BankSpot = { depth: 0, inX: 0, inZ: 0 }

/** 깊이 6 m에서 멈춘다. 옮겼으면 true다 */
export function pushFromBank(land: Land, body: Vec2): boolean {
  let moved = false
  // 모퉁이에서는 한 변에서 빼면 옆 변이 남는다
  for (let pass = 0; pass < 3; pass++) {
    const over = probeBank(land, body.x, body.z, spot) - BANK.stop
    if (over <= 1e-9) return moved
    body.x -= spot.inX * over
    body.z -= spot.inZ * over
    moved = true
  }
  return moved
}

/** 선분이 닫힌 둑에 걸리지 않는가. 적의 길찾기는 깊이 0부터 막힌 것으로 본다 */
export function clearsBanks(land: Land, x: number, z: number, dx: number, dz: number): boolean {
  const { banks, now } = land
  if (!now) return true
  for (const { id, left, top, width, depth, polygon } of banks) {
    if (now.banks[id]) continue
    if (Math.max(x, x + dx) < left || Math.min(x, x + dx) > left + width) continue
    if (Math.max(z, z + dz) < top || Math.min(z, z + dz) > top + depth) continue
    if (insidePolygon(x, z, polygon)) return false
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i]
      const b = polygon[(i + 1) % polygon.length]
      const edgeX = b.x - a.x
      const edgeZ = b.z - a.z
      const cross = dx * edgeZ - dz * edgeX
      if (cross === 0) continue
      const t = ((a.x - x) * edgeZ - (a.z - z) * edgeX) / cross
      const u = ((a.x - x) * dz - (a.z - z) * dx) / cross
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return false
    }
  }
  return true
}
