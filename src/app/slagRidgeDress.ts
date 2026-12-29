// 찌끼벌과 식은 능선을 render가 받는 모양으로 꾸민다(02의 4.3절, 4.4절): 땅의 무늬가 바뀌는 자리, 기름이 고인 수렁과
// 그 굳은 테두리, 굴뚝 끝의 불, 벼랑의 돌 선반(비탈의 돌계단은 셰이더가 새긴다). 여기서 더하는 것은 모두 그림이다. 막는 자리와 규칙은 바꾸지 않는다.
import { RIDGE_RAMPS } from '../data/world/ridgeTerrain.ts'
import { SLAG_MIRE_LEVEL } from '../data/world/slagTerrain.ts'
import { COLD_RIDGE_RAMPS } from '../data/world/stages/coldRidgeTerrain.ts'
import { moduleAt, type Structure } from '../data/world/structures.ts'
import { FOUNDRY_CENTER } from '../data/world/valleyTerrain.ts'
import type { WorldLayout } from '../data/world/worldDef.ts'
import type { FixedLight } from '../render/build/bake.ts'
import type { FarLand } from '../render/build/farLands.ts'
import type { PavedLine } from '../render/build/terrainMap.ts'
import { hash } from '../shared/hash.ts'
import { depthIn } from '../sim/world/geometry.ts'
import { BLOCK } from '../sim/world/ground.ts'
import type { PlacedStructure } from '../sim/world/place.ts'

/** `TerrainMap.liquid`의 값. render의 LIQUID와 같다 */
const [DRY, OIL] = [0, 2]

/** 지역의 경계까지의 거리(m). 안쪽이 양수다. 지면이 쓰는 render/build/farLands.ts의 함수와 같은 값이다 */
const depthInLand = ({ polygon, hole }: FarLand, x: number, z: number): number =>
  Math.min(depthIn(x, z, polygon), Math.hypot(x - hole.x, z - hole.z) - hole.radius)

type HeightAt = (x: number, z: number) => number

/** 대주조당의 돌바닥은 둘레길의 바깥까지다. 여기서부터 지역의 땅이다(m) */
const FOUNDRY_FLOOR = 141

export interface FarLands {
  slag?: FarLand
  ridge?: FarLand
}

export function farLands({ regions, pois, templates }: WorldLayout): FarLands {
  const hasFoundry = regions.some(({ id }) => id === 'region.greatFoundry')
  const landOf = (region: string, yard: string): FarLand | undefined => {
    const area = regions.find(({ id }) => id === region)?.area
    const poi = pois.find(({ id }) => id === yard)
    if (!area || !('polygon' in area) || !poi) return undefined
    return {
      polygon: area.polygon.map(({ x, z }) => ({ x, z })),
      // 스테이지의 땅은 통째로 한 지역이라 대주조당의 둥근 바닥이 없다
      hole: hasFoundry
        ? { ...FOUNDRY_CENTER, radius: FOUNDRY_FLOOR }
        : { x: -9999, z: -9999, radius: 0 },
      yard: { ...poi.at, radius: templates[poi.template].radius },
    }
  }
  const slag = landOf('region.slagFlat', 'poi.keeperYard')
  const ridge = landOf('region.coldRidge', 'poi.bellowsYard')
  return { ...(slag && { slag }), ...(ridge && { ridge }) }
}

/** 벌과 능선의 자리는 돌을 깔지 않은 맨땅이다. 길에만 돌판이 남는다 */
export const paveFar = <T extends PavedLine & { readonly id?: string }>(
  { slag, ridge }: FarLands,
  lines: readonly T[],
): T[] =>
  lines.filter(
    ({ id, points: [at] }) =>
      id === undefined ||
      ![slag, ridge].some((land) => land !== undefined && depthInLand(land, at.x, at.z) > 0),
  )

