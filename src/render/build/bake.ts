// 청크 라이트맵 굽기(05의 8절). 엔진을 쓰지 않는 순수 함수라 Worker와 메인 스레드가 함께 쓴다.
import { CHUNK_SIZE } from '../../shared/constants.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import { boundingRadius, crossCollider, distanceTo, type Span } from './colliders.ts'

export const LIGHTMAP_SIZE = 512
/** G와 B 채널이 담는 가장 큰 값(E0의 배수). 등이 겹치면 여기서 자른다 */
export const MAX_FIXED_LIGHT = 1.6

/** 바깥 텍셀의 중심이 청크의 경계에 놓인다. 이웃한 청크가 경계를 똑같이 계산한다 */
export const texelToLocal = (texel: number) => (texel * CHUNK_SIZE) / (LIGHTMAP_SIZE - 1)

/** 달은 북서쪽(−x, −z), 고도 45°. 가장자리를 풀려고 광선 넷을 ±1.5°로 벌린다 */
const MOON_AZIMUTH = Math.atan2(-1, -1)
const SPREAD = (1.5 * Math.PI) / 180
const MOON_RAYS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
].map(([turn, tilt]) => ({
  dx: Math.cos(MOON_AZIMUTH + turn * SPREAD),
  dz: Math.sin(MOON_AZIMUTH + turn * SPREAD),
  /** 1 m 나아갈 때 오르는 높이 */
  rise: Math.tan(Math.PI / 4 + tilt * SPREAD),
}))
/** 가장 낮은 광선이 물체 높이 1 m마다 나아가는 거리 */
const MOON_REACH = 1 / Math.min(...MOON_RAYS.map((ray) => ray.rise))

const AO_RADIUS = 1.5
const AO_DIRECTIONS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * 2 * Math.PI
  return { dx: Math.cos(angle), dz: Math.sin(angle) }
})
export const AO_FLOOR = { walkable: 0.92, blocked: 0.6 }

/** 지면을 비추는 고정 불빛 */
export interface FixedLight {
  x: number
  y: number
  z: number
  radius: number
}

export interface BakeInput {
  /** 청크의 서북 모서리(m) */
  originX: number
  originZ: number
  heightAt(x: number, z: number): number
  /** 땅의 높이가 어디서나 같으면 지형의 그림자를 찾지 않는다 */
  flat: boolean
  isWalkable(x: number, z: number): boolean
  /** 월드 전체의 충돌체. 이웃 청크의 것도 그림자를 드리운다 */
  colliders: readonly ColliderView[]
  lamps: readonly FixedLight[]
  fires: readonly FixedLight[]
}

const span: Span = { near: 0, far: 0 }
/** 지형의 그림자를 찾는 거리와 한 걸음(m) */
const TERRAIN_REACH = 32
const TERRAIN_STEP = 0.5

/** 달빛 가시도 0~1. `skip`은 그림자에서 뺄 자기 자신이다 */
export function moonVisibility(
  input: Pick<BakeInput, 'heightAt' | 'flat'>,
  colliders: readonly ColliderView[],
  x: number,
  y: number,
  z: number,
  skip?: ColliderView,
): number {
  let open = 0
  for (const ray of MOON_RAYS) {
    if (hitsCollider(ray, colliders, x, y, z, skip)) continue
    if (!input.flat && hitsTerrain(ray, input.heightAt, x, y, z, Number.POSITIVE_INFINITY)) continue
    open += 1
  }
  return open / MOON_RAYS.length
}

type MoonRay = (typeof MOON_RAYS)[number]

function hitsCollider(
  { dx, dz, rise }: MoonRay,
  colliders: readonly ColliderView[],
  x: number,
  y: number,
  z: number,
  skip?: ColliderView,
): boolean {
  for (const each of colliders) {
    if (each === skip || !crossCollider(each, x, z, dx, dz, span) || span.far <= 0) continue
    // 광선은 나아갈수록 오른다. 윤곽에 들어설 때가 가장 낮고 나갈 때가 가장 높다
    const enter = y + Math.max(span.near, 0) * rise
    const leave = y + span.far * rise
    if (enter < each.top && leave > each.bottom) return true
  }
  return false
}

/** `highest`는 광선이 지나는 땅의 가장 높은 곳. 광선이 그보다 오르면 더 볼 것이 없다 */
function hitsTerrain(
  { dx, dz, rise }: MoonRay,
  heightAt: BakeInput['heightAt'],
  x: number,
  y: number,
  z: number,
  highest: number,
): boolean {
  const reach = Math.min(TERRAIN_REACH, (highest - y) / rise)
  for (let t = TERRAIN_STEP; t <= reach; t += TERRAIN_STEP) {
    if (heightAt(x + dx * t, z + dz * t) > y + t * rise) return true
  }
  return false
}

