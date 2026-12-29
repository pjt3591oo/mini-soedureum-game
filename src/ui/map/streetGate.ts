// 가라앉은 거리로 내려가는 계단. 거리의 스테이지에만 있고 열린 뒤에만 찍는다.
import { stageHere } from '../../data/world/stages/index.ts'
import type { RunView } from '../../sim/view.ts'

export const streetGateOf = ({ streetLog }: RunView) =>
  streetLog?.open && stageHere().id === 'stage.sunkenStreet' ? streetLog.gate : null
