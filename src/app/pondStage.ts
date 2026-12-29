// 거푸골을 걷는 본 게임의 무대. 못골의 시작 못에서 쐐기문 앞마당까지 열려 있다. 시험용 월드(worldStage.ts)와
// 나누어 두었고 주소나 디버그 코드를 가져오지 않으므로 배포 번들에 그대로 들어간다.

import { POND_WATER_LEVEL } from '../data/world/pondTerrain.ts'
import { SLAG_MIRE_LEVEL } from '../data/world/slagTerrain.ts'
import { enterStage, STAGE_MAPS } from '../data/world/stages/index.ts'
import type { StageMap } from '../data/world/stages/stageMap.ts'
import { moduleAt, type Structure } from '../data/world/structures.ts'
import type { GateDef, WorldLayout } from '../data/world/worldDef.ts'
import type { DistrictArea, RenderSettings } from '../render/types.ts'
import type { PropStates, StatefulWorld } from '../render/world/propStates.ts'
import type { JobId } from '../shared/jobs.ts'
import type { DeepReadonly, Vec2 } from '../shared/types.ts'
import { createNewSave, type SaveData, withJobSkill } from '../sim/save/schema.ts'
import { stageSaveOf } from '../sim/save/stageCodec.ts'
import type { FacilitiesData, SimView } from '../sim/view.ts'
import { collidersOf } from '../sim/world/collide.ts'
import { type GeneratedWorld, generateWorld } from '../sim/world/generate.ts'
import { BLOCK } from '../sim/world/ground.ts'
import { type PlacedStructure, solidsOf } from '../sim/world/place.ts'
import { buildColliderIndex } from '../sim/world/spatialHash.ts'
import { cathedralRuins, cityGlows, foundryFloor } from './courtyardDress.ts'
import { yardMarks, yardShards } from './deepYardDress.ts'
import {
  ashLand,
  charStubble,
  charVerge,
  kilnFires,
  kindled,
  outerWoods,
  paveForest,
} from './forestDress.ts'
import { createPlayStage, type Stage } from './session.ts'
import {
  burning,
  farLands,
  farRibs,
  mireCells,
  paveFar,
  ridgeIce,
  ridgeShelves,
  slagEdge,
  stackFires,
  trims,
} from './slagRidgeDress.ts'
import { isSunken, sunkenGlows } from './sunkenDress.ts'

/** 불의 자리. 바닥에서 잰 높이와 닿는 반경(m) */
const LAMP = { height: 2.7, radius: 7 }
/** 화로의 불은 테두리 위로 솟아 제 몸에 가리지 않는다 */
const FIRE = { height: 2.6, radius: 7 }
/**
 * 마을의 불(04의 9.4절). 모두 구운 빛이라 점광의 칸을 쓰지 않는다. 물목 종을 울려야 켜진다. `front`는 제
 * 충돌체에 가리지 않게 앞으로, `side`는 옆으로 내놓은 거리(m)다. 높이 둘수록 사람과 모루의 그늘이 짧다
 */
const VILLAGE_LAMPS: Partial<
  Record<
    Structure['kind'],
    readonly { height: number; radius: number; front: number; side?: number }[]
  >
> = {
  forgeShed: [
    { height: 3, radius: 9, front: 1.35, side: 1.5 },
    { height: 3.2, radius: 6.5, front: 1.35, side: -2.1 },
  ],
  shopStall: [{ height: 2.8, radius: 7, front: 0.85 }],
  storeHut: [{ height: 2.6, radius: 6.5, front: 0.95, side: -0.8 }],
  packCart: [{ height: 2.4, radius: 5, front: 0.9 }],
  firepit: [{ height: 3.2, radius: 7.5, front: 0 }],
  lanternRope: [{ height: 3, radius: 7.5, front: 0 }],
  cauldronRig: [{ height: 3.2, radius: 7.5, front: 0 }],
  feastTable: [{ height: 2.9, radius: 7, front: -1.15, side: 1.4 }],
  loadWagon: [{ height: 3, radius: 7, front: 1.15, side: -1 }],
  leeHouse: [{ height: 2.4, radius: 6, front: 2, side: 0.8 }],
  leeTent: [{ height: 2.4, radius: 6.5, front: 1.9 }],
  logHut: [{ height: 2.9, radius: 7, front: 2.2, side: 0.3 }],
  // 문앞 마을의 천막
  campTent: [{ height: 2.5, radius: 6, front: 2.1, side: 0.6 }],
  // 더미 마을
  ladleHouse: [{ height: 3, radius: 8, front: 2.5, side: 0.8 }],
  pipeFlare: [{ height: 3, radius: 7.5, front: 0 }],
  scrapLine: [{ height: 3, radius: 7, front: 0 }],
}
/** 못지기가 든 장대등. 종과 상관없이 처음부터 켜져 있다 */
const GUIDE_LAMP = { height: 3, radius: 7 }
/** 첨두문의 폭(m). 이보다 넓은 길은 양옆을 창살로 막는다 */
const GATE_WIDTH = 5

