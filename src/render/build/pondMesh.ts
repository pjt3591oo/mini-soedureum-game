// 못골 모델의 목록과 메시 만들기. 배치, 충돌체, 렌더가 이 표의 크기를 함께 읽는다(04의 9.2절).

import { ANVIL_SHARD, WHEEL_SHARD } from '../../data/world/yardShards.ts'
import { hash } from '../../shared/hash.ts'
import { createRng } from '../../shared/rng.ts'
import { anvilShard, wheelShard } from './deepYardMesh.ts'
import {
  castCurb,
  castDoorway,
  castPillar,
  castShutter,
  castWall,
  chainHoist,
  crucible,
  delveLift,
  delveMouth,
  meltRun,
  meltVat,
  moldRow,
  rift,
  siegeCart,
} from './delveMesh.ts'
import { charKiln, charStubs, deadTree, logPile } from './forestProps.ts'
import {
  blastFurnace,
  campTent,
  gantryCrane,
  guardStatue,
  moldHall,
  outerGate,
  palisade,
  rampart,
  rampartTower,
  trebuchet,
} from './foundryCityMesh.ts'
import { bellCradle, bellPlate, flyingButtress, greatBell, moldFrame } from './foundryProps.ts'
import { ladleHouse, pipeFlare, scrapLine, scrapWall } from './heapTownMesh.ts'
import { charHeap, fallenGiant, giantRoots, logHut } from './kilnTown.ts'
import { bellowsTower, iceFall, leeHouse, leeTent, ribScreen, snowWall } from './leeTown.ts'
import type { MeshData } from './meshBuilder.ts'
import {
  anvil,
  brazier,
  chest,
  coldGate,
  coldLeaf,
  gateFrame,
  gateGrille,
  inscriptionPlate,
  lamp,
  type Model,
  quenchVat,
  rattleRack,
  type Size,
  sideBellFrame,
  wedge,
  wedgeGate,
  wedgeLeaf,
} from './pondFacilities.ts'
import {
  barredWindow,
  brokenWallEnd,
  buttress,
  chimney,
  plainWall,
  railing,
  spireTip,
  steps,
} from './pondGothic.ts'
import { PondKit, type PondPaints } from './pondKit.ts'
import { jetty, waterReed, waterWheel } from './pondProps.ts'
import { QUEST_ITEM_STATES, questItem } from './questItemMesh.ts'
import { bellowsRib, castLadle, oilPipe, rockShelf, slagCrust, slagHeap } from './slagRidgeProps.ts'
import {
  belfry,
  canalEdge,
  coldFlow,
  flowCurb,
  flowPillar,
  hangingBell,
  houseFront,
  houseRoof,
  plugShard,
  questBoard,
  shopFront,
  streetArch,
  streetLamp,
  streetMouth,
  streetStair,
  streetWell,
} from './streetMesh.ts'
import {
  barrels,
  bench,
  firepit,
  folkMat,
  forgeShed,
  lanternRope,
  packCart,
  shopStall,
  storeHut,
  woodFence,
} from './villageMesh.ts'
import { armsRack, banner, cargoHeap, cauldronRig, feastTable, loadWagon } from './villageYard.ts'

export { gateArch, gateJamb, gateLeafPoses, gateSidePanels } from './pondFacilities.ts'

/** 막는 모양. `posts`는 폭의 양 끝만 막고 가운데는 지나간다 */
export type Solid = 'box' | 'circle' | 'posts' | 'none'

interface Entry {
  model: Model
  /** 폭 × 높이 × 깊이(m) */
  size: readonly [width: number, height: number, depth: number]
  /** 첫째가 기본 상태다 */
  states: readonly string[]
  solid: Solid
  /** 삼각형 상한. 05의 1.3절 예산에서 한 화면에 드는 수를 보고 정했다 */
  budget: number
}

/** 물가의 골풀. 숲에서는 타고 남은 밑동(`char`)이 같은 자리를 채운다 */
const reeds: Model = (kit, size, state) =>
  (state === 'char' ? charStubs : waterReed)(kit, size, state)

/** 능선에서는 벼랑의 돌 선반(`shelf`)과 비탈에 박은 디딤돌(`tread`)이 계단을 대신한다 */
const stairs: Model = (kit, size, state) =>
  (state === 'shelf' ? rockShelf : steps)(kit, size, state)
/** 수렁 가의 낮은 딱지는 `crust`다 */
const slag: Model = (kit, size, state) =>
  (state === 'crust' ? slagCrust : slagHeap)(kit, size, state)

const entry = (
  model: Model,
  size: Entry['size'],
  solid: Solid,
  budget: number,
  states: readonly string[] = ['still'],
): Entry => ({ model, size, solid, budget, states })

const HEATS = ['cold', 'warm', 'hot', 'bright'] as const

