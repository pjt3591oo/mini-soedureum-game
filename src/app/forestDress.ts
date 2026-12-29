// 숯막 숲을 render가 받는 모양으로 꾸민다(02의 4.2절): 재가 쌓인 땅, 불이 남은 가마, 둔덕 너머의 고사목.
// 여기서 더하는 것은 모두 그림이다. 막는 자리와 규칙은 바꾸지 않는다.
import { ashAt, moduleAt, type Structure } from '../data/world/structures.ts'
import type { WorldLayout } from '../data/world/worldDef.ts'
import type { FixedLight } from '../render/build/bake.ts'
import type { AshLand, Burn, PavedLine } from '../render/build/terrainMap.ts'
import { hash } from '../shared/hash.ts'
import type { Vec2 } from '../shared/types.ts'
import { distanceToSegment } from '../sim/world/geometry.ts'
import { BLOCK } from '../sim/world/ground.ts'
import type { PlacedStructure } from '../sim/world/place.ts'

/** 안쪽 둘레길의 서쪽 토막은 대주조당의 돌바닥이다. 여기서부터 서쪽에 재가 쌓인다(m) */
const ASH_EAST = 346

/** 숯가마 야영지의 셋에만 불이 남아 있다 */
const LIT_CAMP = { x: 222, z: 424, radius: 30 } as const
/** 아궁이 앞의 불빛. 바닥에서 잰 높이, 가마의 가운데에서 나온 거리, 닿는 반경(m) */
const KILN_FIRE = { height: 0.9, out: 2.9, radius: 7 }

export const kindled = <T extends Structure>(each: T): T =>
  each.kind === 'charKiln' && Math.hypot(each.x - LIT_CAMP.x, each.z - LIT_CAMP.z) < LIT_CAMP.radius
    ? { ...each, state: 'lit' }
    : each

/** 켜진 가마마다 앞면(+z)으로 새어 나오는 불빛 */
export const kilnFires = (structures: readonly PlacedStructure[]): FixedLight[] =>
  structures
    .filter(({ kind, state }) => kind === 'charKiln' && state === 'lit')
    .map(({ x, y, z, facing }) => ({
      x: x - KILN_FIRE.out * Math.sin(facing),
      y: y + KILN_FIRE.height,
      z: z + KILN_FIRE.out * Math.cos(facing),
      radius: KILN_FIRE.radius,
    }))

/** `x ≤ limit`인 쪽만 남긴다 */
function clipEast(polygon: readonly Readonly<Vec2>[], limit: number): Vec2[] {
  return polygon.flatMap((a, i) => {
    const b = polygon[(i + 1) % polygon.length]
    const kept = a.x <= limit ? [{ x: a.x, z: a.z }] : []
    if (a.x <= limit === b.x <= limit) return kept
    return [...kept, { x: limit, z: a.z + ((b.z - a.z) * (limit - a.x)) / (b.x - a.x) }]
  })
}

/** 재가 쌓인 땅의 동쪽 끝(m). 대주조당이 없는 스테이지에서는 땅 전체다 */
const eastOf = ({ regions, size }: WorldLayout): number =>
  regions.some(({ id }) => id === 'region.greatFoundry') ? ASH_EAST : size

const forestOf = (def: WorldLayout): Vec2[] | null => {
  const area = def.regions.find(({ id }) => id === 'region.charWood')?.area
  return area && 'polygon' in area ? clipEast(area.polygon, eastOf(def)) : null
}

const isInside = (polygon: readonly Vec2[], x: number, z: number): boolean => {
  let inside = false
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) inside = !inside
  })
  return inside
}

/** 재가 쌓인 숲과 불에 덴 자리: 가마의 발치, 화로 둘레, 숯어미 터의 테 */
export function ashLand(
  def: WorldLayout,
  structures: readonly Readonly<Structure>[],
): AshLand | undefined {
  const polygon = forestOf(def)
  if (!polygon) return undefined
  const burns: Burn[] = structures.flatMap(({ kind, state, x, z }) => {
    if (kind === 'charKiln') return [{ x, z, radius: state === 'lit' ? 4.6 : 3.4 }]
    return kind === 'brazier' ? [{ x, z, radius: 1.7 }] : []
  })
  const yard = def.pois.find(({ id }) => id === 'poi.charMotherYard')
  if (yard) {
    const { radius } = def.templates[yard.template]
    burns.push({ ...yard.at, radius: radius + 4, inner: radius - 3 })
  }
  return { polygon, burns }
}

