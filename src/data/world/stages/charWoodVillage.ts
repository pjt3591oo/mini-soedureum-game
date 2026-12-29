// 숯막 마을(02의 4.2절). 불이 남은 가마 다섯이 빈터의 북쪽과 동쪽을 두르고, 재를 인 통나무 오두막이 그 앞에 선다.
// 화면 아래쪽에는 숯 더미와 장작과 울타리만 두어 빈터를 가리지 않는다. 큰길이 오른쪽에서 들어 왼쪽으로 난다.
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { sideBell } from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import { KILN_TOWN } from './charWoodTerrain.ts'
import type { FolkSpot, StageVillage } from './stageMap.ts'

const CAMERA = toRadians(135)

/** 화면의 자리: 빈터의 가운데에서 오른쪽으로 `right`, 위로 `up`(m) */
const seen = (right: number, up: number): Vec2 => ({
  x: Math.round((KILN_TOWN.x + (right + up) * Math.SQRT1_2) * 100) / 100,
  z: Math.round((KILN_TOWN.z + (right - up) * Math.SQRT1_2) * 100) / 100,
})
/** `turn`은 카메라를 보는 앞면에서 더 돌린 각도(도) */
const put = (
  kind: Parameters<typeof moduleAt>[0],
  right: number,
  up: number,
  turn = 0,
): Structure => moduleAt(kind, seen(right, up), toRadians(45 + turn))
/** 불이 남은 가마 */
const lit = (right: number, up: number, turn: number): Structure => ({
  ...put('charKiln', right, up, turn),
  state: 'lit',
})
const ash = (right: number, up: number, size: number): Structure =>
  ashAt(seen(right, up), size, right + up)

export const KILN_BELL: Readonly<Vec2> = seen(-1.5, 5.5)

const FOLK: readonly FolkSpot[] = [
  { id: 'npc.kilnElder', ...seen(3.4, 4), facing: CAMERA },
  { id: 'npc.kilnSmith', ...seen(14.4, 4.4), facing: CAMERA },
  { id: 'npc.kilnGrocer', ...seen(-12, 3.6), facing: CAMERA },
  { id: 'npc.kilnKeeper', ...seen(-20.2, 3.4), facing: CAMERA },
  { id: 'npc.peddler', ...seen(12.4, -8.4), facing: CAMERA },
]
const BOARD = { ...seen(-6.6, 7.4), facing: toRadians(45), radius: 1 }

export const KILN_TOWN_STRUCTURES: readonly Structure[] = [
  sideBell(KILN_BELL.x, KILN_BELL.z),
  ...FOLK.map(({ x, z }) => moduleAt('folkMat', { x, z }, toRadians(45))),
  // ── 빙 두른 가마. 아궁이가 빈터의 가운데를 본다 ──
  lit(0, 26, 0),
  lit(-13.5, 23.5, -16),
  lit(13.5, 23.5, 16),
  lit(-25.5, 14.5, -34),
  lit(25.5, 14.5, 34),
  put('chimney', -7, 28),
  put('chimney', 20, 21),
  put('logPile', -6.6, 24.6),
  put('logPile', 6.4, 25, 8),
  put('logPile', -19.6, 18.6, -20),
  put('charHeap', 7.2, 28),
  put('charHeap', -20, 22, -20),
  ash(4, 22, 1.6),
  ash(-9, 20.5, 1.4),
  ash(20, 16.5, 1.6),
  // ── 통나무 오두막 ──
  put('logHut', -9.4, 14.4),
  put('logHut', 5.4, 15.6),
  put('logHut', 23.6, 5.6, 6),
  put('logHut', -28.6, 5.4, -6),
  put('logPile', -4.8, 14),
  put('barrels', 9.2, 14.2),
  put('charHeap', -14.6, 13.4, -10),
  // ── 대장간 ──
  put('forgeShed', 15, 7.6),
  put('anvil', 13, 4.4, 60),
  put('barrels', 18.8, 6.4),
  put('armsRack', 10.2, 9.4),
  // ── 가게와 창고 ──
  put('shopStall', -12, 5.4),
  put('barrels', -9.6, 5.8),
  put('cargoHeap', -15.8, 7.4, 12),
  put('storeHut', -20.4, 6.8),
  put('chest', -22.6, 4.6, 20),
  // ── 촌장의 화덕. 모이는 자리다 ──
  put('firepit', 5.4, 4.8),
  put('cauldronRig', 1.8, 9.2),
  put('bench', 6.2, 7, 0),
  put('bench', 7.8, 4.6, 80),
  put('questBoard', -6.6, 7.4),
  // ── 보따리장수의 수레와 짐 ──
  put('packCart', 9.4, -8.6, -10),
  put('loadWagon', 19.6, -9.8, 14),
  put('feastTable', -13.4, -9.6, 6),
  put('cargoHeap', -21, -8.4, -14),
  // ── 줄에 건 등과 깃발 ──
  put('lanternRope', -4, 11.4, 6),
  put('lanternRope', 19.6, 10.6, -8),
  put('lanternRope', -20.6, 11, 10),
  put('banner', -4.4, 8.8),
  put('banner', 11.4, 6.6),
  put('banner', -24.6, 7.4),
  // ── 화면 아래쪽: 식히는 숯과 장작, 낮은 울타리. 서쪽으로 난 길은 비운다 ──
  put('charHeap', 6.6, -18.6, -6),
  put('charHeap', 11.4, -20.6, 10),
  put('charHeap', 17, -17.4, 18),
  put('charHeap', -19.6, -17.4, -16),
  put('charHeap', -24.6, -13.6, -28),
  put('logPile', 23.4, -13.6, 34),
  put('logPile', 21.4, -16, 34),
  put('logPile', -15.8, -20.4, -14),
  put('woodFence', 8.6, -24, 6),
  put('woodFence', 11.8, -23.6, 8),
  put('woodFence', 15, -22.8, 16),
  put('woodFence', 18, -21.6, 24),
  put('woodFence', -18, -22.6, -18),
  put('woodFence', -21, -21.4, -24),
  put('woodFence', -28, -11.4, -40),
  ash(14, -14.6, 1.5),
  ash(-22, -12, 1.4),
  ash(3, -20, 1.2),
  // 마을의 두 어귀
  put('banner', 30.4, 2.4),
  put('banner', -32.4, 1.6),
]

const path = (width: number, ...points: (readonly [right: number, up: number])[]) => ({
  width,
  points: points.map(([right, up]) => seen(right, up)),
})

export const KILN_VILLAGE: StageVillage = {
  ...{ bell: 'poi.kilnTownBell', at: KILN_TOWN, near: 18, far: 37 },
  ...{ folk: FOLK, board: BOARD },
  paths: [
    path(3.6, [33, -3], [20, -3.4], [8, -1.4], [-6, -1.6], [-20, -2.6], [-34, -4.4]),
    path(2.4, [-1.5, -1.6], [-1.5, 4]),
    path(2.4, [14, -2.4], [14.4, 3.4]),
    path(2.2, [-12, -2], [-12, 3]),
    path(2.2, [-20, -2.6], [-20.2, 2.6]),
    path(2.4, [0, 11], [0.4, 17], [0, 22]),
    path(2.6, [-3, -2], [-5, -12], [-7, -24], [-9, -34]),
    path(2, [10, -2], [12, -7]),
  ],
}
