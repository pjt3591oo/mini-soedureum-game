import type { FieldEventGrade, FieldEventId } from '../../shared/delve.ts'
import type { EntityRef } from '../../shared/types.ts'

/** 벌어진 사건 하나. 저장하지 않는다 */
export interface FieldEventState {
  id: FieldEventId
  /** run은 벌어지는 중, done은 결과를 보이는 중, gone은 남은 적만 거두는 중이다 */
  stage: 'run' | 'done' | 'gone'
  x: number
  z: number
  facing: number
  /** 적의 레벨 */
  level: number
  left: number
  total: number
  kills: number
  grade: FieldEventGrade
  /** 산 적 */
  members: EntityRef[]
  /** 수레의 버팀과 나온 물결. 다른 사건에는 뜻이 없다 */
  health: number
  wave: number
  /** 다음 물결이나 떼까지의 틱 */
  next: number
  /** 도둑이 달아나는 쪽, 지난 틱의 생명, 다시 흘리기까지 */
  flee: { angle: number; health: number; wait: number } | null
}