/** 기름이 고인 칸. 벌에서 걸을 수 없고 귀퉁이 하나라도 수렁의 겉면보다 낮다 */
export function mireCells(
  { slag }: FarLands,
  size: number,
  heights: Float32Array,
  blocked: Uint8Array,
): (cell: number) => number {
  const row = size + 1
  return (cell) => {
    if (!slag || (blocked[cell] & ~BLOCK.solid) === 0) return DRY
    const x = cell % size
    const z = Math.floor(cell / size)
    const at = z * row + x
    const lowest = Math.min(heights[at], heights[at + 1], heights[at + row], heights[at + row + 1])
    return lowest < SLAG_MIRE_LEVEL && depthInLand(slag, x + 0.5, z + 0.5) > 0 ? OIL : DRY
  }
}

/** 벌의 굴뚝은 끝에 바랜 불이 붙었다 */
export const burning =
  ({ slag }: FarLands) =>
  <T extends Structure>(each: T): T =>
    each.kind === 'chimney' && slag && depthInLand(slag, each.x, each.z) > 0
      ? { ...each, state: 'lit' }
      : each

/** 굴뚝 끝의 불이 밑동 둘레에 내려앉은 빛. 굴뚝이 높아 넓고 옅다 */
export const stackFires = (structures: readonly PlacedStructure[]): FixedLight[] =>
  structures
    .filter(({ kind, state }) => kind === 'chimney' && state === 'lit')
    .map(({ x, y, z, height }) => ({ x, y: y + height + 0.4, z, radius: 9.5 }))

// ── 막힌 땅에 세우는 그림 ─────────────────────────────────────────

interface Terrain {
  size: number
  blocked: Uint8Array
  heightAt: HeightAt
}

const chance = (name: string, i: number, j: number, salt: number) =>
  (hash(name, i, j, salt) % 4096) / 4096
const cm = (value: number) => Math.round(value * 100) / 100
const AROUND = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI)

const openIn = ({ size, blocked }: Terrain) => {
  const isOpen = (x: number, z: number) =>
    x >= 0 &&
    z >= 0 &&
    x < size &&
    z < size &&
    (blocked[Math.floor(z) * size + Math.floor(x)] & ~BLOCK.solid) === 0
  return {
    isOpen,
    touches: (x: number, z: number, radius: number) =>
      AROUND.some((angle) => isOpen(x + radius * Math.cos(angle), z + radius * Math.sin(angle))),
  }
}

/** 지역의 상자를 `gap` m 격자로 훑는다. 칸마다 한 자리를 흔들어 준다 */
function* scatter(land: FarLand, name: string, gap: number, sway: number) {
  const xs = land.polygon.map(({ x }) => x)
  const zs = land.polygon.map(({ z }) => z)
  const [left, right, top, bottom] = [
    Math.floor(Math.min(...xs) / gap),
    Math.ceil(Math.max(...xs) / gap),
    Math.floor(Math.min(...zs) / gap),
    Math.ceil(Math.max(...zs) / gap),
  ]
  for (let j = top; j < bottom; j++) {
    for (let i = left; i < right; i++) {
      const x = cm((i + 0.5 + sway * (chance(name, i, j, 1) - 0.5)) * gap)
      const z = cm((j + 0.5 + sway * (chance(name, i, j, 2) - 0.5)) * gap)
      if (depthInLand(land, x, z) > 2) yield { i, j, x, z }
    }
  }
}

/** 수렁 가의 굳은 딱지: 격자의 간격, 걷는 땅의 끝에서 물러난 거리와 가장 먼 거리(m) */
const CRUST = { gap: 1.15, from: 0.3, to: 1.2, float: 0.05 }
const CRUST_SIZES = [
  { width: 1.7, height: 0.5, depth: 1.7 },
  { width: 1.1, height: 0.36, depth: 1.1 },
] as const
/** 벌판을 둘러싼 큰 찌끼 언덕 */
const HILLS = { gap: 5.2, from: 5, to: 24, width: 6.4, height: 2.9, nearCamera: 0.25 }

