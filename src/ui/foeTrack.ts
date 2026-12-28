// 방금 때린 적 하나를 고른다. 위 가운데의 막대가 이것을 따른다(04의 14.2절).
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'

/** 떼를 칠 때 이름이 깜박이지 않게, 때리던 적이 이만큼은 자리를 지킨다(초) */
const HOLD = 0.7
/** 마지막으로 때린 뒤 막대가 남는 시간과, 쓰러진 뒤 빈 막대가 남는 시간(초) */
const LINGER = 4
const FALLEN = 0.6

type Hit = Extract<SimEvent, { type: 'hitLanded' }>

export interface AimedFoe {
  id: Hit['id']
  /** `enemies`의 칸 */
  index: number
  health01: number
}

/** 프레임마다 부른다. 띄울 적이 없으면 null이다. 도편수는 제 계기가 있어 고르지 않는다 */
export function createFoeTrack() {
  let held: Pick<Hit, 'id' | 'target'> | null = null
  let hitAt = 0
  let fellAt: number | null = null

  return (view: SimView, events: readonly SimEvent[]): AimedFoe | null => {
    const now = view.time.tick / TICKS_PER_SEC
    const hits = events.filter(
      (event): event is Hit => event.type === 'hitLanded' && !event.id.startsWith('boss.'),
    )
    const isHeld = ({ target }: Hit) =>
      target.index === held?.target.index && target.gen === held.target.gen
    if (hits.some(isHeld)) hitAt = now
    else if (hits.length > 0 && (!held || fellAt !== null || now - hitAt > HOLD)) {
      // 함께 맞았으면 살아남은 쪽을 본다
      held = hits.find(({ lethal }) => !lethal) ?? hits[hits.length - 1]
      hitAt = now
      fellAt = null
    }
    if (!held) return null
    const { index, gen } = held.target
    const enemy = view.enemies[index]
    const alive = enemy?.alive && enemy.gen === gen && enemy.health01 > 0
    if (!alive) fellAt ??= now
    // 시계가 되돌아가면(되살아남, 불러오기) 버린다
    const over = fellAt === null ? now - hitAt > LINGER : now - fellAt > FALLEN
    if (over || now < hitAt) {
      held = null
      fellAt = null
      return null
    }
    return { id: held.id, index, health01: alive ? Math.ceil(enemy.health01 * 100) / 100 : 0 }
  }
}
