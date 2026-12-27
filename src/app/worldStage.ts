// 시험용 월드를 걸어 다니는 장면(scenario=world). 생성기의 결과를 render가 받는 모양으로 옮긴다.
// 점등은 아직 sim에 없어 가로등과 함께 여기서 만든 시험 입력이다. 그릴 문짝이 없으므로 문은 모두 열어 둔다.
import type { Structure } from '../data/world/structures.ts'
import type { WorldLayout } from '../data/world/worldDef.ts'
import type { DistrictArea, RenderView, RenderWorld } from '../render/types.ts'
import { CHUNK_SIZE, TICKS_PER_SEC } from '../shared/constants.ts'
import type { DistrictId } from '../shared/ids.ts'
import type { Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { type GeneratedWorld, generateWorld } from '../sim/world/generate.ts'
import { BLOCK } from '../sim/world/ground.ts'
import { solidsOf } from '../sim/world/place.ts'
import { buildColliderIndex } from '../sim/world/spatialHash.ts'
import { createPlayStage, type Stage } from './session.ts'
import { createTestLayout, createWideLayout, TEST_TERRAINS } from './testWorld.ts'
import type { WorldParams } from './urlParams.ts'

/** 점등 텍스처의 한 줄. render의 청크 번호는 월드 크기와 무관하게 `행 × 16 + 열`이다 */
const CHUNK_ROW = 16
/** 가로등의 간격, 길 가장자리에서 떨어진 거리, 불의 높이와 반경(m) */
const LAMP = { gap: 22, aside: 0.9, height: 2.7, radius: 7 }
/** 구역이 바뀌는 청크의 경계에서 이 안에는 등을 두지 않는다(05의 8.5절) */
const LAMP_CLEAR = 8
/** 곁종에 이만큼 다가가면 켜진다(m) */
const RING_REACH = 3
const LONG_AGO = -1000 * TICKS_PER_SEC

export function createWorldStage({ seed, quality, restored, wide }: WorldParams): Stage {
  const layout = wide ? createWideLayout() : createTestLayout()
  const world = createTestWorld(generateWorld(layout, { terrains: TEST_TERRAINS }))
  const stage = createPlayStage(seed ?? 1, quality, world)
  const { sim } = stage
  sim.applyPaused(layout.gates.map(({ id }) => ({ type: 'debug', op: 'gate', id, open: true })))
  const lit: Record<DistrictId, number | null> = {}
  for (const { id } of world.districts) lit[id] = restored ? LONG_AGO : null
  const ringBells = () => {
    const { player, time } = sim.view
    for (const { id, bell } of world.districts) {
      if (lit[id] !== null) continue
      if (Math.hypot(bell.x - player.x, bell.z - player.z) < RING_REACH) lit[id] = time.tick
    }
  }
  return {
    ...stage,
    sim: {
      view: withDistricts(sim.view, lit),
      step(commands) {
        sim.step(commands)
        ringBells()
      },
      applyPaused: sim.applyPaused,
      drainEvents: sim.drainEvents,
      hash: sim.hash,
    },
  }
}

/** 뷰의 나머지는 sim의 것을 그대로 비춘다 */
function withDistricts(view: SimView, districts: SimView['world']['districts']): RenderView {
  const world = Object.create(view.world, { districts: { value: districts, enumerable: true } })
  return Object.create(view, { world: { value: world, enumerable: true } })
}

function createTestWorld(made: GeneratedWorld): RenderWorld & GeneratedWorld {
  const { def, blocked, region, heights, heightAt } = made
  const { size } = def
  const districts: DistrictArea[] = def.districts.map(({ id, bell, chunks }) => {
    const { at } = poiOf(def, bell)
    return { id, bell: at, chunks: chunks.map((chunk) => toRenderChunk(chunk, size)) }
  })
  const posts = lampSpots(def, districts).map((at) => ({ ...postAt(at), y: heightAt(at.x, at.z) }))
  const colliders = [...made.colliders, ...posts.flatMap(solidsOf)]
  return {
    ...made,
    colliders,
    queryColliders: buildColliderIndex(colliders),
    structures: [...made.structures, ...posts],
    ground: { x: 0, z: 0, size },
    districts,
    terrain: {
      size,
      heights,
      open: blocked.map((bits) => ((bits & ~BLOCK.solid) === 0 ? 1 : 0)),
      liquid: blocked.map((bits, cell) => liquidOf(def, bits, region[cell])),
      paved: [
        ...def.roads,
        ...def.pois.map(({ at, template }) => ({
          points: [at],
          width: 2 * def.templates[template].radius,
        })),
      ],
      lamps: posts.map(({ x, y, z }) => ({ x, y: y + LAMP.height, z, radius: LAMP.radius })),
      fires: [],
    },
  }
}

function poiOf({ pois }: WorldLayout, id: string) {
  const poi = pois.find((each) => each.id === id)
  if (!poi) throw new Error(`없는 POI다: ${id}`)
  return poi
}

const toRenderChunk = (chunk: number, size: number) => {
  const row = size / CHUNK_SIZE
  return Math.floor(chunk / row) * CHUNK_ROW + (chunk % row)
}

/** 수렁은 그 지역에 많은 매질이 고인 것으로, 못골의 띠는 깊은 물로 본다 */
function liquidOf(def: WorldLayout, bits: number, region: number): number {
  if (bits & BLOCK.edge) return 0
  const { id, mediums } = def.regions[region] ?? {}
  if (bits & BLOCK.ground) return mediums && mediums.oil > mediums.water ? 2 : 1
  return bits & BLOCK.barrier && id === 'region.pondVillage' ? 1 : 0
}

/** 등롱 모듈이 없어 가는 돌기둥으로 자리를 보인다 */
const postAt = ({ x, z }: Vec2): Structure => ({
  ...{ kind: 'filler', x, z, facing: 0, width: 0.3, height: 2.6, depth: 0.3 },
})

/** 길을 따라 양옆에 번갈아 선다. 다른 길과 POI의 바닥, 구역의 경계는 비운다 */
function lampSpots(def: WorldLayout, districts: readonly DistrictArea[]): Vec2[] {
  const districtOf = new Map(districts.flatMap(({ id, chunks }) => chunks.map((c) => [c, id])))
  const at = (x: number, z: number) =>
    districtOf.get(Math.floor(z / CHUNK_SIZE) * CHUNK_ROW + Math.floor(x / CHUNK_SIZE))
  const spots: Vec2[] = []
  for (const { points, closed, width } of def.roads) {
    let left = LAMP.gap / 2
    let side = 1
    const last = closed ? points.length : points.length - 1
    for (let i = 0; i < last; i++) {
      const from = points[i]
      const to = points[(i + 1) % points.length]
      const length = Math.hypot(to.x - from.x, to.z - from.z)
      const [dx, dz] = [(to.x - from.x) / length, (to.z - from.z) / length]
      for (; left < length; left += LAMP.gap) {
        const away = side * (width / 2 + LAMP.aside)
        side = -side
        const spot = { x: from.x + dx * left - dz * away, z: from.z + dz * left + dx * away }
        const here = at(spot.x, spot.z)
        const isInside = [-LAMP_CLEAR, LAMP_CLEAR].every(
          (d) => at(spot.x + d, spot.z) === here && at(spot.x, spot.z + d) === here,
        )
        const isClear =
          spots.every((each) => Math.hypot(each.x - spot.x, each.z - spot.z) > LAMP.radius) &&
          def.pois.every(
            (poi) =>
              Math.hypot(poi.at.x - spot.x, poi.at.z - spot.z) >
              def.templates[poi.template].radius + 1,
          )
        if (here !== undefined && isInside && isClear) spots.push(spot)
      }
      left -= length
    }
  }
  return spots
}
