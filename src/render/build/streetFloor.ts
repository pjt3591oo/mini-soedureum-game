// 가라앉은 거리의 바닥(04의 9.6절). 손으로 정한 지도(data의 StreetMap)에서 보행 경계, 길마다의 바닥, 고정 불,
// 천장의 틈과 빛줄기를 낸다. 엔진을 쓰지 않는 순수 함수다. 셰이더의 짝은 shaders/streetGround.glsl이다.
import type {
  StreetFloor,
  StreetLook,
  StreetMap,
  StreetQuarter,
} from '../../data/world/streetTypes.ts'
import type { Structure } from '../../data/world/structures.ts'
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import type { FixedLight } from './bake.ts'
import { type DelveFloorMesh, finish } from './delveFloor.ts'
import { statesOf } from './structureMesh.ts'

/** 셰이더가 읽는 번호. streetGround.glsl의 kind, quarter와 차례가 같다 */
export const LOOKS: readonly StreetLook[] = ['road', 'lane', 'plaza', 'canal', 'court', 'belfry']
export const QUARTERS: readonly StreetQuarter[] = ['gate', 'smith', 'market', 'canal', 'belfry']

interface Box {
  readonly x: number
  readonly z: number
  readonly halfX: number
  readonly halfZ: number
}
/** 네모까지의 거리(m). 안쪽이 음수다 */
export function boxEdge({ x, z, halfX, halfZ }: Box, px: number, pz: number): number {
  const [dx, dz] = [Math.abs(px - x) - halfX, Math.abs(pz - z) - halfZ]
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz)
}

/**
 * 걸을 수 있는 바닥의 끝까지의 거리(m). 안쪽이 음수다. 겹친 네모의 이음매가 끝으로 세어지지 않게
 * 안쪽에서는 막힌 덩이와 지도의 가까지의 거리를 잰다
 */
export function streetEdge({ floors, solids, area }: StreetMap, x: number, z: number): number {
  let out = Number.POSITIVE_INFINITY
  for (const floor of floors) out = Math.min(out, boxEdge(floor, x, z))
  if (out > 0) return out
  let away = -boxEdge(area, x, z)
  for (const solid of solids) away = Math.min(away, boxEdge(solid, x, z))
  return Math.min(-Math.max(away, 0), 0)
}

/** 걸을 수 있는가. 규칙과 같이 네모의 합이다 */
export const isStreet = ({ floors }: StreetMap, x: number, z: number): boolean =>
  floors.some((floor) => boxEdge(floor, x, z) <= 0)

/** 그 자리의 바닥. 겹친 데서는 나중에 적힌 것이 위에 깔린다. 밖에서는 가장 가까운 것이다 */
export function floorAt({ floors }: StreetMap, x: number, z: number): StreetFloor {
  let best = floors[0]
  let least = Number.POSITIVE_INFINITY
  for (const floor of floors) {
    const away = Math.max(boxEdge(floor, x, z), 0)
    if (away > least) continue
    least = away
    best = floor
  }
  return best
}

// ── 바닥의 메시 ──

/** 바닥 밖으로 그리는 폭(m). 거리를 삼킨 쇳물이 여기까지 보인다 */
const APRON = 7
/** 밖의 쇳물이 솟는 높이(m) */
const SWELL = 0.55

/**
 * 1 m 칸마다 하나의 바닥에 든다. `land`는 [길의 종류, 구역, 뻗은 축이 z면 1, 0]이고 `spot`은 바닥의 가운데에서 잰
 * [따라간 거리, 가로지른 거리]다. 칸 안에서 섞이지 않게 정점을 바닥마다 따로 둔다
 */
export const buildStreetFloor = (map: StreetMap): DelveFloorMesh => finish(floorSlices(map))

