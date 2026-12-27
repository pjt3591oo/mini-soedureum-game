// 저장의 선택 칸 `goals`로 옮기고 되읽는다.
import type { GoalsSave } from '../../shared/goals.ts'
import type { DeepReadonly } from '../../shared/types.ts'

/** 깊은 사본 */
export function copyGoals({
  counts,
  done,
  title,
  glow,
  records,
}: DeepReadonly<GoalsSave>): GoalsSave {
  const { floors, echo, spree, delve } = records ?? {}
  return {
    ...(counts && { counts: { ...counts } }),
    ...(done && { done: { ...done } }),
    ...(title && { title }),
    ...(glow && { glow }),
    ...(records && {
      records: {
        ...(floors && { floors: { ...floors } }),
        ...(echo && { echo: echo.map((each) => ({ ...each })) }),
        ...(spree !== undefined && { spree }),
        ...(delve && { delve: { ...delve } }),
      },
    }),
  }
}

/** 빈 칸은 적지 않는다. 적을 것이 하나도 없으면 null이다 */
export function packGoals(goals: DeepReadonly<GoalsSave> | undefined): GoalsSave | null {
  if (!goals) return null
  const { counts, done, records, ...rest } = copyGoals(goals)
  const some = (box: object | undefined) => box && Object.keys(box).length > 0
  const packed: GoalsSave = {
    ...(counts && some(counts) && { counts }),
    ...(done && some(done) && { done }),
    ...rest,
    ...(records && some(records) && { records }),
  }
  return some(packed) ? packed : null
}