/** 수렁을 두른 굳은 딱지와 수렁에 뜬 딱지, 그 너머의 찌끼 언덕 */
export function slagEdge(lands: FarLands, terrain: Terrain): PlacedStructure[] {
  const { slag } = lands
  if (!slag) return []
  const { heightAt } = terrain
  const { isOpen, touches } = openIn(terrain)
  const found: PlacedStructure[] = []
  for (const { i, j, x, z } of scatter(slag, 'crust', CRUST.gap, 0.7)) {
    if (isOpen(x, z)) continue
    const turn = chance('crust', i, j, 4) * 2 * Math.PI
    const y = heightAt(x, z)
    const isLip = !touches(x, z, CRUST.from) && touches(x, z, CRUST.to)
    const isAfloat = y < SLAG_MIRE_LEVEL && chance('crust', i, j, 3) < CRUST.float
    if (!isLip && !isAfloat) continue
    const size = CRUST_SIZES[chance('crust', i, j, 5) < 0.6 ? 0 : 1]
    found.push({ ...moduleAt('slagHeap', { x, z }, turn), ...size, state: 'crust', y })
  }
  for (const { i, j, x, z } of scatter(slag, 'hills', HILLS.gap, 0.6)) {
    if (isOpen(x, z) || touches(x, z, HILLS.from) || touches(x, z, HILLS.from - 1.6)) continue
    if (![9, 14, 19, HILLS.to].some((radius) => touches(x, z, radius))) continue
    const y = heightAt(x, z)
    if (y < SLAG_MIRE_LEVEL + 0.3) continue
    // 화면에서 바로 위에 걷는 땅이 있으면 성기게 둔다
    const covers = [5, 8].some((away) => isOpen(x + away * 0.7, z - away * 0.7))
    if (covers && chance('hills', i, j, 3) > HILLS.nearCamera) continue
    const { width, height } = HILLS
    const turn = chance('hills', i, j, 4) * 2 * Math.PI
    found.push({
      ...{ ...moduleAt('slagHeap', { x, z }, turn), width, height, depth: width, y },
    })
  }
  return found
}

/** 벼랑에 드러난 돌 선반의 크기. 벼랑의 높이에 맞는 가장 큰 것을 고른다 */
const SHELVES = [
  { width: 3.1, height: 2.6, depth: 1.5 },
  { width: 2.9, height: 1.6, depth: 1.2 },
  { width: 2.4, height: 0.9, depth: 1.1 },
] as const
/** 이웃한 선반의 사이(m) */
const SHELF_GAP = 2.3

/** 돌 단의 벼랑을 따라 두른 수평의 켜 */
export function ridgeShelves(lands: FarLands, terrain: Terrain): PlacedStructure[] {
  const { ridge } = lands
  if (!ridge) return []
  const { heightAt } = terrain
  const { isOpen, touches } = openIn(terrain)
  const found: PlacedStructure[] = []
  const taken = new Map<string, { x: number; z: number }[]>()
  const cellOf = (x: number, z: number) => [Math.floor(x / SHELF_GAP), Math.floor(z / SHELF_GAP)]
  const isTaken = (x: number, z: number) => {
    const [i, j] = cellOf(x, z)
    for (let b = j - 1; b <= j + 1; b++) {
      for (let a = i - 1; a <= i + 1; a++) {
        if (taken.get(`${a},${b}`)?.some((at) => Math.hypot(at.x - x, at.z - z) < SHELF_GAP)) {
          return true
        }
      }
    }
    return false
  }
  for (const { i, j, x, z } of scatter(ridge, 'shelves', 0.8, 0.5)) {
    if (isOpen(x, z) || !touches(x, z, 1.7) || isTaken(x, z)) continue
    // 비탈을 오르는 자리는 돌계단이 차지한다
    if (nearRamp(x, z)) continue
    const [dx, dz] = [
      heightAt(x + 0.8, z) - heightAt(x - 0.8, z),
      heightAt(x, z + 0.8) - heightAt(x, z - 0.8),
    ]
    const steep = Math.hypot(dx, dz)
    if (steep < 0.6) continue
    const [ux, uz] = [dx / steep, dz / steep]
    const drop = heightAt(x + ux, z + uz) - heightAt(x - ux, z - uz)
    const size = SHELVES.find(({ height }) => height <= drop + 0.25)
    if (!size) continue
    // 앞면(+z)이 아래쪽을 본다
    const facing = Math.atan2(ux, -uz) + 0.24 * (chance('shelves', i, j, 3) - 0.5)
    const at = { x, z }
    found.push({ ...moduleAt('steps', at, facing), ...size, state: 'shelf', y: heightAt(x, z) })
    const key = cellOf(x, z).join()
    taken.set(key, [...(taken.get(key) ?? []), at])
  }
  return found
}