/** 같은 일을 세 줄씩 나눠 한다 */
export function* floorSlices(map: StreetMap): Generator<undefined, DelveFloorMesh> {
  const { area } = map
  const fromX = Math.floor(area.x - area.halfX - APRON)
  const fromZ = Math.floor(area.z - area.halfZ - APRON)
  const wide = Math.ceil(area.x + area.halfX + APRON) - fromX
  const deep = Math.ceil(area.z + area.halfZ + APRON) - fromZ
  const ids = new Map<number, number>()
  const edges = new Map<number, number>()
  const row = wide + 1
  const position: number[] = []
  const normal: number[] = []
  const land: number[] = []
  const spot: number[] = []
  const index: number[] = []
  const vertex = (i: number, j: number, floor: StreetFloor, turn: number): number => {
    const at = j * row + i
    const key = at * map.floors.length + turn
    const found = ids.get(key)
    if (found !== undefined) return found
    const [x, z] = [fromX + i, fromZ + j]
    const edge = edges.get(at) ?? streetEdge(map, x, z)
    edges.set(at, edge)
    const t = Math.min(Math.max((edge - 0.6) / 2.6, 0), 1)
    position.push(x, SWELL * t * t * (3 - 2 * t), z)
    normal.push(0, 127, 0, Math.round(127 * (0.5 + Math.min(Math.max(edge, -4), 4) / 8) - 0.5))
    const isLong = floor.halfZ > floor.halfX
    land.push(LOOKS.indexOf(floor.look), QUARTERS.indexOf(floor.quarter), isLong ? 255 : 0, 0)
    spot.push(...(isLong ? [z - floor.z, x - floor.x] : [x - floor.x, z - floor.z]))
    const id = position.length / 3 - 1
    ids.set(key, id)
    return id
  }
  for (let j = 0; j < deep; j++) {
    if (j % 3 === 2) yield
    for (let i = 0; i < wide; i++) {
      const [x, z] = [fromX + i + 0.5, fromZ + j + 0.5]
      const floor = floorAt(map, x, z)
      if (boxEdge(floor, x, z) > APRON) continue
      const turn = map.floors.indexOf(floor)
      const [a, b] = [vertex(i, j, floor, turn), vertex(i + 1, j, floor, turn)]
      const [c, d] = [vertex(i, j + 1, floor, turn), vertex(i + 1, j + 1, floor, turn)]
      index.push(a, c, d, a, d, b)
    }
  }
  return {
    position: Float32Array.from(position),
    normal: Int8Array.from(normal),
    land: Uint8Array.from(land),
    spot: Float32Array.from(spot),
    index: Uint32Array.from(index),
  }
}

// ── 고정 불 ──

/** 구조물이 내는 빛. 높이, 반경, 앞면 쪽으로 내놓은 거리(m) */
const GLOWS: Readonly<Record<string, readonly [y: number, radius: number, front: number]>> = {
  'streetLamp:lit': [3.1, 9, 0],
  'houseFront:lit': [1.9, 5.5, 1.3],
  'shopFront:smith': [2.2, 7, 1.7],
  'shopFront:cooper': [2.2, 6, 1.7],
  'shopFront:baker': [2.2, 7, 1.7],
  'shopFront:founder': [2.2, 7, 1.7],
  'coldFlow:warm': [1.6, 4.5, 0.6],
  'flowPillar:warm': [1.6, 4.5, 0],
  'streetStair:still': [2.4, 6.5, 1.8],
  'belfry:still': [2.6, 7, 2.2],
}
export function streetFires(structures: readonly Structure[]): FixedLight[] {
  return structures.flatMap((each) => {
    const glow = GLOWS[`${each.kind}:${each.state ?? statesOf(each)[0]}`]
    if (!glow) return []
    const [y, radius, front] = glow
    const { x, z, facing } = each
    return [{ x: x - front * Math.sin(facing), z: z + front * Math.cos(facing), y, radius }]
  })
}

/**
 * 그림자를 드리우는 덩이. 막힌 네모의 변을 따라 집의 앞면이 안쪽에 서므로 그만큼 물려야
 * 앞면이 제 덩이의 그림자에 들지 않는다
 */
const INSET = 1.7
export const streetShades = ({ solids }: StreetMap): ColliderView[] =>
  solids.flatMap(({ x, z, halfX, halfZ }) =>
    Math.min(halfX, halfZ) <= INSET + 0.2
      ? []
      : [
          {
            ...{
              kind: 'box' as const,
              x,
              z,
              facing: 0,
              halfX: halfX - INSET,
              halfZ: halfZ - INSET,
            },
            ...{ bottom: 0, top: 5, gate: null },
          },
        ],
  )

// ── 천장의 틈 ──

/** 굳은 쇳물이 갈라진 자리. 빛이 땅에 닿은 데를 가운데로 적는다 */
export interface Crack {
  x: number
  z: number
  /** 틈이 뻗는 방향(라디안) */
  angle: number
  half: number
  wide: number
}
/** 틈 사이의 거리(m)와, 틈이 없는 데도 갈라진 결로 새는 어스름 */
const CRACK_STEP = 21
const LEAK = 0.1