export const POND_MODELS = {
  // 시설
  coldGate: entry(coldGate, [5, 5, 0.8], 'box', 4500, [...HEATS, 'open']),
  wedgeGate: entry(wedgeGate, [5, 5, 0.8], 'box', 4500, ['cold', 'open']),
  /** 문틀과 문짝을 따로 놓을 때. 문짝은 `gateLeafPoses`로 두 번 놓는다 */
  gateFrame: entry(gateFrame, [5, 5, 0.8], 'posts', 1500),
  coldLeaf: entry(coldLeaf, [5, 5, 0.8], 'none', 1600, HEATS),
  wedgeLeaf: entry(wedgeLeaf, [5, 5, 0.8], 'none', 1700, ['cold', 'one', 'two', 'three']),
  /** 5 m보다 넓은 길의 문 양옆. 자리는 `gateSidePanels`가 준다. 열리면 막지 않는다 */
  gateGrille: entry(gateGrille, [2.5, 3.2, 0.4], 'box', 500, ['shut', 'open']),
  /** 쐐기문 앞 받침 자리. 끼운 쐐기를 막으려면 상태를 보고 박스를 따로 둔다 */
  wedge: entry(wedge, [0.9, 1.6, 0.6], 'none', 500, ['socket', ...HEATS, 'driven']),
  sideBellFrame: entry(sideBellFrame, [1.8, 3.4, 0.8], 'posts', 1900),
  lamp: entry(lamp, [0.5, 3.2, 0.5], 'circle', 300),
  quenchVat: entry(quenchVat, [1.8, 1, 1.8], 'circle', 400, ['oil', 'water', 'ash', 'empty']),
  anvil: entry(anvil, [1.6, 1, 0.8], 'box', 400),
  brazier: entry(brazier, [0.8, 1.1, 0.8], 'circle', 500),
  chest: entry(chest, [1.1, 0.7, 0.7], 'box', 500, ['closed', 'open']),
  rattleRack: entry(rattleRack, [2.4, 1.9, 0.5], 'box', 700, ['full', 'two', 'one', 'taken']),
  inscriptionPlate: entry(inscriptionPlate, [1, 1.4, 0.2], 'box', 400),
  // 고딕 모듈
  plainWall: entry(plainWall, [4, 4, 0.6], 'box', 2400),
  brokenWallEnd: entry(brokenWallEnd, [2, 3.5, 0.6], 'box', 1200),
  buttress: entry(buttress, [0.9, 4.5, 1.8], 'box', 1200),
  spireTip: entry(spireTip, [1, 3.2, 1], 'circle', 600),
  chimney: entry(chimney, [1.8, 7, 1.8], 'circle', 1000, ['still', 'lit']),
  barredWindow: entry(barredWindow, [0.9, 2.8, 0.2], 'none', 80),
  steps: entry(stairs, [3, 0.9, 1.8], 'none', 900, ['still', 'shelf']),
  railing: entry(railing, [3, 1, 0.3], 'box', 700),
  // 못골 소품
  waterWheel: entry(waterWheel, [6, 6, 1], 'box', 1600),
  greatWheel: entry(waterWheel, [11, 11, 1.8], 'box', 1600),
  jetty: entry(jetty, [2, 0.6, 4], 'none', 800),
  waterReed: entry(reeds, [0.8, 1.2, 0.8], 'none', 100, ['wet', 'char']),
  // 숯막 숲 소품
  deadTree: entry(deadTree, [0.6, 6, 0.6], 'circle', 200),
  // 골짜기에서는 풀을 그리는 쪽이 잎까지 그린다(world/flora.ts). 여기의 것은 풀이 없는 곳의 대신이다
  wayTree: entry(deadTree, [0.5, 5, 0.5], 'circle', 200, ['leaf', 'bare']),
  charKiln: entry(charKiln, [4, 3.2, 4], 'circle', 960, ['cold', 'lit']),
  logPile: entry(logPile, [2.4, 1.2, 1.2], 'box', 800),
  // 찌끼벌과 식은 능선 소품
  slagHeap: entry(slag, [3.2, 1.7, 3.2], 'circle', 240, ['still', 'crust']),
  castLadle: entry(castLadle, [7, 3.6, 7], 'circle', 500),
  oilPipe: entry(oilPipe, [4, 1.5, 1.5], 'box', 240),
  bellowsRib: entry(bellowsRib, [0.8, 5, 2.6], 'box', 500),
  // 대주조당
  flyingButtress: entry(flyingButtress, [0.7, 6, 5], 'box', 900, ['still', 'broken']),
  moldFrame: entry(moldFrame, [3, 2, 1.2], 'box', 1000),
  bellCradle: entry(bellCradle, [4, 3, 2], 'box', 3200),
  bellPlate: entry(bellPlate, [1.6, 2.2, 0.3], 'box', 500),
  greatBell: entry(greatBell, [9, 10, 9], 'circle', 6500),
  // 물목 마을
  forgeShed: entry(forgeShed, [5.6, 3.8, 2.4], 'box', 9000),
  shopStall: entry(shopStall, [3.2, 2.4, 1.4], 'box', 5000),
  packCart: entry(packCart, [2.6, 1.8, 1.5], 'box', 3200),
  storeHut: entry(storeHut, [3.2, 2, 1.6], 'box', 4000),
  firepit: entry(firepit, [1.3, 1.4, 1.3], 'circle', 1700),
  bench: entry(bench, [2, 0.5, 0.5], 'box', 200),
  lanternRope: entry(lanternRope, [6, 3.1, 0.4], 'posts', 2100),
  woodFence: entry(woodFence, [3, 1, 0.24], 'box', 800),
  barrels: entry(barrels, [1.6, 1, 1.2], 'box', 2400),
  folkMat: entry(folkMat, [0.7, 1.7, 0.7], 'none', 560),
  // 물목 마을 한가운데의 큰 살림
  armsRack: entry(armsRack, [3, 2.3, 1.1], 'box', 4000),
  banner: entry(banner, [0.7, 4.8, 0.7], 'box', 500),
  cauldronRig: entry(cauldronRig, [2.2, 2.6, 2.2], 'circle', 2000),
  cargoHeap: entry(cargoHeap, [3.2, 2.3, 2], 'box', 4500),
  feastTable: entry(feastTable, [3.4, 2, 2], 'box', 3000),
  loadWagon: entry(loadWagon, [4, 2.4, 1.9], 'box', 4000),
  // 깊은 거푸집(도전 굴)
  castWall: entry(castWall, [4, 3.8, 0.8], 'box', 2700, ['panel', 'brick', 'mold', 'pipe']),
  castCurb: entry(castCurb, [4, 0.9, 0.7], 'box', 500),
  castPillar: entry(castPillar, [1.4, 4.4, 1.4], 'circle', 1100, ['iron', 'brick']),
  castDoorway: entry(castDoorway, [5, 4.4, 0.9], 'posts', 1600),
  castShutter: entry(castShutter, [3.8, 3.2, 0.3], 'none', 1200, ['shut']),
  meltRun: entry(meltRun, [4, 0.24, 1.4], 'none', 800, ['hot', 'cool']),
  crucible: entry(crucible, [2.4, 2.6, 2.4], 'circle', 1900, ['hot', 'cold']),
  meltVat: entry(meltVat, [5, 0.8, 5], 'circle', 3400, ['hot', 'cold']),
  moldRow: entry(moldRow, [3, 1.3, 1.4], 'box', 1500),
  chainHoist: entry(chainHoist, [3, 4.6, 0.5], 'posts', 1200),
  // 들판의 굴 입구와 사건
  delveMouth: entry(delveMouth, [6, 4.6, 3], 'box', 3800),
  siegeCart: entry(siegeCart, [3.2, 2.2, 1.8], 'box', 4500),
  delveLift: entry(delveLift, [3, 4.8, 3], 'none', 1700),
  rift: entry(rift, [6.4, 0.3, 6.4], 'none', 5200),
  // 가라앉은 거리와 마을의 의뢰판
  houseFront: entry(houseFront, [6, 5.4, 1.2], 'box', 5100, ['lit', 'dark', 'shut', 'drowned']),
  shopFront: entry(shopFront, [6, 4.8, 1.8], 'box', 6000, ['smith', 'cooper', 'baker', 'founder']),
  houseRoof: entry(houseRoof, [6, 1.3, 3], 'box', 2700, ['slate', 'caved']),
  coldFlow: entry(coldFlow, [5, 1.3, 3.6], 'box', 2250, ['still', 'warm']),
  flowCurb: entry(flowCurb, [4, 0.7, 0.9], 'box', 320),
  flowPillar: entry(flowPillar, [1.8, 6, 1.8], 'circle', 600, ['still', 'warm']),
  streetLamp: entry(streetLamp, [0.7, 3.6, 0.7], 'circle', 520, ['lit', 'out']),
  streetArch: entry(streetArch, [5, 4.8, 1], 'posts', 1900),
  canalEdge: entry(canalEdge, [4, 0.3, 0.6], 'none', 220),
  streetWell: entry(streetWell, [2.4, 1.6, 2.4], 'circle', 1000),
  hangingBell: entry(hangingBell, [3.6, 4.8, 1], 'posts', 1500, ['cold', 'hot', 'fallen']),
  belfry: entry(belfry, [9, 9, 3], 'box', 7900),
  streetMouth: entry(streetMouth, [6, 4.8, 3], 'box', 2700, ['open', 'shut']),
  // 어귀를 막았다가 떨어지는 조각
  plugShard: entry(plugShard, [1.4, 1.2, 0.5], 'none', 120),
  streetStair: entry(streetStair, [5, 4.6, 2.4], 'box', 2000),
  questBoard: entry(questBoard, [3, 2.8, 0.7], 'box', 2600),
  // 더미 마을
  ladleHouse: entry(ladleHouse, [6, 4.6, 4.4], 'box', 7000, ['home', 'smith', 'shop', 'store']),
  scrapWall: entry(scrapWall, [4, 2.2, 0.5], 'box', 1000),
  pipeFlare: entry(pipeFlare, [1.4, 2.6, 1.4], 'circle', 1000),
  scrapLine: entry(scrapLine, [6, 3.2, 0.4], 'posts', 2400),
  // 숯막 마을과 거목의 골짜기
  logHut: entry(logHut, [5, 3.6, 4], 'box', 2600),
  charHeap: entry(charHeap, [2.8, 1.2, 2.2], 'box', 1100),
  fallenGiant: entry(fallenGiant, [12, 2.8, 3], 'box', 1100),
  giantRoots: entry(giantRoots, [6, 4.4, 2.2], 'box', 1600),
  // 바람막이 마을과 넓힌 능선
  leeHouse: entry(leeHouse, [4.6, 3, 3.2], 'box', 3600),
  leeTent: entry(leeTent, [3.6, 2.7, 3], 'box', 2400),
  ribScreen: entry(ribScreen, [5, 3.6, 1.1], 'box', 2000),
  snowWall: entry(snowWall, [4, 1.15, 0.9], 'box', 1100),
  iceFall: entry(iceFall, [2.6, 3, 1], 'none', 700),
  bellowsTower: entry(bellowsTower, [7, 9, 7], 'circle', 7500),
  // 문앞 마을과 폐허가 된 주조 도시
  rampart: entry(rampart, [6, 6.4, 3], 'box', 6500, ['whole', 'scarred']),
  rampartTower: entry(rampartTower, [6, 9.6, 6], 'box', 12000),
  outerGate: entry(outerGate, [13, 9, 3.4], 'posts', 12000),
  blastFurnace: entry(blastFurnace, [7, 10, 7], 'circle', 3000, ['cold', 'lit']),
  moldHall: entry(moldHall, [9, 7.2, 2.4], 'box', 6000, ['whole', 'fallen']),
  guardStatue: entry(guardStatue, [2, 5.6, 2], 'box', 1500, ['whole', 'broken']),
  gantryCrane: entry(gantryCrane, [14, 8.4, 2], 'posts', 2200),
  trebuchet: entry(trebuchet, [4.6, 5.6, 2.6], 'box', 3600, ['whole', 'broken']),
  campTent: entry(campTent, [4.2, 2.7, 3.2], 'box', 1200),
  palisade: entry(palisade, [4, 1.7, 0.9], 'box', 1800),
  // 되찾을 물건
  questItem: entry(questItem, [0.9, 0.5, 0.9], 'none', 200, QUEST_ITEM_STATES),
  // 새 보스가 서는 들판의 터
  anvilShard: entry(anvilShard, ANVIL_SHARD, 'none', 200, ['horn', 'heel', 'slab']),
  wheelShard: entry(wheelShard, WHEEL_SHARD, 'none', 560, ['rim', 'spoke', 'hub']),
} as const satisfies Record<string, Entry>