/** 언 물줄기: 격자의 간격, 얼음이 몰린 덩이의 크기(m), 얼음이 진 덩이의 비율, 벼랑의 가장 낮은 높이(m) */
const ICE = { gap: 2.6, patch: 30, often: 0.4, least: 1.4 }
const ICE_HEIGHTS = [3, 2.3, 1.6] as const

/** 화면 위쪽의 벼랑에 언 물줄기. 앞이 카메라를 보는 벼랑에만 건다. 몇 군데에 몰려 있다 */
export function ridgeIce(lands: FarLands, terrain: Terrain): PlacedStructure[] {
  const { ridge } = lands
  if (!ridge) return []
  const { heightAt } = terrain
  const { isOpen, touches } = openIn(terrain)
  const found: PlacedStructure[] = []
  for (const { i, j, x, z } of scatter(ridge, 'ice', ICE.gap, 0.4)) {
    if (chance('icePatch', Math.floor(x / ICE.patch), Math.floor(z / ICE.patch), 1) > ICE.often)
      continue
    if (isOpen(x, z) || !touches(x, z, 1.6) || nearRamp(x, z)) continue
    const [dx, dz] = [
      heightAt(x + 0.9, z) - heightAt(x - 0.9, z),
      heightAt(x, z + 0.9) - heightAt(x, z - 0.9),
    ]
    const steep = Math.hypot(dx, dz)
    if (steep < 0.8) continue
    const [ux, uz] = [dx / steep, dz / steep]
    // 벼랑이 북동으로 오르는 곳이라야 앞면이 보인다
    if (ux - uz < 0.75) continue
    // 걷는 땅의 위로 솟은 벼랑만이다. 발밑으로 떨어지는 쪽에는 걸지 않는다
    if (!isOpen(x - 1.7 * ux, z - 1.7 * uz)) continue
    const foot = { x: cm(x - 0.6 * ux), z: cm(z - 0.6 * uz) }
    const y = heightAt(foot.x, foot.z)
    const rise = heightAt(x + 1.6 * ux, z + 1.6 * uz) - y
    if (rise < ICE.least) continue
    const height = ICE_HEIGHTS.find((each) => each <= rise + 0.4) ?? 1.6
    const facing = Math.atan2(ux, -uz) + 0.3 * (chance('ice', i, j, 3) - 0.5)
    found.push({ ...moduleAt('iceFall', foot, facing), height, y })
  }
  return found
}

const nearRamp = (x: number, z: number): boolean =>
  [...RIDGE_RAMPS, ...COLD_RIDGE_RAMPS].some(({ low, high, half }) => {
    const [dx, dz] = [high[0] - low[0], high[1] - low[1]]
    const length = Math.hypot(dx, dz)
    const along = ((x - low[0]) * dx + (z - low[1]) * dz) / length
    const across = ((z - low[1]) * dx - (x - low[0]) * dz) / length
    return along > -1 && along < length + 1 && Math.abs(across) < half + 1.3
  })

/** 지역의 흔적이 발치에 붙는 시설과 기둥, 시설의 반폭 밖으로 물린 거리(m) */
const TRIMMED: ReadonlySet<string> = new Set([
  ...['sideBellFrame', 'anvil', 'quenchVat', 'clusteredPillar', 'chimney', 'castLadle'],
])
const TRIM = { out: 0.3, flat: { width: 1.5, height: 0.3, depth: 1 } }

