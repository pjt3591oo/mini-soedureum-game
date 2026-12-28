// `WorldLayout`에서 sim 월드를 만든다(06의 9.2절). 같은 배치와 시드는 언제나 같은 월드를 낸다.
import type { WorldLayout } from '../../data/world/worldDef.ts'
import { WORLD_SEED } from '../../shared/constants.ts'
import { hash } from '../../shared/hash.ts'
import type { BankId, DistrictId } from '../../shared/ids.ts'
import { depthIn } from './geometry.ts'
import { BLOCK, blockGround, buildHeights, paintRegions, type Terrains } from './ground.ts'
import { bankCoverOf, coverOf, type Land } from './land.ts'
import { createNoise } from './noise.ts'
import { chunkAt, inCourtyard, type PackSpawn, placePacks } from './packs.ts'
import {
  gateCollider,
  type PlacedStructure,
  placePoiStructures,
  scatterStructures,
  solidsOf,
} from './place.ts'
import { flood, UNREACHED } from './reach.ts'
import { buildShore } from './shore.ts'
import { buildColliderIndex } from './spatialHash.ts'
import { eachSolidCell, spread, walkGridOver } from './walkGrid.ts'
import type { SimWorld } from './world.ts'

export interface GeneratedWorld extends SimWorld {
  readonly def: WorldLayout
  readonly land: Land
  readonly seed: number
  /** 격자점 (size + 1)²개의 높이(m) */
  readonly heights: Float32Array
  /** 칸마다 막힌 까닭의 비트(`BLOCK`). 문과 둑은 모두 열린 것으로 본다 */
  readonly blocked: Uint8Array
  /** 칸마다 가장 가까운 막힘까지의 칸 수. `walk`가 이것을 읽는다 */
  readonly clearance: Uint8Array
  /** 칸마다 `def.regions`의 번호 */
  readonly region: Uint8Array
  /** render가 그릴 구조물. 문을 뺀 충돌체는 모두 여기서 나온다 */
  readonly structures: readonly PlacedStructure[]
  /** 문이 닫혔을 때 더 막히는 칸. 키는 문의 id */
  readonly gateCells: Readonly<Record<string, readonly number[]>>
  readonly spawns: readonly PackSpawn[]
  /** 청크마다 `spawns`의 번호 */
  readonly spawnsByChunk: readonly (readonly number[])[]
  heightAt(x: number, z: number): number
  /** 둑의 경계까지의 거리. 안쪽이 양수다 */
  bankDepth(id: BankId, x: number, z: number): number
  /** 안뜰이면 null */
  districtAt(x: number, z: number): DistrictId | null
}

export interface GenerateOptions {
  terrains: Terrains
  seed?: number
  /** 단계 하나를 마칠 때마다 부른다. 시간은 부르는 쪽이 잰다 */
  trace?: (stage: string) => void
}

export function generateWorld(
  layout: WorldLayout,
  { terrains, seed = WORLD_SEED, trace }: GenerateOptions,
): GeneratedWorld {
  const { size } = layout
  const noise = createNoise(hash(seed, 'terrain'))

  const region = paintRegions(layout)
  trace?.('지역')
  const heights = buildHeights(layout, region, terrains, noise)
  const heightAt = (x: number, z: number) => sampleHeight(heights, size, x, z)
  trace?.('높이와 길')
  const blocked = blockGround(layout, region, heights, terrains, noise)
  trace?.('땅의 막힘')

  const built = placePoiStructures(layout, heightAt)
  const structures = [
    ...built,
    ...scatterStructures(layout, region, blocked, heightAt, seed, built),
    ...(layout.trees ?? []).map((each) => ({ ...each, y: heightAt(each.x, each.z) })),
  ]
  const solids = structures.flatMap(solidsOf)
  trace?.('구조물')

  const area = { x: 0, z: 0, size }
  eachSolidCell(area, solids, (cell) => {
    blocked[cell] |= BLOCK.solid
  })
  // 닿지 않는 칸까지 막은 뒤에 여유 거리를 재야 외딴 자리의 여유가 남지 않는다
  const steps = flood(blocked, size, layout.start)
  for (let cell = 0; cell < blocked.length; cell++) {
    if (blocked[cell] === 0 && steps[cell] === UNREACHED) blocked[cell] = BLOCK.cutOff
  }
  trace?.('도달성')
  const clearance = blocked.map((each) => (each === 0 ? 255 : 0))
  spread(clearance, size)
  trace?.('여유 거리')
  const shore = buildShore(blocked, clearance, size)
  trace?.('땅의 경계')

  const gates = layout.gates.map((gate) => gateCollider(gate, heightAt(gate.at.x, gate.at.z)))
  const gateCells: Record<string, number[]> = {}
  layout.gates.forEach(({ id }, index) => {
    const cells = new Set<number>()
    eachSolidCell(area, [gates[index]], (cell) => {
      if (blocked[cell] === 0) cells.add(cell)
    })
    gateCells[id] = [...cells]
  })

  const spawns = placePacks({ layout, regions: region, clearance, steps, seed })
  trace?.('생성점')

  const colliders = [...solids, ...gates]
  const spawnsByChunk: number[][] = []
  const chunkDistricts: (DistrictId | null)[] = []
  for (let chunk = chunkAt(layout, { x: size - 1, z: size - 1 }); chunk >= 0; chunk--) {
    spawnsByChunk[chunk] = []
    chunkDistricts[chunk] = null
  }
  spawns.forEach((spawn, index) => {
    spawnsByChunk[spawn.chunk].push(index)
  })
  for (const { id, chunks } of layout.districts) {
    for (const chunk of chunks) chunkDistricts[chunk] = id
  }
  const queryColliders = buildColliderIndex(colliders)
  const districtAt = (x: number, z: number) =>
    inCourtyard(layout, { x, z }) ? null : (chunkDistricts[chunkAt(layout, { x, z })] ?? null)
  const land: Land = {
    ...{ layout, size, blocked, clearance, shore, spawns, spawnsByChunk, heightAt, districtAt },
    gates: layout.gates.map(({ id }) => ({ ...coverOf(gateCells[id], size), id })),
    banks: layout.banks.map((each) => bankCoverOf(each, size)),
    now: null,
  }
  trace?.('색인')

  return {
    ...{ def: layout, seed, heights, blocked, clearance, region },
    ...{ structures, colliders, queryColliders, gateCells, spawns, spawnsByChunk, heightAt },
    walk: walkGridOver(clearance, area),
    arena: null,
    land,
    bankDepth(id, x, z) {
      const bank = layout.banks.find((each) => each.id === id)
      return bank ? depthIn(x, z, bank.polygon) : Number.NEGATIVE_INFINITY
    },
    districtAt,
  }
}

/**
 * 지형 메시와 같은 삼각형 위의 높이(05의 12.1절). 칸마다 대각선을 (x, z)에서 (x+1, z+1)로 긋는다.
 * 월드 밖은 가장자리의 값이다
 */
function sampleHeight(heights: Float32Array, size: number, x: number, z: number): number {
  const i = Math.min(Math.max(Math.floor(x), 0), size - 1)
  const j = Math.min(Math.max(Math.floor(z), 0), size - 1)
  const u = Math.min(Math.max(x - i, 0), 1)
  const v = Math.min(Math.max(z - j, 0), 1)
  const at = j * (size + 1) + i
  const nw = heights[at]
  const se = heights[at + size + 2]
  if (u >= v) {
    const ne = heights[at + 1]
    return nw + (ne - nw) * u + (se - ne) * v
  }
  const sw = heights[at + size + 1]
  return nw + (sw - nw) * v + (se - sw) * u
}