/** 지형이 드리우는 그림자를 재는 격자의 간격(m). 텍셀마다 재면 청크 하나에 몇 초가 든다 */
const SHADE_CELL = 0.5
const SHADE_ROW = CHUNK_SIZE / SHADE_CELL + 1

/**
 * 격자점과 광선마다 지형에 막히지 않았으면 1. 격자가 월드 좌표에 놓여 이웃한 청크의 경계 값이 같다.
 * 텍셀은 사이를 이어 읽는다
 */
function terrainOpenness({ originX, originZ, heightAt }: BakeInput): Float32Array {
  const rays = MOON_RAYS.length
  const open = new Float32Array(SHADE_ROW * SHADE_ROW * rays)
  let highest = Number.NEGATIVE_INFINITY
  // 달은 서북쪽에 있다
  for (let z = originZ - TERRAIN_REACH; z <= originZ + CHUNK_SIZE; z++) {
    for (let x = originX - TERRAIN_REACH; x <= originX + CHUNK_SIZE; x++) {
      highest = Math.max(highest, heightAt(x, z))
    }
  }
  for (let j = 0; j < SHADE_ROW; j++) {
    for (let i = 0; i < SHADE_ROW; i++) {
      const x = originX + i * SHADE_CELL
      const z = originZ + j * SHADE_CELL
      const y = heightAt(x, z)
      for (let ray = 0; ray < rays; ray++) {
        const hit = hitsTerrain(MOON_RAYS[ray], heightAt, x, y, z, highest)
        open[(j * SHADE_ROW + i) * rays + ray] = hit ? 0 : 1
      }
    }
  }
  return open
}

/** 지형과 충돌체를 함께 본 달빛. `localX`와 `localZ`는 청크의 모서리에서 잰다 */
function moonOver(
  terrain: Float32Array,
  colliders: readonly ColliderView[],
  localX: number,
  localZ: number,
  x: number,
  y: number,
  z: number,
): number {
  const rays = MOON_RAYS.length
  const i = Math.min(Math.floor(localX / SHADE_CELL), SHADE_ROW - 2)
  const j = Math.min(Math.floor(localZ / SHADE_CELL), SHADE_ROW - 2)
  const u = localX / SHADE_CELL - i
  const v = localZ / SHADE_CELL - j
  const at = (j * SHADE_ROW + i) * rays
  const below = at + SHADE_ROW * rays
  let sum = 0
  for (let ray = 0; ray < rays; ray++) {
    const north = terrain[at + ray] * (1 - u) + terrain[at + rays + ray] * u
    const south = terrain[below + ray] * (1 - u) + terrain[below + rays + ray] * u
    const open = north * (1 - v) + south * v
    if (open > 0 && !hitsCollider(MOON_RAYS[ray], colliders, x, y, z)) sum += open
  }
  return sum / rays
}

/** 여덟 방향 1.5 m 안이 막힌 비율. 벽에 붙은 자리는 절반이 막히므로 두 배로 센다 */
function occlusion(colliders: readonly ColliderView[], x: number, y: number, z: number): number {
  let sum = 0
  for (const { dx, dz } of AO_DIRECTIONS) {
    let worst = 0
    for (const each of colliders) {
      if (!crossCollider(each, x, z, dx, dz, span)) continue
      const at = Math.max(span.near, 0)
      if (span.far <= 0 || at >= AO_RADIUS) continue
      const tall = Math.min(Math.max((each.top - y) / AO_RADIUS, 0), 1)
      worst = Math.max(worst, (1 - at / AO_RADIUS) * tall)
    }
    sum += worst
  }
  return Math.min((2 * sum) / AO_DIRECTIONS.length, 1)
}

/** 불빛의 합(E0의 배수). 불에서 텍셀까지 막히면 그 불은 0이다 */
export function fixedLight(
  lights: readonly FixedLight[],
  colliders: readonly ColliderView[],
  x: number,
  y: number,
  z: number,
): number {
  let sum = 0
  for (const light of lights) {
    const distance = Math.hypot(light.x - x, light.z - z)
    if (distance >= light.radius) continue
    const t = distance / light.radius
    const seen =
      distance < 1e-6 ||
      !colliders.some((each) => {
        const dx = (light.x - x) / distance
        const dz = (light.z - z) / distance
        if (!crossCollider(each, x, z, dx, dz, span)) return false
        const near = Math.max(span.near, 0)
        // 등의 기둥은 자기 불을 가리지 않는다
        if (span.far <= 0 || near >= distance - 0.4) return false
        return y + ((light.y - y) * near) / distance < each.top
      })
    if (seen) sum += MAX_FIXED_LIGHT * (1 - t * t * (3 - 2 * t))
  }
  return Math.min(sum, MAX_FIXED_LIGHT)
}

