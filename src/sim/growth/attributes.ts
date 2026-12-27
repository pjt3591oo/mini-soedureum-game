// 능력치 점수를 나눈다(spec/growth.md의 1절). 남은 점수는 적지 않고 레벨에서 쓴 것을 뺀다.
import { SUGGESTED_TURNS } from '../../data/attributes.ts'
import { ATTRIBUTE_IDS, type AttributeId } from '../../shared/growthIds.ts'
import { attributeCapAt, attributePointsAt } from '../../shared/growthLimits.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { type GrowthState, noAttributes } from './state.ts'

type Points = Record<AttributeId, number>

export const attributePointsLeft = (
  level: number,
  { attributes }: DeepReadonly<Pick<GrowthState, 'attributes'>>,
): number => attributePointsAt(level) - ATTRIBUTE_IDS.reduce((sum, id) => sum + attributes[id], 0)

/** 그 레벨에 권하는 몫. 레벨마다 완력 1, 맷집 1, 나머지 하나는 차례로 돈다 */
export function suggestedAt(level: number): Points {
  const points = noAttributes()
  for (let at = 2; at <= level; at++) {
    points['attribute.might'] += 1
    points['attribute.grit'] += 1
    points[SUGGESTED_TURNS[(at - 2) % SUGGESTED_TURNS.length]] += 1
  }
  return points
}

/** 남은 점수를 권하는 몫에서 가장 모자란 것부터 채운다. 모두 찼으면 완력과 맷집을 상한까지 올린다 */
export function spendSuggested(level: number, now: Readonly<Points>): Points {
  const points = { ...now }
  const goal = suggestedAt(level)
  const cap = attributeCapAt(level)
  const lacking = (id: AttributeId) => Math.min(goal[id], cap) - points[id]
  for (let left = attributePointsLeft(level, { attributes: now }); left > 0; left--) {
    const wanted = ATTRIBUTE_IDS.reduce((best, id) => (lacking(id) > lacking(best) ? id : best))
    const next = lacking(wanted) > 0 ? wanted : ATTRIBUTE_IDS.find((id) => points[id] < cap)
    if (!next) break
    points[next] += 1
  }
  return points
}
