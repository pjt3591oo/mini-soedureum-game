// 들판의 풀과 나무(05의 12.6절). 8 m 칸마다 자리를 한 번 정해 두고, 플레이어 둘레의 것만 인스턴스로 담는다.
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import { stageHere } from '../../data/world/stages/index.ts'
import type { Structure } from '../../data/world/structures.ts'
import { regionAt } from '../actors/regionLooks.ts'
import { chunkAt } from '../build/chunkBuilder.ts'
import { buildFloraMesh, FLORA_KINDS, type FloraKind, TALL_FLORA } from '../build/floraMesh.ts'
import { LIQUID, pavedDistance, type TerrainMap } from '../build/terrainMap.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createFloraMaterial } from '../materials/flora.ts'
import type { Quality } from '../types.ts'
import { FLORA_TILE, type FloraLand, type FloraSpot, floraSpots } from './floraSpots.ts'
import type { Ground } from './ground.ts'
import type { StreamedGround } from './streamedGround.ts'

/** 품질마다 남기는 낮은 풀의 몫 [가설] */
export const FLORA_DENSITY: Readonly<Record<Quality, number>> = { low: 0.4, medium: 0.8, high: 1 }
/** 종류마다의 벌 수. 적지 않으면 하나다 */
const VARIANTS: Partial<Record<FloraKind, number>> = {
  ...{ tuft: 3, tallTuft: 2, wisp: 2, fern: 2, shroom: 2, bush: 2, leafTree: 3, bareTree: 3 },
}
/** 층 하나가 담는 수. 넘치면 먼 칸부터 빠진다 */
const ROOM = { low: 1100, tall: 160 }
/** 화면의 먼 모서리는 카메라 거리의 0.82배다. 거기에 남기는 폭(m)과, 아래에서 솟는 나무의 몫(m) */
const REACH = { share: 0.82, margin: 5, tall: 6 }
/** 다시 담기까지 움직이는 거리(m) */
const REFILL_AFTER = 3
/** 한 프레임에 새로 정하는 칸의 수와, 미리 정해 두는 폭(m) */
const TILES_PER_FRAME = 2
const AHEAD = 6
/** 이만큼을 한 번에 건너뛰면 새 자리로 옮긴 것이라 기다리지 않고 다 정한다(m) */
const JUMP = 16
/** 이보다 많은 칸을 들고 있으면 먼 것을 버린다 */
const KEEP = 400

/** 지금 선 땅. `id`가 바뀌면 자리를 새로 정한다 */
export interface FloraStage {
  readonly id: string
  readonly land: (tx: number, tz: number) => FloraLand
  /** 그 자리의 구운 빛이 준비되었는가 */
  isReady(x: number, z: number): boolean
  /** 준비된 곳이 늘 때마다 커진다 */
  readonly revision: number
  sample: Ground['sample']
}

export interface Flora {
  follow(stage: FloraStage, x: number, z: number, cameraDistance: number): void
  setQuality(quality: Quality): void
  dispose(): void
}

interface Layer {
  readonly mesh: Mesh<InstancedBufferGeometry>
  readonly place: InstancedBufferAttribute
  readonly tint: InstancedBufferAttribute
  readonly baked: InstancedBufferAttribute
  readonly room: number
}
interface Planted extends FloraSpot {
  layer: Layer
  isTall: boolean
  light: readonly [moon: number, lamp: number, fire: number]
}

