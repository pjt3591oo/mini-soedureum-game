// 물목 마을 사람들이 선 자리. 첫 스테이지의 지도와 마을의 깔개가 함께 읽는다.
import { toRadians } from '../../shared/math.ts'
import type { FolkSpot } from './stages/stageMap.ts'

const CAMERA = toRadians(135)

export const POND_FOLK: readonly FolkSpot[] = [
  { id: 'npc.guide', x: 336.3, z: 938.5, facing: CAMERA },
  { id: 'npc.elder', x: 379, z: 873, facing: CAMERA },
  { id: 'npc.smith', x: 368, z: 870, facing: CAMERA },
  { id: 'npc.grocer', x: 384.3, z: 881.9, facing: CAMERA },
  { id: 'npc.peddler', x: 367.3, z: 884.5, facing: CAMERA },
  { id: 'npc.keeper', x: 362, z: 877, facing: CAMERA },
]
