// 등불 마을(02의 3.1절). 지붕이 내려앉은 성당의 둥근 후진 안에 사람들이 모여 산다. 화면 위쪽에는 남은 창벽이 두르고,
// 옛 거리의 가게 앞면을 뜯어다 대장간과 가게로 고쳐 썼다. 벽과 기둥 사이에 등을 줄줄이 걸었고 살림은 길에 나와 있다.
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { at, FACE_CAMERA, pillar, sideBell, stump, TO_CAMERA } from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import type { FolkSpot, StageVillage } from './stageMap.ts'
import { LAMP_TOWN } from './sunkenStreetTerrain.ts'

export const LAMP_BELL: Readonly<Vec2> = at(237, 748)
const BOARD = { x: 230.5, z: 725.5, facing: FACE_CAMERA, radius: 1 } as const

const FOLK: readonly FolkSpot[] = [
  { id: 'npc.lampElder', x: 225.6, z: 741.9, facing: TO_CAMERA },
  { id: 'npc.lampSmith', x: 212.2, z: 734.6, facing: TO_CAMERA },
  { id: 'npc.lampGrocer', x: 253.3, z: 749.7, facing: TO_CAMERA },
  { id: 'npc.lampKeeper', x: 208.6, z: 747.4, facing: TO_CAMERA },
  { id: 'npc.peddler', x: 222.6, z: 768.4, facing: TO_CAMERA },
]

const put = (
  kind: Parameters<typeof moduleAt>[0],
  x: number,
  z: number,
  degrees = 45,
  state?: string,
): Structure => ({
  ...moduleAt(kind, at(x, z), toRadians(degrees)),
  ...(state && { state }),
})

/** 성당의 남은 벽. 골목으로 나가는 북동쪽과 화면 아래쪽은 트였다. 벽 뒤를 공중 버팀이 받친다 */
function apse(): Structure[] {
  const walls: Structure[] = []
  const STEP = 7.5
  for (let i = 0; i < 28; i++) {
    const degrees = -168 + i * STEP
    // 성문 쪽 골목
    if (Math.abs(degrees + 57) < 25) continue
    const angle = toRadians(degrees)
    const spot = (away: number) =>
      at(LAMP_TOWN.x + away * Math.cos(angle), LAMP_TOWN.z + away * Math.sin(angle))
    const kind = i % 5 === 3 ? 'plainWall' : i % 7 === 5 ? 'brokenWallEnd' : 'lancetWall'
    // 앞면(+90°)이 가운데를 본다
    walls.push(moduleAt(kind, spot(31.7), angle + Math.PI / 2))
    if (i % 3 === 0) walls.push(moduleAt('buttress', spot(33.2), angle - Math.PI / 2))
  }
  return walls
}

export const LAMP_TOWN_BUILT: readonly Structure[] = [
  sideBell(LAMP_BELL.x, LAMP_BELL.z),
  ...FOLK.map(({ x, z }) => moduleAt('folkMat', { x, z }, FACE_CAMERA)),
  ...apse(),
  // 회랑의 기둥. 지붕은 없고 등만 걸렸다
  pillar(219.5, 721.5),
  pillar(237.5, 720),
  pillar(261.5, 735),
  pillar(262, 758),
  pillar(204, 738),
  stump(246, 773, 1),
  stump(257, 766, 0.8),
  stump(228, 775, 0.7),
  // 대장간. 옛 대장장이의 가게 앞면이다
  put('shopFront', 214, 732.4, 45, 'smith'),
  put('anvil', 210.3, 737.2, 105),
  put('brazier', 208.4, 733.9),
  put('barrels', 219.3, 736.3),
  put('logPile', 206.4, 730.9, 20),
  // 가게. 옛 빵집이다
  put('shopFront', 255, 748, 45, 'baker'),
  put('barrels', 258.9, 752.4),
  put('cargoHeap', 251.6, 757.2, 62),
  // 보관지기의 창고
  put('storeHut', 210.5, 744.8),
  put('chest', 205.9, 746.6, 60),
  // 촌장의 불가와 우물
  put('firepit', 227.9, 738.6),
  put('bench', 230, 737),
  put('bench', 226.6, 735.6, 20),
  put('streetWell', 246.5, 763.5, 0),
  // 보따리장수의 수레
  put('packCart', 220.2, 766.5, 40),
  moduleAt('questBoard', BOARD, BOARD.facing),
  // 길에 늘어놓은 살림
  put('cauldronRig', 239.5, 758.5),
  put('feastTable', 236.5, 766.5, 6),
  put('bench', 236, 769, 6),
  put('loadWagon', 206, 754.6, 80),
  put('barrels', 229.8, 770.6, 10),
  put('banner', 243.2, 751.2),
  put('banner', 222.5, 731.5),
  put('banner', 204.8, 761.8),
  put('woodFence', 210.4, 767.6, 48),
  put('woodFence', 251, 770.4, -34),
  put('woodFence', 241.4, 774.6, -14),
  put('cargoHeap', 214.6, 771.2, 40),
  ashAt(at(259.5, 742), 1.3, 0.5),
  // 등불 줄. 큰길을 가로질러 걸었고 그 밑으로 지난다
  put('lanternRope', 245.6, 731.8, 34),
  put('lanternRope', 255.1, 713.8, 27),
  put('lanternRope', 212.5, 760.6, 48),
  put('lanternRope', 205.3, 779.2, 55),
  put('lanternRope', 249.3, 741, 78),
  put('lanternRope', 219, 726.9, 20),
  put('lanternRope', 246.3, 768.7, 62),
  put('lanternRope', 216.4, 752, 96),
]

const path = (width: number, ...points: (readonly [x: number, z: number])[]) => ({
  width,
  points: points.map(([x, z]) => at(x, z)),
})

export const LAMP_TOWN_VILLAGE: StageVillage = {
  ...{ bell: 'poi.lampTownBell', at: LAMP_TOWN, near: 17, far: 38, folk: FOLK, board: BOARD },
  paths: [
    path(5, [186, 786], [212, 762], [232, 748], [246, 730], [262, 700]),
    path(3, [232, 748], [222, 742], [212, 737]),
    path(3, [236, 750], [250, 752]),
    path(2.6, [234, 746], [231, 730]),
    path(2.6, [226, 753], [223, 766]),
  ],
}