const HEATS = ['cold', 'warm', 'hot', 'bright'] as const
/** 쐐기문에 채워진 쐐기 자리 */
const WEDGES = ['cold', 'one', 'two', 'three'] as const
const RATTLES = ['taken', 'one', 'two', 'full'] as const

export interface PondStageOptions {
  /** 이어서 할 회차. 없으면 새 회차다 */
  save?: SaveData
  /** 새 회차의 직업 */
  job?: JobId
  /** 식은 쇠문을 연 채 시작한다 */
  opened?: boolean
  /** sim 대신 보여 줄 시설의 상태. 그림을 살필 때만 쓴다 */
  shown?: Partial<FacilitiesData>
}

/** `runSeed`는 새 회차에만 쓴다. 이어 하면 저장의 시드다 */
export function createPondStage(
  runSeed: number,
  quality: RenderSettings['quality'],
  { save, job, opened = false, shown }: PondStageOptions = {},
): Stage {
  let view: SimView | null = null
  const now = save ? stageSaveOf(save).now : 'stage.pond'
  // 그림과 소리와 화면은 이것으로 어느 땅인지 안다
  enterStage(now)
  const map = STAGE_MAPS[now]
  const { layout, terrains, village } = map
  const world = dressWorld(generateWorld(layout, { terrains }), village, () =>
    readProps(view, layout, shown),
  )
  const stage = createPlayStage(
    runSeed,
    quality,
    world,
    save ? withJobSkill(save) : job && createNewSave(runSeed, job),
  )
  if (opened) stage.sim.applyPaused([{ type: 'debug', op: 'gate', id: 'gate.cold', open: true }])
  view = stage.sim.view
  return stage
}

const MOUTH_KEY = 'streetMouth'
const stoppered = <T extends Structure>(each: T): T =>
  each.kind === 'streetMouth' ? { ...each, key: MOUTH_KEY } : each

function readProps(
  view: SimView | null,
  { gates, heatables }: WorldLayout,
  shown: Partial<FacilitiesData> = {},
): PropStates {
  if (!view) return { tick: 0, gates: {}, states: {} }
  const { time, world } = view
  const now: DeepReadonly<Partial<FacilitiesData>> = { ...world.facilities, ...shown }
  const states: Record<string, string> = {}
  for (const [id, heat] of Object.entries(now.gateHeat ?? {})) states[id] = HEATS[heat]
  for (const [poi, isOpen] of Object.entries(now.chestsOpen ?? {})) {
    states[`chest:${poi}`] = isOpen ? 'open' : 'closed'
  }
  for (const [poi, left] of Object.entries(now.rattlesLeft ?? {})) {
    states[`rattleRack:${poi}`] = RATTLES[left]
  }
  // 찬 통은 놓인 때의 상태, 곧 그 통의 매질이다
  for (const [poi, isEmpty] of Object.entries(now.vatsEmpty ?? {})) {
    if (isEmpty) states[`quenchVat:${poi}`] = 'empty'
  }
  now.wedges?.forEach((state, i) => {
    states[`wedge:${i}`] = state
  })
  if (now.wedges) {
    const sockets = heatables.filter(({ kind }) => kind === 'wedge').length
    const driven = now.wedges.filter((state) => state === 'driven').length
    const filled = driven === sockets ? 'three' : (WEDGES[driven] ?? 'three')
    for (const { id, kind } of gates) if (kind === 'wedgeGate') states[id] = filled
  }
  // 도편수 둘을 꺾기 전에는 거리의 어귀가 굳은 쇳물로 막혀 있다
  if (view.run?.streetLog) states[MOUTH_KEY] = view.run.streetLog.open ? 'open' : 'shut'
  return { tick: time.tick, gates: world.gates, states }
}

// ── 생성기의 결과를 render가 받는 모양으로 ─────────────────────────

