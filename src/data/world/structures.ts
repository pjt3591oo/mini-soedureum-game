// 놓인 구조물의 모양(04의 9.2절). 그리는 쪽과 막는 쪽이 같은 자료를 읽는다.
import type { Vec2 } from '../../shared/types.ts'

/**
 * 04의 9.2절 모듈 ID. `filler`는 채움 돌, `fallenBell`은 곁종이 떨어져 깨진 꼴,
 * `ashDrift`는 재 더미다. 이 셋은 모듈의 수에 세지 않는다. 문은 틀과 문짝과 창살로 나눠 놓는다.
 * 문짝과 창살은 움직이므로 막지 않고, 닫힌 문은 `gates`의 충돌체가 막는다
 */
export type StructureKind =
  | 'lancetWall'
  | 'clusteredPillar'
  | 'lancetDoorway'
  | 'sideBellFrame'
  | 'gableRubble'
  | 'hangingChain'
  | 'fallenBell'
  | 'ashDrift'
  | 'filler'
  | 'gateFrame'
  | 'coldLeaf'
  | 'wedgeLeaf'
  | 'gateGrille'
  | 'wedge'
  | 'lamp'
  | 'quenchVat'
  | 'anvil'
  | 'brazier'
  | 'chest'
  | 'rattleRack'
  | 'inscriptionPlate'
  | 'plainWall'
  | 'brokenWallEnd'
  | 'buttress'
  | 'spireTip'
  | 'chimney'
  | 'barredWindow'
  | 'steps'
  | 'railing'
  | 'waterWheel'
  // 굴림바퀴의 터 둘레 물에 선 큰 수차
  | 'greatWheel'
  | 'jetty'
  | 'waterReed'
  | 'deadTree'
  | 'charKiln'
  | 'logPile'
  | 'slagHeap'
  | 'castLadle'
  | 'oilPipe'
  | 'bellowsRib'
  | 'flyingButtress'
  | 'moldFrame'
  | 'bellCradle'
  | 'bellPlate'
  | 'greatBell'
  | 'forgeShed'
  | 'shopStall'
  | 'packCart'
  | 'storeHut'
  | 'firepit'
  | 'bench'
  | 'lanternRope'
  | 'woodFence'
  | 'barrels'
  | 'folkMat'
  | 'armsRack'
  | 'banner'
  | 'cauldronRig'
  | 'cargoHeap'
  | 'feastTable'
  | 'loadWagon'
  // 도전 굴 "깊은 거푸집"과 들판의 사건
  | 'castWall'
  | 'castCurb'
  | 'castPillar'
  | 'castDoorway'
  | 'castShutter'
  | 'meltRun'
  | 'crucible'
  | 'moldRow'
  | 'chainHoist'
  | 'meltVat'
  | 'delveMouth'
  // 가라앉은 거리와 마을의 의뢰판
  | 'houseFront'
  | 'shopFront'
  | 'houseRoof'
  | 'coldFlow'
  | 'flowCurb'
  | 'flowPillar'
  | 'streetLamp'
  | 'streetArch'
  | 'canalEdge'
  | 'streetWell'
  | 'hangingBell'
  | 'belfry'
  | 'streetMouth'
  | 'streetStair'
  | 'questBoard'
  | 'siegeCart'
  // 더미 마을(찌끼벌)
  | 'ladleHouse'
  | 'scrapWall'
  | 'pipeFlare'
  | 'scrapLine'
  // 숯막 마을과 거목의 골짜기
  | 'logHut'
  | 'charHeap'
  | 'fallenGiant'
  | 'giantRoots'
  // 바람막이 마을과 넓힌 능선
  | 'leeHouse'
  | 'leeTent'
  | 'ribScreen'
  | 'snowWall'
  | 'iceFall'
  | 'bellowsTower'
  // 문앞 마을과 폐허가 된 주조 도시(대주조당)
  | 'rampart'
  | 'rampartTower'
  | 'outerGate'
  | 'blastFurnace'
  | 'moldHall'
  | 'guardStatue'
  | 'gantryCrane'
  | 'trebuchet'
  | 'campTent'
  | 'palisade'
  // 걷는 땅에 선 나무(wayTrees.ts). 막는 것은 가는 줄기뿐이고, 그림은 풀과 함께 그린다
  | 'wayTree'

/** 놓인 구조물 하나의 모양. 막는 자리는 `sim/world/collide.ts`의 `collidersOf`가 여기서 구한다 */
export interface Structure {
  kind: StructureKind
  /** 바닥의 가운데 */
  x: number
  z: number
  /** 라디안. 폭이 뻗는 방향. 앞면은 여기서 +90°다 */
  facing: number
  width: number
  height: number
  depth: number
  /** 모델의 상태(render/build/pondMesh.ts의 `states`). 빼면 첫째 상태다 */
  state?: string
  /** 실행 중에 상태가 바뀌는 시설의 이름. `chest:<POI>`처럼 종류를 앞에 적고, 문의 것은 문의 id다 */
  key?: string
}

