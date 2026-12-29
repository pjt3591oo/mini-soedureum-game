// 더미 마을. 찌끼를 뒤져 사는 사람들이 뒤집힌 쇳물 바가지를 지붕으로 이고 산다. 새는 관에 불을 붙여 등으로 쓴다.
// 자리는 화면의 가로(`right`)와 세로(`up`)로 적는다(m). 가운데는 곁종이고, 길은 종의 아래쪽을 왼쪽에서 오른쪽으로 지난다.
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { FACE_CAMERA, sideBell } from '../pondPlaces.ts'
import { moduleAt, type Structure } from '../structures.ts'
import type { StageVillage } from './stageMap.ts'

export const HEAP_BELL: Readonly<Vec2> = { x: 170, z: 698 }

const spot = (right: number, up: number): Vec2 => ({
  x: HEAP_BELL.x + (right + up) * Math.SQRT1_2,
  z: HEAP_BELL.z + (right - up) * Math.SQRT1_2,
})
/** `turn`은 앞면이 카메라를 보는 데서 돌린 각도(도)다 */
const put = (
  kind: Parameters<typeof moduleAt>[0],
  right: number,
  up: number,
  turn = 0,
  state?: string,
): Structure => ({
  ...moduleAt(kind, spot(right, up), FACE_CAMERA + toRadians(turn)),
  ...(state && { state }),
})

const CAMERA = toRadians(135)
const BOARD = { ...spot(8, 13.2), facing: FACE_CAMERA, radius: 1.5 }

export const HEAP_TOWN: StageVillage = {
  ...{ bell: 'poi.heapTownBell', at: HEAP_BELL, near: 17, far: 38 },
  folk: [
    { id: 'npc.heapElder', ...spot(-4, 6.4), facing: CAMERA },
    { id: 'npc.heapSmith', ...spot(-13.6, 8.6), facing: CAMERA },
    { id: 'npc.heapGrocer', ...spot(0.9, 13), facing: CAMERA },
    { id: 'npc.heapKeeper', ...spot(15.4, 9), facing: CAMERA },
    { id: 'npc.peddler', ...spot(9.4, 3.2), facing: CAMERA },
  ],
  board: BOARD,
  paths: [
    { points: [spot(-30, -30), spot(-10, -17.5), spot(4, -6.5), spot(24, -1.5)], width: 4 },
    { points: [spot(-6, -13), spot(-1.6, -3), spot(-0.6, 5), spot(0.6, 12.4)], width: 3 },
    { points: [spot(-0.8, 4), spot(-7, 5), spot(-13.6, 7.6)], width: 2.4 },
    { points: [spot(0.4, 6), spot(8, 7), spot(15.4, 8)], width: 2.4 },
  ],
}

/** 마을의 뒤와 옆을 두른 쇠판 담. 군데군데 찌끼 더미가 담을 대신한다 */
const FENCE: readonly Structure[] = Array.from({ length: 19 }, (_, i) => {
  const angle = toRadians(8 + i * 9.4)
  const [right, up] = [30 * Math.cos(angle), 9 + 25 * Math.sin(angle)]
  // 담을 따라 눕힌다. 화면에서 위로 가는 것이 월드에서는 시계 반대쪽이다
  const turn = -Math.atan2(25 * Math.cos(angle), -30 * Math.sin(angle)) * (180 / Math.PI)
  return i % 4 === 2 ? put('slagHeap', right, up, i * 40) : put('scrapWall', right, up, turn + 180)
})

export const HEAP_STRUCTURES: readonly Structure[] = [
  sideBell(HEAP_BELL.x, HEAP_BELL.z),
  ...HEAP_TOWN.folk.map(({ x, z }) => moduleAt('folkMat', { x, z }, FACE_CAMERA)),
  // 대장간. 쇠붙이가 옆의 모루에 대고 두드린다
  put('ladleHouse', -15, 13.4, 4, 'smith'),
  put('anvil', -17.2, 8.8, 20),
  put('barrels', -20.4, 11.2, 30),
  // 가게와 창고
  put('ladleHouse', 0.6, 17.4, 0, 'shop'),
  put('ladleHouse', 15.8, 13.8, -5, 'store'),
  put('chest', 18.4, 9.4, -14),
  put('questBoard', 8, 13.2),
  // 보따리장수의 수레
  put('packCart', 9.8, 6, 6),
  // 어른의 불가
  put('firepit', -7, 7.4),
  put('bench', -8.6, 9.2, -10),
  put('bench', -9.6, 6.6, 78),
  // 사는 집
  put('ladleHouse', -25, 5, 14, 'home'),
  put('ladleHouse', -10, 26, 6, 'home'),
  put('ladleHouse', 9.6, 26.6, -8, 'home'),
  put('ladleHouse', 25.4, 12.6, -14, 'home'),
  // 줄에 건 쇠붙이
  put('scrapLine', -6.6, 13.6, 4),
  put('scrapLine', 20.4, 4.4, -28),
  put('scrapLine', -17, -1.4, 24),
  put('scrapLine', 0, 24.4, 0),
  // 새는 관에 붙은 기름 불
  put('pipeFlare', -20.8, 6.2),
  put('pipeFlare', 20.6, 8.2),
  put('pipeFlare', -10.4, -8.8),
  put('pipeFlare', 13, -11),
  put('pipeFlare', -3.4, 21.6),
  // 아직 뜯지 않은 바가지와 골라 놓은 짐
  put('castLadle', -28, -7.4, 30),
  put('oilPipe', -20.4, -10.4, 34),
  put('cargoHeap', -18.6, -6.4, 12),
  put('cauldronRig', 4.6, 22.2),
  put('slagHeap', -5.4, 29, 60),
  put('slagHeap', 19, 21.4, 10),
  put('slagHeap', -20.4, 21, 130),
  put('barrels', 20.4, 15.6, -20),
  put('logPile', 3.6, 28.6, 12),
  put('slagHeap', 4.4, -16.4, 80),
  put('oilPipe', 9.4, -14.6, -12),
  put('scrapWall', 17.6, -11.4, -14),
  ...FENCE,
]