/**
 * 종, 제단, 담금통의 발치. 벌에서는 찌끼 딱지가 엉겨 붙었고 능선에서는 얇은 돌 켜가 받쳤다.
 * 정강이보다 낮고 시설에 붙어 있어 길을 막는 것처럼 보이지 않는다. 앞(남서쪽)은 다가서는 자리라 비운다
 */
export const trims =
  (lands: FarLands, { heightAt }: Terrain) =>
  (each: PlacedStructure, index: number): PlacedStructure[] => {
    if (!TRIMMED.has(each.kind)) return []
    const isSlag = lands.slag !== undefined && depthInLand(lands.slag, each.x, each.z) > 0
    const isRidge = lands.ridge !== undefined && depthInLand(lands.ridge, each.x, each.z) > 0
    if (!isSlag && !isRidge) return []
    // 화면의 위쪽과 양옆. 각도는 북동(-45°)에서 잰다
    return [-1.7, -0.75, 0.1, 0.95, 1.8].flatMap((turn, i) => {
      if (chance('trim', index, i, 1) < 0.25) return []
      const angle = -Math.PI / 4 + turn + 0.4 * (chance('trim', index, i, 2) - 0.5)
      // 네모난 시설은 그 쪽의 반폭만큼 물린다
      const own = angle - each.facing
      const [c, s] = [Math.abs(Math.cos(own)), Math.abs(Math.sin(own))]
      const half = Math.min(
        each.width / 2 / Math.max(c, 1e-3),
        each.depth / 2 / Math.max(s, 1e-3),
        Math.hypot(each.width, each.depth) / 2,
      )
      const at = {
        x: cm(each.x + (half + TRIM.out) * Math.cos(angle)),
        z: cm(each.z + (half + TRIM.out) * Math.sin(angle)),
      }
      const y = heightAt(at.x, at.z)
      if (isSlag) {
        const facing = chance('trim', index, i, 3) * 2 * Math.PI
        return [{ ...moduleAt('slagHeap', at, facing), ...CRUST_SIZES[1], state: 'crust', y }]
      }
      return [{ ...moduleAt('steps', at, angle + Math.PI / 2), ...TRIM.flat, state: 'shelf', y }]
    })
  }

/** 능선 너머로 보이는 풀무 갈비: 격자의 간격, 걷는 땅에서의 거리(m), 서는 비율 */
const RIBS = { gap: 13, near: 5, far: 14, often: 0.55 }

/** 걷는 땅의 화면 위쪽 너머에 셋씩 줄지어 휜 갈비 */
export function farRibs(lands: FarLands, terrain: Terrain): PlacedStructure[] {
  const { ridge } = lands
  if (!ridge) return []
  const { isOpen, touches } = openIn(terrain)
  const found: PlacedStructure[] = []
  for (const { i, j, x, z } of scatter(ridge, 'ribs', RIBS.gap, 0.5)) {
    if (chance('ribs', i, j, 3) > RIBS.often) continue
    // 셋이 화면의 가로(동남쪽)로 선다
    for (const step of [-1, 0, 1]) {
      const at = { x: cm(x + step * 2.6), z: cm(z + step * 2.6) }
      if (isOpen(at.x, at.z) || touches(at.x, at.z, 3)) continue
      const isAbove = [RIBS.near, 8, 11, RIBS.far].some((d) =>
        isOpen(at.x - 0.7 * d, at.z + 0.7 * d),
      )
      const covers = [3, 6, 9].some((d) => isOpen(at.x + 0.7 * d, at.z - 0.7 * d))
      if (!isAbove || covers) continue
      const y = terrain.heightAt(at.x, at.z)
      found.push({ ...moduleAt('bellowsRib', at, Math.PI / 4 + 0.1 * step), y })
    }
  }
  return found
}