const toByte = (value: number) => Math.round(255 * Math.min(Math.max(value, 0), 1))
export const encodeFixedLight = (value: number) => toByte(Math.sqrt(value / MAX_FIXED_LIGHT))
/** 셰이더(terrain.frag)가 푸는 식의 짝. 단위 테스트만 쓴다 */
export const decodeFixedLight = (byte: number) => MAX_FIXED_LIGHT * (byte / 255) ** 2

/** 텍셀마다 모든 충돌체를 보지 않도록 청크를 이만큼으로 나눠 후보를 추린다 */
const TILE_TEXELS = 32

/** R 달빛 가시도, G 가로등, B 고정 불, A AO */
export function bakeChunk(input: BakeInput): Uint8Array {
  const out = new Uint8Array(LIGHTMAP_SIZE * LIGHTMAP_SIZE * 4)
  for (const _ of bakeRows(input, out)) {
    // 끝까지 돌린다
  }
  return out
}

/** `bakeChunk`를 타일 한 줄씩 나눠 한다. Worker가 줄 사이에서 취소를 듣는다 */
export function* bakeRows(input: BakeInput, out: Uint8Array): Generator<void> {
  const { originX, originZ, flat, heightAt } = input
  const tileHalf = (texelToLocal(TILE_TEXELS) / 2) * Math.SQRT2
  const terrain = flat ? null : terrainOpenness(input)
  const lights = [...input.lamps, ...input.fires]
  if (terrain) yield

  for (let tileZ = 0; tileZ < LIGHTMAP_SIZE; tileZ += TILE_TEXELS) {
    for (let tileX = 0; tileX < LIGHTMAP_SIZE; tileX += TILE_TEXELS) {
      const centerX = originX + texelToLocal(tileX + TILE_TEXELS / 2)
      const centerZ = originZ + texelToLocal(tileZ + TILE_TEXELS / 2)
      const ground = flat
        ? heightAt(centerX, centerZ)
        : lowestIn(heightAt, originX + texelToLocal(tileX), originZ + texelToLocal(tileZ))
      const near = input.colliders.filter((each) => {
        const tall = Math.max(each.top - ground, 0)
        const reach = tileHalf + boundingRadius(each) + Math.max(tall * MOON_REACH, AO_RADIUS)
        return Math.hypot(each.x - centerX, each.z - centerZ) <= reach
      })
      const lit = lights.filter(
        (light) => Math.hypot(light.x - centerX, light.z - centerZ) < light.radius + tileHalf,
      )
      const isLit = lit.length > 0
      // 불빛의 길을 막을 수 있는 것은 불의 반경 안에 있다
      const between = isLit
        ? input.colliders.filter((each) =>
            lit.some(
              ({ x, z, radius }) =>
                Math.hypot(each.x - x, each.z - z) < radius + boundingRadius(each),
            ),
          )
        : near

      for (let j = tileZ; j < tileZ + TILE_TEXELS; j++) {
        const z = originZ + texelToLocal(j)
        for (let i = tileX; i < tileX + TILE_TEXELS; i++) {
          const x = originX + texelToLocal(i)
          const y = heightAt(x, z)
          const open = input.isWalkable(x, z) && near.every((each) => distanceTo(each, x, z) > 0)
          const floor = open ? AO_FLOOR.walkable : AO_FLOOR.blocked
          const at = (j * LIGHTMAP_SIZE + i) * 4
          out[at] = toByte(
            terrain
              ? moonOver(terrain, near, texelToLocal(i), texelToLocal(j), x, y, z)
              : moonVisibility(input, near, x, y, z),
          )
          out[at + 1] = isLit ? encodeFixedLight(fixedLight(input.lamps, between, x, y, z)) : 0
          out[at + 2] = isLit ? encodeFixedLight(fixedLight(input.fires, between, x, y, z)) : 0
          out[at + 3] = toByte(1 - (1 - floor) * occlusion(near, x, y, z))
        }
      }
    }
    yield
  }
}

/** 타일이 걸친 1 m 격자점의 가장 낮은 땅. 물체의 그림자는 낮은 땅에서 가장 길다 */
function lowestIn(heightAt: BakeInput['heightAt'], fromX: number, fromZ: number): number {
  const side = texelToLocal(TILE_TEXELS)
  let lowest = Number.POSITIVE_INFINITY
  for (let z = Math.floor(fromZ); z <= Math.ceil(fromZ + side); z++) {
    for (let x = Math.floor(fromX); x <= Math.ceil(fromX + side); x++) {
      lowest = Math.min(lowest, heightAt(x, z))
    }
  }
  return lowest
}