/** 채움 돌과 재 더미를 뺀 모듈은 크기가 정해져 있다. 폭 × 높이 × 깊이(m) */
const SIZES = {
  lancetWall: [4, 5, 0.6],
  clusteredPillar: [0.9, 4, 0.9],
  lancetDoorway: [3.2, 4.8, 0.8],
  sideBellFrame: [1.8, 3.4, 0.8],
  gableRubble: [3, 0.45, 2],
  hangingChain: [0.3, 4, 0.3],
  fallenBell: [1.9, 1.3, 1.9],
  gateFrame: [5, 5, 0.8],
  coldLeaf: [5, 5, 0.8],
  wedgeLeaf: [5, 5, 0.8],
  gateGrille: [2.5, 3.2, 0.4],
  wedge: [0.9, 1.6, 0.6],
  lamp: [0.5, 3.2, 0.5],
  quenchVat: [1.8, 1, 1.8],
  anvil: [1.6, 1, 0.8],
  brazier: [0.8, 1.1, 0.8],
  chest: [1.1, 0.7, 0.7],
  rattleRack: [2.4, 1.9, 0.5],
  inscriptionPlate: [1, 1.4, 0.2],
  plainWall: [4, 4, 0.6],
  brokenWallEnd: [2, 3.5, 0.6],
  buttress: [0.9, 4.5, 1.8],
  spireTip: [1, 3.2, 1],
  chimney: [1.8, 7, 1.8],
  barredWindow: [0.9, 2.8, 0.2],
  steps: [3, 0.9, 1.8],
  railing: [3, 1, 0.3],
  waterWheel: [6, 6, 1],
  greatWheel: [11, 11, 1.8],
  jetty: [2, 0.6, 4],
  waterReed: [0.8, 1.2, 0.8],
  deadTree: [0.6, 6, 0.6],
  charKiln: [4, 3.2, 4],
  logPile: [2.4, 1.2, 1.2],
  slagHeap: [3.2, 1.7, 3.2],
  castLadle: [7, 3.6, 7],
  oilPipe: [4, 1.5, 1.5],
  bellowsRib: [0.8, 5, 2.6],
  flyingButtress: [0.7, 6, 5],
  moldFrame: [3, 2, 1.2],
  bellCradle: [4, 3, 2],
  bellPlate: [1.6, 2.2, 0.3],
  greatBell: [9, 10, 9],
  forgeShed: [5.6, 3.8, 2.4],
  shopStall: [3.2, 2.4, 1.4],
  packCart: [2.6, 1.8, 1.5],
  storeHut: [3.2, 2, 1.6],
  firepit: [1.3, 1.4, 1.3],
  bench: [2, 0.5, 0.5],
  lanternRope: [6, 3.1, 0.4],
  woodFence: [3, 1, 0.24],
  barrels: [1.6, 1, 1.2],
  folkMat: [0.7, 1.7, 0.7],
  armsRack: [3, 2.3, 1.1],
  banner: [0.7, 4.8, 0.7],
  cauldronRig: [2.2, 2.6, 2.2],
  cargoHeap: [3.2, 2.3, 2],
  feastTable: [3.4, 2, 2],
  loadWagon: [4, 2.4, 1.9],
  castWall: [4, 3.8, 0.8],
  castCurb: [4, 0.9, 0.7],
  castPillar: [1.4, 4.4, 1.4],
  castDoorway: [5, 4.4, 0.9],
  castShutter: [3.8, 3.2, 0.3],
  meltRun: [4, 0.24, 1.4],
  crucible: [2.4, 2.6, 2.4],
  moldRow: [3, 1.3, 1.4],
  chainHoist: [3, 4.6, 0.5],
  meltVat: [5, 0.8, 5],
  delveMouth: [6, 4.6, 3],
  siegeCart: [3.2, 2.2, 1.8],
  houseFront: [6, 5.4, 1.2],
  shopFront: [6, 4.8, 1.8],
  houseRoof: [6, 1.3, 3],
  coldFlow: [5, 1.3, 3.6],
  flowCurb: [4, 0.7, 0.9],
  flowPillar: [1.8, 6, 1.8],
  streetLamp: [0.7, 3.6, 0.7],
  streetArch: [5, 4.8, 1],
  canalEdge: [4, 0.3, 0.6],
  streetWell: [2.4, 1.6, 2.4],
  hangingBell: [3.6, 4.8, 1],
  belfry: [9, 9, 3],
  streetMouth: [6, 4.8, 3],
  streetStair: [5, 4.6, 2.4],
  questBoard: [3, 2.8, 0.7],
  logHut: [5, 3.6, 4],
  charHeap: [2.8, 1.2, 2.2],
  fallenGiant: [12, 2.8, 3],
  giantRoots: [6, 4.4, 2.2],
  wayTree: [0.5, 5, 0.5],
  rampart: [6, 6.4, 3],
  rampartTower: [6, 9.6, 6],
  outerGate: [13, 9, 3.4],
  blastFurnace: [7, 10, 7],
  moldHall: [9, 7.2, 2.4],
  guardStatue: [2, 5.6, 2],
  gantryCrane: [14, 8.4, 2],
  trebuchet: [4.6, 5.6, 2.6],
  campTent: [4.2, 2.7, 3.2],
  palisade: [4, 1.7, 0.9],
  leeHouse: [4.6, 3, 3.2],
  leeTent: [3.6, 2.7, 3],
  ribScreen: [5, 3.6, 1.1],
  snowWall: [4, 1.15, 0.9],
  iceFall: [2.6, 3, 1],
  bellowsTower: [7, 9, 7],
  ladleHouse: [6, 4.6, 4.4],
  scrapWall: [4, 2.2, 0.5],
  pipeFlare: [1.4, 2.6, 1.4],
  scrapLine: [6, 3.2, 0.4],
} as const

export function moduleAt(kind: keyof typeof SIZES, at: Readonly<Vec2>, facing: number): Structure {
  const [width, height, depth] = SIZES[kind]
  return { kind, x: at.x, z: at.z, facing, width, height, depth }
}

export const ashAt = (at: Readonly<Vec2>, size: number, facing: number): Structure => ({
  kind: 'ashDrift',
  x: at.x,
  z: at.z,
  facing,
  width: size,
  height: 0.7 + 0.3 * size,
  depth: size * 0.8,
})