export function streetCracks({ floors, yard }: StreetMap): Crack[] {
  const cracks: Crack[] = []
  floors.forEach((floor, turn) => {
    const { x, z, halfX, halfZ, look } = floor
    // 골목은 처마가 가려 어둡다
    if (look === 'lane') return
    const rng = createRng(hash(turn, 0x57e3))
    const roll = (low: number, high: number) => low + (high - low) * nextFloat(rng)
    const isWide = halfX > halfZ
    const long = 2 * Math.max(halfX, halfZ)
    const across = Math.min(halfX, halfZ)
    const count = Math.max(Math.round(long / CRACK_STEP), 1)
    for (let i = 0; i < count; i++) {
      const along = ((i + 0.5) / count - 0.5) * long + roll(-3, 3)
      const off = roll(-0.45, 0.45) * across
      const at = isWide ? { x: x + along, z: z + off } : { x: x + off, z: z + along }
      const near = cracks.some((each) => Math.hypot(each.x - at.x, each.z - at.z) < 13)
      if (near) continue
      cracks.push({
        ...{ ...at, angle: roll(0, Math.PI), half: roll(2.6, 5) },
        wide: roll(0.7, 1.3),
      })
    }
  })
  // 종루 마당은 위가 크게 갈라져 가운데가 밝다
  const kept = cracks.filter(({ x, z }) => Math.hypot(x - yard.x, z - yard.z) > yard.radius)
  for (const [dx, dz, angle, half] of [
    [0, 0, 0.7, 6.5],
    [-8, 5, 1.3, 3.5],
    [7, -7, 0.4, 4],
  ]) {
    kept.push({ x: yard.x + dx, z: yard.z + dz, angle, half, wide: 1.5 })
  }
  return kept
}

/** 위에서 드는 빛 0~1 */
export function streetSky(cracks: readonly Crack[]): (x: number, z: number) => number {
  return (x, z) => {
    let light = 0
    for (const { x: cx, z: cz, angle, half, wide } of cracks) {
      const [dx, dz] = [x - cx, z - cz]
      if (Math.abs(dx) > half + 3 || Math.abs(dz) > half + 3) continue
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const along = (dx * c + dz * s) / half
      if (Math.abs(along) >= 1) continue
      // 가운데가 넓고 양 끝이 뾰족하며 옆이 조금 굽었다
      const across = Math.abs(dz * c - dx * s + 0.5 * Math.sin(3 * along + cx)) / wide
      const room = Math.sqrt(1 - along * along)
      const t = Math.min(Math.max((room + 0.45 - across) / 0.9, 0), 1)
      light = Math.max(light, t * t * (3 - 2 * t))
    }
    return LEAK + (1 - LEAK) * light
  }
}

export interface StreetShaftMesh {
  position: Float32Array
  /** 틈의 길이 방향 0~1, 땅에서 천장 쪽으로 0~1, 틈마다의 씨앗 */
  beam: Float32Array
  index: Uint16Array
}
/** 빛은 북서쪽 45°에서 든다(shaders/lighting.glsl의 MOON_DIR). 카메라보다 낮은 데까지만 그린다 */
const SHAFT_HIGH = 8.5
const SHEETS = 4

export function buildStreetShafts(cracks: readonly Crack[]): StreetShaftMesh {
  const position: number[] = []
  const beam: number[] = []
  const index: number[] = []
  const lean = SHAFT_HIGH * Math.SQRT1_2
  cracks.forEach(({ x, z, angle, half, wide }, i) => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    for (let sheet = 0; sheet < SHEETS; sheet++) {
      const off = ((sheet + 0.5) / SHEETS - 0.5) * 2 * wide
      const first = position.length / 3
      for (const [along, high] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const reach = (2 * along - 1) * half
        position.push(
          x + reach * c - off * s - lean * high,
          0.02 + SHAFT_HIGH * high,
          z + reach * s + off * c - lean * high,
        )
        beam.push(along, high, i + sheet * 0.37)
      }
      index.push(first, first + 1, first + 3, first, first + 3, first + 2)
    }
  })
  return {
    position: Float32Array.from(position),
    beam: Float32Array.from(beam),
    index: Uint16Array.from(index),
  }
}
