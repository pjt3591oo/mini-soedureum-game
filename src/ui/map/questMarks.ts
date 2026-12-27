// 지도에 찍을 맡은 일의 자리. 지도 탭과 작은 지도가 함께 쓴다. 거리의 좌표는 골짜기와 겹치므로 지금 선 땅의 것만 준다. DOM을 모른다.
import { STREET_REGION } from '../../shared/street.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { RunView } from '../../sim/view.ts'
import { titleOf } from '../quests/questText.ts'

export interface QuestMark extends Vec2 {
  kind: 'bounty' | 'quest' | 'favor'
  /** 현상범이 서는 자리의 반경(m). 나머지는 0이다 */
  radius: number
  title: string
  key: string
}
type Marked = {
  region: string | null
  mark: Readonly<Vec2 & { radius?: number }> | null
}

/** 지금 선 땅에서 갈 자리. 거리의 일이면 골짜기에서는 입구를 가리킨다 */
export function spotNow(
  run: Pick<RunView, 'street' | 'streetLog'>,
  { region, mark }: Marked,
): Readonly<Vec2 & { radius?: number }> | null {
  const isStreet = region === STREET_REGION
  if (run.street) return isStreet ? mark : null
  return isStreet ? (run.streetLog?.open ? run.streetLog.gate : null) : mark
}

export function questMarks(run: RunView): QuestMark[] {
  const { quests } = run
  if (!quests || run.delve) return []
  const cells = quests.cells.flatMap((cell): QuestMark[] => {
    const at = cell.stage === 'taken' ? spotNow(run, cell) : null
    if (!at) return []
    const isBounty = cell.kind === 'bounty'
    return [
      {
        ...{ x: at.x, z: at.z, key: `q${cell.no}`, title: titleOf(cell) },
        kind: isBounty ? 'bounty' : 'quest',
        radius: isBounty ? (at.radius ?? 0) : 0,
      },
    ]
  })
  const favors = quests.favors.flatMap((favor): QuestMark[] => {
    const isOn = favor.stage === 'taken' || favor.stage === 'ready'
    const at = isOn ? spotNow(run, favor) : null
    if (!at) return []
    const isBounty = favor.kind === 'bounty' && favor.stage === 'taken'
    return [
      {
        ...{ x: at.x, z: at.z, key: favor.favor, title: titleOf(favor) },
        kind: isBounty ? 'bounty' : 'favor',
        radius: isBounty ? (at.radius ?? 0) : 0,
      },
    ]
  })
  return [...cells, ...favors]
}