function dressWorld(
  made: GeneratedWorld,
  village: StageMap['village'],
  readProps: () => PropStates,
): StatefulWorld & GeneratedWorld {
  const { def, blocked, region, heights, heightAt } = made
  const { size } = def
  const parts = facilityParts(def).map(
    (each): PlacedStructure => ({ ...each, y: heightAt(each.x, each.z) }),
  )
  // 문설주는 길의 폭 안에 선다. 생성기는 길 전체를 걸을 수 있어야 하므로 여기서 더한다
  const colliders = [...made.colliders, ...parts.flatMap(solidsOf)]
  // 둔덕 너머의 줄기와 낮은 덤불은 그림뿐이라 충돌체가 없다
  const woods = [outerWoods, charStubble, charVerge].flatMap((dress) =>
    dress(def, blocked, heightAt),
  )
  const lands = farLands(def)
  const mireAt = mireCells(lands, size, heights, blocked)
  const far = [slagEdge, ridgeShelves, ridgeIce, farRibs].flatMap((dress) =>
    dress(lands, { size, blocked, heightAt }),
  )
  const cathedral = cathedralRuins(def, { size, blocked, heightAt }, made.spawns)
  const placed = made.structures.map(kindled).map(burning(lands)).map(stoppered)
  const structures = [
    ...placed,
    ...parts,
    ...woods,
    ...far,
    ...cathedral,
    ...placed.flatMap(trims(lands, { size, blocked, heightAt })),
    ...yardShards(def, heightAt, placed),
  ]
  const lightsOf = (kind: Structure['kind'], { height, radius }: typeof LAMP) =>
    structures
      .filter((each) => each.kind === kind)
      .map(({ x, y, z }) => ({ x, y: y + height, z, radius }))
  return {
    ...made,
    readProps,
    solidsOf: collidersOf,
    colliders,
    queryColliders: buildColliderIndex(colliders),
    structures,
    ground: { x: 0, z: 0, size },
    banks: def.banks,
    districts: def.districts.map((each) => districtOf(def, each)),
    terrain: {
      ...{ size, heights, level: POND_WATER_LEVEL, oilLevel: SLAG_MIRE_LEVEL },
      ...lands,
      foundry: foundryFloor(def),
      deepYards: yardMarks(def),
      sunken: isSunken(def),
      open: blocked.map((bits) => ((bits & ~BLOCK.solid) === 0 ? 1 : 0)),
      liquid: waterCells(def, region, heights).map((wet, cell) => wet || mireAt(cell)),
      paved: paveForest(
        def,
        paveFar(lands, [
          ...def.roads,
          ...village.paths,
          ...def.pois.map(({ id, at, template }) => ({
            ...{ id, points: [at] },
            width: 2 * def.templates[template].radius,
          })),
        ]),
      ),
      lamps: [...lightsOf('lamp', LAMP), ...villageLamps(structures)],
      fires: [
        ...lightsOf('brazier', FIRE),
        ...kilnFires(structures),
        ...stackFires(structures),
        ...cityGlows(def, structures),
        ...guideLamp(village, heightAt),
        ...sunkenGlows(def, structures),
      ],
      ash: ashLand(def, structures),
    },
  }
}

const villageLamps = (structures: readonly PlacedStructure[]) =>
  structures.flatMap(({ kind, x, y, z, facing }) =>
    (VILLAGE_LAMPS[kind] ?? []).map(({ height, radius, front, side = 0 }) => ({
      ...along(along({ x, z }, facing + Math.PI / 2, front), facing, side),
      ...{ y: y + height, radius },
    })),
  )

const guideLamp = ({ folk }: StageMap['village'], heightAt: (x: number, z: number) => number) =>
  folk
    .filter(({ id }) => id === 'npc.guide')
    .map(({ x, z }) => ({
      ...{ x, z, y: heightAt(x, z) + GUIDE_LAMP.height, radius: GUIDE_LAMP.radius },
    }))

function districtOf(
  { pois }: WorldLayout,
  { id, bell, chunks }: WorldLayout['districts'][number],
): DistrictArea {
  const poi = pois.find((each) => each.id === bell)
  if (!poi) throw new Error(`없는 POI다: ${bell}`)
  // 월드가 1,024 m라 배치의 청크 번호가 곧 점등 텍스처의 텍셀 번호다
  return { id, bell: poi.at, chunks: [...chunks] }
}

/** 못골에서 귀퉁이 하나라도 수면보다 낮은 칸. 발목 물도 깊은 물도 물이다 */
function waterCells(def: WorldLayout, region: Uint8Array, heights: Float32Array): Uint8Array {
  const { size, regions } = def
  const row = size + 1
  return region.map((index, cell) => {
    if (regions[index]?.id !== 'region.pondVillage') return 0
    const at = Math.floor(cell / size) * row + (cell % size)
    const lowest = Math.min(heights[at], heights[at + 1], heights[at + row], heights[at + row + 1])
    return lowest < POND_WATER_LEVEL ? 1 : 0
  })
}

const along = ({ x, z }: Readonly<Vec2>, facing: number, away: number): Vec2 => ({
  x: x + away * Math.cos(facing),
  z: z + away * Math.sin(facing),
})

/** 배치의 `gates`와 `heatables`에서 그릴 것을 만든다 */
function facilityParts({ gates, heatables }: WorldLayout): Structure[] {
  const sockets = heatables.filter(({ kind }) => kind === 'wedge')
  return [
    ...gates.flatMap(gateParts),
    ...sockets.map(({ at }, i) => ({ ...moduleAt('wedge', at, 0), key: `wedge:${i}` })),
  ]
}

/** 식은 쇠문은 나아가는 쪽을, 쐐기문은 앞마당을 본다고 적혀 있다. 앞면은 늘 다가오는 사람을 본다 */
function gateParts({ id, kind, at, facing, width }: GateDef): Structure[] {
  const across = facing + (kind === 'coldGate' ? Math.PI / 2 : -Math.PI / 2)
  const side = (width - GATE_WIDTH) / 2
  const grilles = side > 0 ? [-1, 1] : []
  return [
    moduleAt('gateFrame', at, across),
    { ...moduleAt(kind === 'coldGate' ? 'coldLeaf' : 'wedgeLeaf', at, across), key: id },
    ...grilles.map((sign) => ({
      ...moduleAt('gateGrille', along(at, across, (sign * (GATE_WIDTH + side)) / 2), across),
      ...{ width: side, key: id },
    })),
  ]
}
