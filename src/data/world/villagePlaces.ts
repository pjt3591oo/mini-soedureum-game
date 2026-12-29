// 물목 마을의 가게와 살림(02의 3.1절, 04의 9.4절). 종 둘레의 빈터(x 358~390, z 866~888)에 둔다.
// 카메라가 남서쪽에서 보므로 가게는 빈터의 북쪽과 동쪽 가장자리에 서고 앞이 카메라를 본다.
// 큰 살림은 종에서 3 m, 사람에서 2.5 m, 길의 가운데에서 2 m 넘게 뗀다(tools/checks/village.test.ts).
// 큰길에서 종으로 드는 길(x 376 동쪽의 z 876~879)에도 막는 것을 두지 않는다. 할 일의 화살표가 이리로 이끈다.

import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { mouthsIn } from '../delve.ts'
import { QUEST_BOARD } from '../quests.ts'
import { moduleAt, type Structure } from './structures.ts'
import { POND_FOLK } from './villageFolk.ts'

/** 앞면이 카메라를 보게 놓은 모듈의 폭 방향 */
const FACE_CAMERA = toRadians(45)
const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, degrees = 45): Structure =>
  moduleAt(kind, { x, z }, toRadians(degrees))

/** 사람이 선 깔개. 밟고 지난다 */
const MATS = POND_FOLK.map(({ x, z }) => moduleAt('folkMat', { x, z }, FACE_CAMERA))

export const VILLAGE_STRUCTURES: readonly Structure[] = [
  ...MATS,
  // 대장간. 무쇠가 옆의 모루에 대고 두드린다
  put('forgeShed', 370, 867.7),
  put('anvil', 367, 869.6, 105),
  put('barrels', 373.3, 871, 45),
  put('logPile', 366, 866.4, 20),
  // 잡화 좌판
  put('shopStall', 385.4, 880.8),
  put('barrels', 387.2, 882.6, 45),
  // 보관지기의 창고
  put('storeHut', 363.9, 874.4),
  put('chest', 361, 874.6, 60),
  // 북쪽 언덕 밑의 깊은 거푸집
  ...mouthsIn('region.pondVillage'),
  // 보따리장수의 수레
  put('packCart', 364.9, 882.6, 40),
  // 촌장의 불가
  put('firepit', 380.7, 874.7),
  put('bench', 382.1, 873.3),
  put('bench', 379.9, 871.7, 20),
  // 의뢰판. 빈터의 북쪽, 깊은 거푸집으로 가는 길목이다. 못골의 큰길에서 7 m 넘게 뗀다
  moduleAt('questBoard', QUEST_BOARD, QUEST_BOARD.facing),
  // 줄에 건 등. 빈터의 북쪽과 동쪽 가장자리를 두른다
  put('lanternRope', 376.6, 868.2, 22),
  put('lanternRope', 382.6, 871.6, 63),
  // 종 둘레의 큰 살림. 멀리서도 북적여 보이게 한다. 북쪽에는 벼린 무기와 큰 솥, 남쪽 물가에는 부린 짐과 상이 선다
  put('armsRack', 372.7, 873.3),
  put('banner', 373.8, 875.5),
  put('cauldronRig', 375.4, 871),
  put('banner', 366.75, 875.9),
  put('banner', 377.9, 883.9),
  put('cargoHeap', 372.6, 886.1, 12),
  put('feastTable', 376.2, 886, 4),
  put('loadWagon', 381.8, 886.3, 10),
  put('cargoHeap', 387.65, 886.7, 30),
  // 물가의 울타리
  put('woodFence', 357.6, 877.8, 84),
  put('woodFence', 357.7, 881, 94),
  put('woodFence', 360.8, 886.4, 40),
  put('woodFence', 371.6, 888.4, 4),
  put('woodFence', 374.9, 888.3, -8),
]

/** 돌을 깐 길. 큰길에서 종을 지나 가게마다 닿는다. 그림뿐이고 걷는 데는 영향이 없다 */
export const VILLAGE_PATHS: readonly { points: readonly Vec2[]; width: number }[] = [
  path(3.4, [388, 881], [380, 880.5], [374, 881.5], [366, 879.5], [361, 878.5]),
  path(2.4, [376, 879], [382, 877.6], [387.5, 875], [390, 870]),
  path(2.4, [371.5, 879], [369, 874.5], [368.2, 870.5]),
  path(2, [370.5, 881.5], [368, 884]),
]
function path(width: number, ...points: (readonly [x: number, z: number])[]) {
  return { width, points: points.map(([x, z]): Vec2 => ({ x, z })) }
}
