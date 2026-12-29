// 문앞 마을. 바깥 성문 밑에 진을 친 마지막 사람들의 진지다. 화톳불을 가운데 두고 천막이 북쪽과 서쪽을, 투석기가
// 성벽 쪽을 두른다. 카메라가 남서쪽에서 보므로 큰 것은 북쪽과 동쪽에만 세운다. 길은 남쪽을 지나 성문으로 간다.
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { FACE_CAMERA, sideBell, TO_CAMERA } from '../pondPlaces.ts'
import { moduleAt, type Structure } from '../structures.ts'
import { GATE_TOWN } from './greatFoundryTerrain.ts'
import type { StageVillage } from './stageMap.ts'

const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, degrees = 45): Structure =>
  moduleAt(kind, { x, z }, toRadians(degrees))
const path = (width: number, ...points: (readonly [x: number, z: number])[]) => ({
  ...{ width, points: points.map(([x, z]): Vec2 => ({ x, z })) },
})

export const TOWN_BELL_AT: Readonly<Vec2> = { x: 167, z: 298 }

export const FOUNDRY_VILLAGE: StageVillage = {
  bell: 'poi.gateTownBell',
  at: GATE_TOWN,
  ...{ near: 15, far: 34 },
  folk: [
    { id: 'npc.gateElder', x: 175.6, z: 303.4, facing: TO_CAMERA },
    { id: 'npc.gateSmith', x: 158, z: 283.3, facing: TO_CAMERA },
    { id: 'npc.gateGrocer', x: 185.9, z: 295.1, facing: TO_CAMERA },
    { id: 'npc.gateKeeper', x: 171.1, z: 283.6, facing: TO_CAMERA },
    { id: 'npc.peddler', x: 151.4, z: 295.9, facing: TO_CAMERA },
  ],
  board: { x: 178.5, z: 292.5, facing: FACE_CAMERA, radius: 1 },
  paths: [
    path(4, [138, 290], [150, 303], [166, 311], [186, 314], [214, 324], [238, 331], [262, 338]),
    path(3.4, [156, 306], [163, 299], [172, 300], [180, 311]),
    path(2.6, [163, 299], [160, 291], [158.5, 285.5]),
    path(2.4, [165, 296], [170, 290], [171, 285.5]),
    path(2.4, [172, 300], [179, 297.5], [185, 296.5]),
    path(2, [160, 299], [152.5, 297]),
  ],
}

export const TOWN_STRUCTURES: readonly Structure[] = [
  ...FOUNDRY_VILLAGE.folk.map(({ x, z }) => moduleAt('folkMat', { x, z }, FACE_CAMERA)),
  sideBell(TOWN_BELL_AT.x, TOWN_BELL_AT.z),
  moduleAt('questBoard', FOUNDRY_VILLAGE.board, FACE_CAMERA),
  // 가운데의 큰 화톳불과 장수의 상
  put('firepit', 177.8, 304.6),
  put('bench', 179.6, 302.8),
  put('bench', 180, 306.8, 100),
  put('banner', 174, 300.8),
  // 대장간
  put('forgeShed', 160, 281),
  put('anvil', 157, 282.9, 105),
  put('barrels', 163.5, 284.4),
  put('armsRack', 153.4, 285),
  put('logPile', 155.6, 279.9, 20),
  // 창고
  put('storeHut', 173, 281),
  put('chest', 170.1, 281.2, 60),
  put('cargoHeap', 177.6, 283.6, 40),
  // 잡화 좌판
  put('shopStall', 187, 294),
  put('barrels', 188.8, 295.8),
  put('cauldronRig', 183, 289),
  // 보따리장수의 수레
  put('packCart', 149, 294, 40),
  // 천막. 북쪽과 서쪽의 가장자리에 둘러섰다
  put('campTent', 146.5, 285.5, 35),
  put('campTent', 166.5, 274.6, 20),
  put('campTent', 181, 277.6, 40),
  put('campTent', 189.4, 285.6, 60),
  put('campTent', 134.5, 303, 100),
  // 성벽을 겨눈 투석기와 그 돌
  put('trebuchet', 195, 303.6, 15),
  put('trebuchet', 209, 303, 15),
  put('siegeCart', 202, 308.6, 20),
  // 짐과 상
  put('feastTable', 158, 290.6, 4),
  put('loadWagon', 146, 310.4, 40),
  put('cargoHeap', 152.6, 316, 30),
  put('siegeCart', 172, 319.6, 12),
  put('armsRack', 186.4, 303.2),
  // 방벽. 성문 쪽과 남쪽 비탈을 두 겹으로 막는다
  put('palisade', 137, 307.6, 70),
  put('palisade', 141, 314.4, 45),
  put('palisade', 146.6, 319.4, 35),
  put('palisade', 156.6, 325.6, 20),
  put('palisade', 177.6, 325.4, -14),
  put('palisade', 184, 322.6, -30),
  put('palisade', 203, 330, 10),
  put('palisade', 208.6, 314.4, 24),
  // 깃발과 등
  put('banner', 163.4, 296.4),
  put('banner', 170.8, 295.6),
  put('banner', 153.4, 290.6),
  put('banner', 190.6, 308.4),
  put('banner', 200.4, 315.4),
  put('lanternRope', 165.4, 279.4, 22),
  put('lanternRope', 184, 283.6, 50),
  put('lanternRope', 152.4, 288.4, 8),
  put('brazier', 160.6, 303),
  put('brazier', 193.4, 311.6),
  put('brazier', 216.6, 318.4),
  put('brazier', 213.4, 331),
]
