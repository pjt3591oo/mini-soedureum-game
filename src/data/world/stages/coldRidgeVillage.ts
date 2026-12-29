// 바람막이 마을(02의 4.4절). 벼랑 아래 움푹한 자리에 낮은 돌집과 가죽 천막이 모였고, 뜯어 온 풀무 갈비에 가죽을
// 메워 북쪽의 바람을 막는다. 카메라가 남서쪽에서 보므로 집은 북쪽과 동쪽에 서고 남쪽은 허리 높이의 돌담뿐이다.
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { sideBell } from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import { LEE_TOWN } from './coldRidgeTerrain.ts'
import type { FolkSpot, StageVillage } from './stageMap.ts'

const CAMERA = toRadians(135)
const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, degrees = 45): Structure =>
  moduleAt(kind, { x, z }, toRadians(degrees))
const path = (width: number, ...points: (readonly [x: number, z: number])[]) => ({
  width,
  points: points.map(([x, z]): Vec2 => ({ x, z })),
})

export const LEE_BELL: Readonly<Vec2> = { x: 475, z: 873 }

const FOLK: readonly FolkSpot[] = [
  { id: 'npc.leeElder', x: 470.6, z: 861.8, facing: CAMERA },
  { id: 'npc.leeSmith', x: 461, z: 858.8, facing: CAMERA },
  { id: 'npc.leeGrocer', x: 493.7, z: 859.5, facing: CAMERA },
  { id: 'npc.leeKeeper', x: 480.4, z: 856.6, facing: CAMERA },
  { id: 'npc.peddler', x: 488.6, z: 885.4, facing: CAMERA },
]
const BOARD = { x: 487, z: 861.5, facing: toRadians(38), radius: 1 }

export const LEE_VILLAGE: StageVillage = {
  ...{ bell: 'poi.leeTownBell', at: LEE_TOWN, near: 18, far: 40 },
  ...{ folk: FOLK, board: BOARD },
  paths: [
    path(3.4, [470, 897], [472, 886], [472, 877], [478, 868], [486, 865], [494, 862.5]),
    path(2.6, [474, 871], [468, 865], [461, 861]),
    path(2.4, [478, 867], [480, 860]),
    path(2.4, [472, 882], [458, 881], [445, 880]),
    path(2.4, [476, 878], [488, 880], [499, 881]),
  ],
}

export const LEE_STRUCTURES: readonly Structure[] = [
  sideBell(LEE_BELL.x, LEE_BELL.z),
  ...FOLK.map(({ x, z }) => put('folkMat', x, z)),
  put('questBoard', BOARD.x, BOARD.z, 38),
  // ── 북쪽 줄: 돌집, 대장간, 촌장의 집, 창고 ──
  put('leeHouse', 451, 865, 22),
  put('forgeShed', 462, 855.4, 20),
  put('anvil', 458.6, 859, 100),
  put('barrels', 465.6, 857.6, 20),
  put('leeHouse', 471, 850.6, 8),
  put('storeHut', 481.4, 853.4, 28),
  put('chest', 484.4, 854.4, 40),
  // ── 동쪽 줄: 가게와 천막 ──
  put('shopStall', 495, 858.2, 50),
  put('barrels', 497.4, 860.6, 45),
  put('leeHouse', 504.6, 863.4, 62),
  put('leeTent', 506, 871.6, 76),
  put('leeTent', 501.4, 877.6, 70),
  // ── 서쪽: 천막과 부린 짐 ──
  put('leeTent', 440.6, 873.4, 14),
  put('leeTent', 445.6, 870.4, 24),
  put('cargoHeap', 441.6, 882.4, 70),
  put('logPile', 456.2, 862.6, 20),
  put('logPile', 446.6, 885, 8),
  // ── 가림막. 풀무 갈비가 집들의 뒤에서 앞으로 휜다 ──
  put('ribScreen', 443.6, 866.2, 6),
  put('ribScreen', 466, 848.9, 4),
  put('ribScreen', 477.2, 848.6, 10),
  put('ribScreen', 488.8, 852.4, 34),
  put('ribScreen', 500.4, 856.6, 52),
  put('ribScreen', 510.2, 867.6, 80),
  // 벼랑을 받친 버팀벽
  put('buttress', 456.8, 853.2, 24),
  put('buttress', 483.8, 849.4, 24),
  put('buttress', 495.4, 851.8, 42),
  // ── 모이는 자리. 화덕과 긴 의자, 솥 ──
  put('firepit', 473, 863.4),
  put('bench', 475.2, 862, 60),
  put('bench', 473, 860.6, 4),
  put('cauldronRig', 465.4, 869.6),
  put('feastTable', 482.4, 880, 8),
  put('packCart', 486, 883.8, 40),
  put('lanternRope', 478.4, 861.4, 20),
  put('lanternRope', 460.4, 866.4, 14),
  put('lanternRope', 494.6, 869.4, 58),
  put('lanternRope', 459, 878.6, -4),
  put('banner', 468, 855.4),
  put('banner', 498.4, 866.6),
  put('banner', 450.4, 871),
  // ── 남쪽 돌담. 길이 드는 세 곳이 트였다 ──
  put('snowWall', 443.6, 889, 24),
  put('snowWall', 458.6, 889.4, -4),
  put('snowWall', 462.8, 889.6, 6),
  put('snowWall', 480.4, 889, 0),
  put('snowWall', 495.6, 885.4, -18),
  put('snowWall', 499.6, 883.8, -24),
  put('snowWall', 435.8, 877.4, 92),
  ashAt({ x: 463.4, z: 860.4 }, 1.3, 0.5),
]
