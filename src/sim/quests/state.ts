// 의뢰의 상태와 보탬. 저장하는 것과, 불러오면 처음으로 돌아가는 것(선 현상범, 바닥의 물건)이 함께 있다.

import { FLASK } from '../../data/player.ts'
import { FAVOR_STEPS, HELPS, QUEST } from '../../data/quests.ts'
import type { NpcId } from '../../shared/ids.ts'
import type { BountyId, QuestCell, QuestItemId, QuestSave } from '../../shared/quests.ts'
import type { DeepReadonly, EntityRef } from '../../shared/types.ts'
import type { PlayerState } from '../player/playerState.ts'
import type { RunState } from '../pond/run.ts'

/** 선 현상범과 그의 떼 */
export interface BountyStand {
  bounty: BountyId
  lead: EntityRef
  crowd: EntityRef[]
}
/** 바닥에 놓인 되찾을 물건 */
export interface QuestDrop {
  no: number
  item: QuestItemId
  x: number
  z: number
  age: number
  /** 굴이나 거리 안의 자리다. 골짜기의 좌표와 겹친다 */
  inside?: 'delve' | 'street'
}

/** 배열과 묶음은 고치지 않고 새 것으로 갈아 끼운다. 뷰가 같은 객체인지로 다시 만들지 정한다 */
export interface QuestState extends QuestSave {
  cells: QuestCell[]
  // ── 저장하지 않는다 ──
  stands: BountyStand[]
  drops: QuestDrop[]
  /** 떨어뜨린 물건의 번호 */
  dropNo: number
  /** 이미 센 굴의 이김과 사건의 이김 */
  sawDelve: boolean
  sawEvent: boolean
}

const copyFavors = (favors: DeepReadonly<QuestSave['favors']>): QuestSave['favors'] =>
  Object.fromEntries(Object.entries(favors).map(([npc, each]) => [npc, { ...each }]))

const copySave = (save: DeepReadonly<QuestSave>): QuestSave => ({
  next: save.next,
  cells: save.cells.map((each) => ({ ...each })),
  tickets: save.tickets,
  spent: save.spent,
  finished: save.finished,
  caught: [...save.caught],
  favors: copyFavors(save.favors),
})

export const createQuests = (save: DeepReadonly<QuestSave>): QuestState => ({
  ...copySave(save),
  ...{ stands: [], drops: [], dropNo: 0, sawDelve: false, sawEvent: false },
})
/** 첫 곁종을 울리기 전. 판은 다음 틱에 채운다 */
export const emptyQuests = (): QuestState =>
  createQuests({ next: 0, cells: [], tickets: 0, spent: 0, finished: 0, caught: [], favors: {} })

/** 아직 손대지 않은 판인가. 그러면 저장에 칸을 쓰지 않고, 열 때 그때의 진행으로 다시 붙인다 */
export const isFreshQuests = (quests: DeepReadonly<QuestSave>): boolean =>
  quests.next <= QUEST.cells &&
  quests.cells.every(({ taken }) => !taken) &&
  quests.tickets === 0 &&
  quests.spent === 0 &&
  quests.finished === 0 &&
  quests.caught.length === 0 &&
  Object.keys(quests.favors).length === 0

export const packQuests = (quests: DeepReadonly<QuestState>): QuestSave | undefined =>
  isFreshQuests(quests) ? undefined : copySave(quests)

// ── 보탬 ──

type Helped = DeepReadonly<Pick<RunState, 'quests'>>
/** 그 사람의 부탁 셋을 다 마쳤는가 */
export const hasHelp = ({ quests }: Helped, npc: NpcId): boolean =>
  (quests?.favors[npc]?.done ?? 0) >= FAVOR_STEPS

/** 대장장이의 다시 굴리기와 등급 올리기의 쇳조각 */
export const forgeMul = (run: Helped): number =>
  hasHelp(run, 'npc.smith') ? HELPS.smith.scrapMul : 1
export const bundleMul = (run: Helped): number =>
  hasHelp(run, 'npc.peddler') ? HELPS.peddler.priceMul : 1
export const moreGoods = (run: Helped): number =>
  hasHelp(run, 'npc.grocer') ? HELPS.grocer.more : 0
export const questLimit = (run: Helped): number =>
  QUEST.limit + (hasHelp(run, 'npc.elder') ? HELPS.elder.more : 0)
/** 길잡이의 보탬만큼 못물병을 늘리고 새 칸을 채운다 */
export function fitFlask({ flask }: Pick<PlayerState, 'flask'>, run: Helped): void {
  const max = FLASK.charges + (hasHelp(run, 'npc.guide') ? HELPS.guide.flask : 0)
  flask.charges += Math.max(max - flask.max, 0)
  flask.max = max
}
export const stashesDrops = (run: Helped): boolean => hasHelp(run, 'npc.keeper')