/** 숲의 자리는 돌을 깔지 않은 재 바닥이다. 길만 좁게 다져졌다 */
export function paveForest(
  def: WorldLayout,
  lines: readonly (PavedLine & { readonly id?: string })[],
): PavedLine[] {
  const polygon = forestOf(def)
  return lines.filter(
    ({ points, id }) =>
      !polygon || id === undefined || !isInside(polygon, points[0].x, points[0].z),
  )
}

/** 재 밖으로 나온 타다 남은 덤불: 격자의 간격(m), 무더기의 길이(m), 길과 자리에서 떨어지는 거리(m) */
const STUBS = { gap: 1.9, clump: 11, road: 2.6, place: 7 }

/** 걷는 땅의 가장자리와 빈터를 채우는 검은 덤불. 무릎보다 낮고 막지 않는다 */
export function charStubble(
  def: WorldLayout,
  blocked: Uint8Array,
  heightAt: (x: number, z: number) => number,
): PlacedStructure[] {
  const polygon = forestOf(def)
  if (!polygon) return []
  const { size, pois, roads } = def
  /** 길의 가장자리에서 `STUBS.road`보다 가까운가 */
  const nearRoad = (x: number, z: number) =>
    roads.some(({ points, width }) =>
      points.some(
        (to, i) => i > 0 && distanceToSegment(x, z, points[i - 1], to) < width / 2 + STUBS.road,
      ),
    )
  const places = pois.map(({ id, at, template }) => ({
    ...at,
    // 숯어미의 터는 통째로 비운다. 예고가 늘 깔리는 바닥이다
    radius: id === 'poi.charMotherYard' ? def.templates[template].radius + 4 : STUBS.place,
  }))
  const chance = (i: number, j: number, salt: number) => (hash('stubs', i, j, salt) % 4096) / 4096
  const smooth = (t: number) => t * t * (3 - 2 * t)
  /** 무더기의 굵기 0~1 */
  const clump = (x: number, z: number) => {
    const [u, v] = [x / STUBS.clump, z / STUBS.clump]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [a, b] = [smooth(u - i), smooth(v - j)]
    const top = chance(i, j, 9) * (1 - a) + chance(i + 1, j, 9) * a
    const low = chance(i, j + 1, 9) * (1 - a) + chance(i + 1, j + 1, 9) * a
    return top * (1 - b) + low * b
  }
  const found: PlacedStructure[] = []
  const cells = Math.floor(eastOf(def) / STUBS.gap)
  for (let j = 0; j < size / STUBS.gap; j++) {
    for (let i = 0; i < cells; i++) {
      const x = Math.round((i + 0.1 + 0.8 * chance(i, j, 1)) * STUBS.gap * 100) / 100
      const z = Math.round((j + 0.1 + 0.8 * chance(i, j, 2)) * STUBS.gap * 100) / 100
      if (chance(i, j, 3) > 1.9 * (clump(x, z) - 0.42)) continue
      if (z >= size || blocked[Math.floor(z) * size + Math.floor(x)] !== 0) continue
      if (!isInside(polygon, x, z) || nearRoad(x, z)) continue
      if (places.some((each) => Math.hypot(each.x - x, each.z - z) < each.radius)) continue
      const each = moduleAt('waterReed', { x, z }, chance(i, j, 4) * 2 * Math.PI)
      found.push({ ...each, state: 'char', y: heightAt(x, z) })
    }
  }
  return found
}

/** 길섶의 자국: 길을 따라 놓는 간격(m), 길의 가장자리에서 나온 거리(m), 몇 번째마다 재 무더기인가 */
const VERGE = { gap: 3.4, out: 0.5, heap: 5 }

