// 계기에 띄울 맡은 일을 고른다(04의 14.2절). 의뢰와 부탁을 함께 세고 넷까지만 보인다. DOM을 모른다.
import type { SimView } from '../../sim/view.ts'
import { straightWay } from '../delve/delveNow.ts'
import { spotNow } from '../map/questMarks.ts'
import { say } from '../pondStrings.ko.ts'
import { artIdOf, type Cell, type Favor, titleOf } from './questText.ts'

export interface TrackedLine {
  key: string
  art: string
  text: string
  /** `모은 수/드는 수`. 하나뿐인 일이면 빈 글이다 */
  count: string
  /** `각도:거리`. 갈 곳이 없거나 가까우면 빈 글이다 */
  way: string
  /** quest는 그 자리에서 보상을 고르고, favor는 돌아가 알린다 */
  ready: 'quest' | 'favor' | null
}
export interface QuestNow {
  lines: TrackedLine[]
  /** 다 보이지 못한 수 */
  more: number
}

/** 싸움을 가리지 않게 넷까지 */
export const TRACK_MOST = 4

const countOf = ({ have, need }: { have: number; need: number }) =>
  need > 1 ? say('quest.count', have, need) : ''

/** 맡은 일이 없거나 보일 때가 아니면 null이다. 보스와 싸우는 동안에는 비운다 */
export function questNow({ run, player, boss }: SimView): QuestNow | null {
  const quests = run?.quests
  if (!run || !quests || boss) return null
  // 굴 안에서는 갈 곳이 바깥이라 화살을 두지 않는다. 거리의 일은 골짜기에서 입구를 가리킨다
  const wayOf = (work: Cell | Favor) => {
    const at = run.delve ? null : spotNow(run, work)
    return at ? straightWay(at, player) : ''
  }
  const cells = quests.cells.filter(({ stage }) => stage !== 'offer')
  const favors = quests.favors.filter(({ stage }) => stage === 'taken' || stage === 'ready')
  const ofCell = (cell: Cell): TrackedLine => ({
    ...{ key: `q${cell.no}`, art: artIdOf(cell), text: titleOf(cell) },
    ...{ count: countOf(cell), way: cell.stage === 'ready' ? '' : wayOf(cell) },
    ready: cell.stage === 'ready' ? 'quest' : null,
  })
  const ofFavor = (favor: Favor): TrackedLine => ({
    ...{ key: favor.favor, art: artIdOf(favor) },
    text: favor.stage === 'ready' ? say('hud.favorReady', say(favor.npc)) : titleOf(favor),
    ...{ count: favor.stage === 'ready' ? '' : countOf(favor), way: wayOf(favor) },
    ready: favor.stage === 'ready' ? 'favor' : null,
  })
  const all = [...cells.map(ofCell), ...favors.map(ofFavor)].sort(
    (a, b) => Number(b.ready !== null) - Number(a.ready !== null),
  )
  if (all.length === 0) return null
  return { lines: all.slice(0, TRACK_MOST), more: Math.max(all.length - TRACK_MOST, 0) }
}