export function createFlora(scene: Scene, shared: SharedUniforms, first: Quality): Flora {
  const materials = [createFloraMaterial(shared, false), createFloraMaterial(shared, true)]
  const makeLayer = (kind: FloraKind, variant: number): Layer => {
    const isTall = TALL_FLORA.has(kind)
    const room = isTall ? ROOM.tall : ROOM.low
    const { position, normal, color } = buildFloraMesh(kind, variant)
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('aNormal', new BufferAttribute(normal, 4, true))
    geometry.setAttribute('aColor', new BufferAttribute(color, 4, true))
    const add = (name: string) => {
      const attribute = new InstancedBufferAttribute(new Float32Array(room * 4), 4)
      attribute.setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, attribute)
      return attribute
    }
    const layer = { place: add('iPlace'), tint: add('iTint'), baked: add('iBaked'), room }
    geometry.instanceCount = 0
    const mesh = new Mesh(geometry, materials[isTall ? 1 : 0])
    mesh.frustumCulled = false
    // 표식(5)과 가려진 몸의 윤곽(6)보다 나중, 외곽선(7)과 몸(8)보다 먼저다
    mesh.renderOrder = isTall ? 2 : 6.5
    scene.add(mesh)
    return { mesh, ...layer }
  }
  const layers = Object.fromEntries(
    FLORA_KINDS.map((kind) => [
      kind,
      Array.from({ length: VARIANTS[kind] ?? 1 }, (_, variant) => makeLayer(kind, variant)),
    ]),
  ) as Record<FloraKind, Layer[]>
  const all = Object.values(layers).flat()

  const tiles = new Map<string, readonly Planted[]>()
  const light = new Float32Array(3)
  let density = FLORA_DENSITY[first]
  let stageId = ''
  let filled = { x: Number.NaN, z: Number.NaN, reach: 0, revision: -1 }
  let isStale = true

  const plant = (stage: FloraStage, tx: number, tz: number): Planted[] =>
    floraSpots(stage.land(tx, tz), tx, tz).map((spot) => {
      const kinds = layers[spot.kind]
      stage.sample(spot.x, spot.z, light)
      return {
        ...spot,
        layer: kinds[Math.min(Math.floor(spot.variant * kinds.length), kinds.length - 1)],
        isTall: TALL_FLORA.has(spot.kind),
        light: [light[0], light[1], light[2]],
      }
    })

  const push = ({ layer, x, y, z, turn, tint, high, wide, light: baked }: Planted) => {
    const { geometry } = layer.mesh
    const i = geometry.instanceCount
    if (i >= layer.room) return
    geometry.instanceCount = i + 1
    layer.place.setXYZW(i, x, y, z, turn)
    layer.tint.setXYZW(i, Math.sqrt(tint[0]), Math.sqrt(tint[1]), Math.sqrt(tint[2]), high)
    layer.baked.setXYZW(i, baked[0], baked[1], baked[2], wide)
  }

  /** 가까운 칸부터 */
  const tilesAround = (x: number, z: number, reach: number) => {
    const found: { tx: number; tz: number; away: number }[] = []
    const half = FLORA_TILE / 2
    for (let tz = Math.floor((z - reach) / FLORA_TILE); tz * FLORA_TILE < z + reach; tz++) {
      for (let tx = Math.floor((x - reach) / FLORA_TILE); tx * FLORA_TILE < x + reach; tx++) {
        const away = Math.hypot(tx * FLORA_TILE + half - x, tz * FLORA_TILE + half - z)
        if (away < reach + half * Math.SQRT2) found.push({ tx, tz, away })
      }
    }
    return found.sort((a, b) => a.away - b.away)
  }

  return {
    setQuality(quality) {
      density = FLORA_DENSITY[quality]
      isStale = true
    },
    follow(stage, x, z, cameraDistance) {
      const reach = REACH.share * cameraDistance + REACH.margin
      if (stage.id !== stageId) {
        stageId = stage.id
        tiles.clear()
        filled = { ...filled, x: Number.NaN }
      }
      const moved = Math.hypot(x - filled.x, z - filled.z)
      const around = tilesAround(x, z, reach + REACH.tall + AHEAD)
      // 처음에는 거리가 NaN이라 다 정한다
      let left = moved < JUMP ? TILES_PER_FRAME : Number.POSITIVE_INFINITY
      for (const { tx, tz, away } of around) {
        if (left <= 0) break
        const key = `${tx},${tz}`
        if (tiles.has(key)) continue
        const [cx, cz] = [(tx + 0.5) * FLORA_TILE, (tz + 0.5) * FLORA_TILE]
        if (!stage.isReady(cx, cz)) continue
        tiles.set(key, plant(stage, tx, tz))
        left -= 1
        if (away < reach + REACH.tall + FLORA_TILE) isStale = true
      }
      if (!isStale && moved < REFILL_AFTER && filled.reach === reach) return
      isStale = false
      filled = { x, z, reach, revision: stage.revision }
      for (const { mesh } of all) mesh.geometry.instanceCount = 0
      for (const { tx, tz } of around) {
        for (const spot of tiles.get(`${tx},${tz}`) ?? []) {
          if (spot.rank >= density) continue
          const most = reach + REFILL_AFTER + (spot.isTall ? REACH.tall : 0)
          if (Math.hypot(spot.x - x, spot.z - z) < most) push(spot)
        }
      }
      for (const { mesh, place, tint, baked } of all) {
        const { instanceCount } = mesh.geometry
        mesh.visible = instanceCount > 0
        for (const each of [place, tint, baked]) {
          each.clearUpdateRanges()
          each.addUpdateRange(0, instanceCount * 4)
          each.needsUpdate = instanceCount > 0
        }
      }
      if (tiles.size > KEEP) {
        const near = new Set(around.map(({ tx, tz }) => `${tx},${tz}`))
        for (const key of tiles.keys()) if (!near.has(key)) tiles.delete(key)
      }
    },
    dispose() {
      for (const { mesh } of all) {
        mesh.geometry.dispose()
        scene.remove(mesh)
      }
      for (const each of materials) each.dispose()
    },
  }
}

/** 시설과 터의 둘레에서 남기는 풀의 몫. 싸우고 쓰는 자리는 성기다 */
const KEPT = { poi: 0.32, yard: 0.2, village: 0.4, wall: 0.3 }
const YARD_RADIUS = 24
/** 마을의 빈터(`near`)보다 이만큼 더 성기다(m) */
const VILLAGE_OVER = 2
/** 소품의 발치에서 이만큼 안에는 놓지 않는다(m) */
const FOOT = 0.12