/** 숲길의 양쪽에 타다 남은 밑동을 잇고 사이사이에 재를 쌓아, 재 바닥에서도 길이 보이게 한다. 막지 않는다 */
export function charVerge(
  def: WorldLayout,
  blocked: Uint8Array,
  heightAt: (x: number, z: number) => number,
): PlacedStructure[] {
  const polygon = forestOf(def)
  if (!polygon) return []
  const { size, roads, pois, templates } = def
  const found: PlacedStructure[] = []
  const inPlace = (x: number, z: number) =>
    pois.some(({ at, template }) => {
      return Math.hypot(at.x - x, at.z - z) < Math.min(templates[template].radius, 9)
    })
  roads.forEach(({ points, width }, road) => {
    points.slice(1).forEach((to, i) => {
      const from = points[i]
      const length = Math.hypot(to.x - from.x, to.z - from.z)
      const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length]
      for (let step = 0; (step + 0.5) * VERGE.gap < length; step++) {
        for (const side of [-1, 1]) {
          const chance = (salt: number) => (hash('verge', road, i, step, side, salt) % 4096) / 4096
          const along = (step + 0.25 + 0.5 * chance(1)) * VERGE.gap
          const out = side * (width / 2 + VERGE.out * (0.6 + chance(2)))
          const x = Math.round((from.x + ux * along - uz * out) * 100) / 100
          const z = Math.round((from.z + uz * along + ux * out) * 100) / 100
          if (x < 0 || z < 0 || x >= size || z >= size) continue
          if (blocked[Math.floor(z) * size + Math.floor(x)] !== 0) continue
          if (!isInside(polygon, x, z) || inPlace(x, z)) continue
          // 갈림길에서 다른 길의 위에 놓이지 않는다
          if (
            roads.some((other) =>
              other.points.some(
                (end, k) =>
                  k > 0 && distanceToSegment(x, z, other.points[k - 1], end) < other.width / 2,
              ),
            )
          )
            continue
          const facing = chance(3) * 2 * Math.PI
          const isHeap = (step + (side > 0 ? 2 : 0)) % VERGE.heap === 0
          const each = isHeap
            ? { ...ashAt({ x, z }, 0.8 + 0.5 * chance(4), facing), height: 0.4 }
            : { ...moduleAt('waterReed', { x, z }, facing), state: 'char' }
          found.push({ ...each, y: heightAt(x, z) })
        }
      }
    })
  })
  return found
}

/** 둔덕 너머에 세우는 줄기: 격자의 간격, 걷는 땅에서의 거리(m), 화면 아래쪽에 남기는 비율 */
const WOODS = { gap: 2.9, from: 2.5, to: 17, nearCamera: 0.12, reach: 9 }

/**
 * 걷는 땅 둘레의 둔덕을 고사목으로 빽빽이 채운다. 걷는 땅의 화면 아래쪽에 선 줄기는 싸움을 가리므로 성기게 둔다
 */
export function outerWoods(
  def: WorldLayout,
  blocked: Uint8Array,
  heightAt: (x: number, z: number) => number,
): PlacedStructure[] {
  const polygon = forestOf(def)
  if (!polygon) return []
  const { size } = def
  const isOpen = (x: number, z: number) =>
    x >= 0 &&
    z >= 0 &&
    x < size &&
    z < size &&
    (blocked[Math.floor(z) * size + Math.floor(x)] & ~BLOCK.solid) === 0
  const around = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI)
  const touches = (x: number, z: number, radius: number) =>
    around.some((angle) => isOpen(x + radius * Math.cos(angle), z + radius * Math.sin(angle)))
  const chance = (i: number, j: number, salt: number) => (hash('woods', i, j, salt) % 4096) / 4096

  const found: PlacedStructure[] = []
  const cells = Math.floor(size / WOODS.gap)
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const x = (i + 0.15 + 0.7 * chance(i, j, 1)) * WOODS.gap
      const z = (j + 0.15 + 0.7 * chance(i, j, 2)) * WOODS.gap
      if (!isInside(polygon, x, z) || isOpen(x, z)) continue
      if (touches(x, z, WOODS.from)) continue
      if (![5, 9, 13, WOODS.to].some((radius) => touches(x, z, radius))) continue
      // 화면에서 바로 위(북동쪽)에 걷는 땅이 있으면 줄기가 그 위에 겹친다
      const covers = [3, 6, WOODS.reach].some((away) => isOpen(x + away * 0.7, z - away * 0.7))
      if (covers && chance(i, j, 3) > WOODS.nearCamera) continue
      const at = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }
      const facing = chance(i, j, 4) * 2 * Math.PI
      found.push({ ...moduleAt('deadTree', at, facing), y: heightAt(at.x, at.z) })
    }
  }
  return found
}