export type PondKind = keyof typeof POND_MODELS
export const POND_KINDS = Object.keys(POND_MODELS) as PondKind[]
export const isPondKind = (kind: string): kind is PondKind => Object.hasOwn(POND_MODELS, kind)
/** 같은 모듈이 나란히 놓여도 똑같아 보이지 않게 모양을 셋 둔다 */
export const POND_VARIANTS = 3

export interface PondOptions {
  variant?: number
  /** 빼면 첫째 상태다 */
  state?: string
  /** 빼면 표의 크기다. 충돌체를 늘렸으면 같은 값을 준다. 돌의 크기는 그대로이고 수가 바뀐다 */
  size?: Partial<Size>
}

export function sizeOf(kind: PondKind): Size {
  const [width, height, depth] = POND_MODELS[kind].size
  return { width, height, depth }
}

export function buildPondMesh(
  kind: PondKind,
  { variant = 0, state, size }: PondOptions,
  paints: PondPaints,
): MeshData {
  const { model, states }: Entry = POND_MODELS[kind]
  const chosen = state ?? states[0]
  if (!states.includes(chosen)) throw new Error(`${kind}에 없는 상태다: ${chosen}`)
  // 상태가 바뀌어도 돌의 모양은 그대로여야 하므로 상태는 씨앗에 넣지 않는다
  const kit = new PondKit(createRng(hash('pondMesh', kind, variant)), variant)
  model(kit, { ...sizeOf(kind), ...size }, chosen)
  return kit.build(paints)
}