interface Disc {
  x: number
  z: number
  radius: number
  kept: number
}

function discsOfStage(): Disc[] {
  const { layout, village } = stageHere()
  const { pois, templates, deepYards = [] } = layout
  return [
    ...pois.map(({ at, kind, template }) => ({
      ...{ x: at.x, z: at.z },
      ...(kind === 'foremanYard'
        ? { radius: YARD_RADIUS, kept: KEPT.yard }
        : { radius: templates[template].radius, kept: KEPT.poi }),
    })),
    ...deepYards.map(({ at }) => ({ x: at.x, z: at.z, radius: YARD_RADIUS, kept: KEPT.yard })),
    { ...village.at, radius: village.near + VILLAGE_OVER, kept: KEPT.village },
  ]
}

const isUnder = ({ x, z, facing, width, depth }: Structure, px: number, pz: number) => {
  const [dx, dz] = [px - x, pz - z]
  const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
  return (
    Math.abs(dx * cos + dz * sin) < width / 2 + FOOT &&
    Math.abs(dz * cos - dx * sin) < depth / 2 + FOOT
  )
}

/** 골짜기의 땅 */
export function valleyFlora(
  terrain: TerrainMap,
  structures: readonly Structure[],
  ground: StreamedGround,
): FloraStage {
  const discs = discsOfStage()
  const byTile = new Map<string, Structure[]>()
  for (const each of structures) {
    const reach = Math.hypot(each.width, each.depth) / 2 + FOOT
    for (let j = Math.floor((each.z - reach) / FLORA_TILE); j * FLORA_TILE <= each.z + reach; j++) {
      for (
        let i = Math.floor((each.x - reach) / FLORA_TILE);
        i * FLORA_TILE <= each.x + reach;
        i++
      ) {
        const key = `${i},${j}`
        const list = byTile.get(key)
        if (list) list.push(each)
        else byTile.set(key, [each])
      }
    }
  }
  const { size, open, liquid } = terrain
  return {
    id: 'valley',
    get revision() {
      return ground.revision
    },
    isReady: (x, z) =>
      x < 0 || z < 0 || x >= size || z >= size || ground.dataOf(chunkAt(x, z)) !== undefined,
    sample: ground.sample,
    land(tx, tz) {
      const near = byTile.get(`${tx},${tz}`) ?? []
      const own = near.filter(
        ({ x, z }) => Math.floor(x / FLORA_TILE) === tx && Math.floor(z / FLORA_TILE) === tz,
      )
      const center = { x: (tx + 0.5) * FLORA_TILE, z: (tz + 0.5) * FLORA_TILE }
      const around = discs.filter(
        ({ x, z, radius }) => Math.hypot(x - center.x, z - center.z) < radius + FLORA_TILE,
      )
      return {
        stateAt(x, z) {
          if (x < 0 || z < 0 || x >= size || z >= size) return 'solid'
          const cell = Math.floor(z) * size + Math.floor(x)
          if (liquid[cell] !== LIQUID.none) return 'wet'
          return open[cell] !== 0 ? 'open' : 'solid'
        },
        regionAt: (x, z) => (x < 0 || z < 0 || x >= size || z >= size ? null : regionAt(x, z)),
        pavedAt: pavedDistance(terrain.paved, center, FLORA_TILE, 3),
        keptAt(x, z) {
          if (near.some((each) => isUnder(each, x, z))) return 0
          return around.reduce((least, disc) => {
            const inside = (disc.radius - Math.hypot(x - disc.x, z - disc.z)) / 3
            return Math.min(least, 1 - (1 - disc.kept) * Math.min(Math.max(inside, 0), 1))
          }, 1)
        },
        heightAt: ground.heightAt,
        rubble: own.filter(({ kind }) => kind === 'filler'),
        trunks: own
          .filter(({ kind }) => kind === 'wayTree')
          .map(({ x, z, state }) => ({ x, z, isBare: state === 'bare' })),
      }
    },
  }
}

/** 거리와 굴의 바닥. 벽 밑에만 조금 자란다 */
export function underFlora(id: string, ground: Ground): FloraStage {
  const isOpen = (x: number, z: number) => ground.isWalkable(x, z)
  return {
    ...{ id, revision: 0, isReady: () => true, sample: ground.sample },
    land: () => ({
      stateAt: (x, z) => (isOpen(x, z) ? 'open' : 'solid'),
      regionAt: () => 'under',
      pavedAt: () => 3,
      keptAt(x, z) {
        if (!isOpen(x, z)) return 0
        const isEdge = [1.2, -1.2].some((away) => !isOpen(x + away, z) || !isOpen(x, z + away))
        return isEdge ? 1 : KEPT.wall
      },
      heightAt: ground.heightAt,
      rubble: [],
      trunks: [],
    }),
  }
}
