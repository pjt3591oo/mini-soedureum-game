// 물목 마을의 사람들. 자리는 그래픽 담당이 다듬고, 그리는 쪽과 말을 거는 쪽이 함께 읽는다.

import type { NpcId, PoiId } from '../shared/ids.ts'
import { toRadians } from '../shared/math.ts'

export type NpcService = 'talk' | 'smith' | 'grocer' | 'peddler' | 'keeper'
export interface NpcDef {
  id: NpcId
  service: NpcService
  x: number
  z: number
  /** 서서 보는 쪽(라디안). 135도가 카메라 쪽이다 */
  facing: number
}

export const VILLAGE_BELL: PoiId = 'poi.sluiceBell'
const CAMERA = toRadians(135)

export const NPCS: readonly NpcDef[] = [
  { id: 'npc.guide', service: 'talk', x: 336.3, z: 938.5, facing: CAMERA },
  { id: 'npc.elder', service: 'talk', x: 379, z: 873, facing: CAMERA },
  { id: 'npc.smith', service: 'smith', x: 368, z: 870, facing: CAMERA },
  { id: 'npc.grocer', service: 'grocer', x: 384.3, z: 881.9, facing: CAMERA },
  { id: 'npc.peddler', service: 'peddler', x: 367.3, z: 884.5, facing: CAMERA },
  { id: 'npc.keeper', service: 'keeper', x: 362, z: 877, facing: CAMERA },
]
