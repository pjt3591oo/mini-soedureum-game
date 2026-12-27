// 저장의 선택 칸 `quests`를 검사해 고친다. 던지지 않는다. 읽을 수 없는 종이는 버리고, 판은 여는 틱에 새 종이로 채운다.
import {
  BOUNTIES,
  DELVE_QUESTS,
  FAVOR_STEPS,
  FAVORS,
  favorOf,
  GATHER,
  HELPS,
  HUNTS,
  QUEST,
  QUEST_ITEMS,
  QUEST_REGIONS,
} from '../../data/quests.ts'
import { NPCS } from '../../data/village.ts'
import { ECHO_TIERS } from '../../shared/echo.ts'
import { BOUNTY_IDS, type QuestCell, type QuestSave, type QuestSpec } from '../../shared/quests.ts'
import { isFreshQuests } from '../quests/state.ts'

const NPC_IDS = NPCS.map(({ id }) => id)

type Raw = Readonly<Record<string, unknown>>
type Repair = (path: string) => void
const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined)

function whole(value: unknown, low: number, high: number, path: string, repair: Repair): number {
  const isNumber = typeof value === 'number' && !Number.isNaN(value)
  const fixed = (isNumber ? Math.min(Math.max(Math.floor(value), low), high) : low) + 0
  if (!Object.is(fixed, value)) repair(path)
  return fixed
}
const isWhole = (value: unknown, low: number, high: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= low && (value as number) <= high

const KEYS: readonly string[] = [
  ...(['no', 'kind', 'region', 'need', 'enemy', 'bounty', 'item', 'gate'] as const),
  ...(['depth', 'hurry', 'have', 'taken'] as const),
] satisfies (keyof QuestCell)[]

/** 표에 있는 일이면 그 종이를, 아니면 null을 준다 */
function specOf(raw: Raw): Omit<QuestSpec, 'no'> | null {
  const [kind, need] = [own(raw, 'kind'), own(raw, 'need')]
  const region = QUEST_REGIONS.find((id) => id === own(raw, 'region'))
  if (kind === 'event') {
    return own(raw, 'region') === null && isWhole(need, 1, 2) ? { kind, region: null, need } : null
  }
  if (!region) return null
  switch (kind) {
    case 'hunt': {
      const row = HUNTS[region]?.find(({ enemy }) => enemy === own(raw, 'enemy'))
      return row && isWhole(need, 1, QUEST.huntMost)
        ? { kind, region, need, enemy: row.enemy }
        : null
    }
    case 'gather': {
      const item = QUEST_ITEMS[region]
      const isFit = item === own(raw, 'item') && isWhole(need, 1, GATHER.need * 2)
      return item && isFit ? { kind, region, need, item } : null
    }
    case 'bounty': {
      const bounty = BOUNTY_IDS.find((id) => id === own(raw, 'bounty'))
      const isFit = bounty && BOUNTIES[bounty].region === region && need === 1
      return isFit ? { kind, region, need: 1, bounty } : null
    }
    case 'delve': {
      const row = DELVE_QUESTS.find(({ gate }) => gate === own(raw, 'gate'))
      if (row?.region !== region || need !== 1) return null
      const [depth, hurry] = [own(raw, 'depth'), own(raw, 'hurry')]
      if (depth !== undefined && !isWhole(depth, 1, ECHO_TIERS)) return null
      if (hurry !== undefined && hurry !== true) return null
      return {
        ...{ kind, region, need: 1, gate: row.gate },
        ...(depth !== undefined && { depth }),
        ...(hurry && { hurry: true }),
      }
    }
    default:
      return null
  }
}

function inspectCells(raw: unknown, next: number, repair: Repair): QuestCell[] {
  const list = Array.isArray(raw) ? raw : []
  if (raw !== list || list.length > QUEST.cells) repair('quests.cells')
  const cells: QuestCell[] = []
  let taken = 0
  for (const each of list.slice(0, QUEST.cells)) {
    const spec = isObject(each) ? specOf(each) : null
    const no = isObject(each) ? own(each, 'no') : undefined
    const isKnown = isWhole(no, 0, next - 1) && !cells.some((cell) => cell.no === no)
    if (!spec || !isObject(each) || !isKnown) {
      repair('quests.cells')
      continue
    }
    if (
      Object.keys(each).some(
        (key) => !KEYS.includes(key) || (key in spec ? false : !OPEN.includes(key)),
      )
    )
      repair('quests.cells')
    const isTaken = own(each, 'taken') === true && taken < QUEST.limit + HELPS.elder.more
    if (Object.hasOwn(each, 'taken') && !isTaken) repair('quests.cells')
    if (isTaken) taken += 1
    const have = whole(own(each, 'have'), 0, isTaken ? spec.need : 0, 'quests.cells', repair)
    cells.push({ no, ...spec, have, ...(isTaken && { taken: true as const }) })
  }
  return cells
}
/** 일의 정의가 아닌 칸 */
const OPEN = ['no', 'have', 'taken']

export function inspectQuests(root: Raw, repair: Repair): QuestSave | null {
  if (!Object.hasOwn(root, 'quests')) return null
  const raw = root.quests
  if (!isObject(raw)) {
    repair('quests')
    return null
  }
  const most = Number.MAX_SAFE_INTEGER - 1
  const next = whole(own(raw, 'next'), 0, most, 'quests.next', repair)
  const cells = inspectCells(own(raw, 'cells'), next, repair)
  const tickets = whole(own(raw, 'tickets'), 0, QUEST.ticketsMost, 'quests.tickets', repair)
  const spent = whole(own(raw, 'spent'), 0, most, 'quests.spent', repair)
  const finished = whole(own(raw, 'finished'), 0, most, 'quests.finished', repair)

  const rawCaught = own(raw, 'caught')
  const list: unknown[] = Array.isArray(rawCaught) ? rawCaught : []
  const caught = [...BOUNTY_IDS].sort().filter((id) => list.includes(id))
  if (
    rawCaught !== list ||
    caught.length !== list.length ||
    caught.some((id, i) => id !== list[i])
  ) {
    repair('quests.caught')
  }

  const favors: QuestSave['favors'] = {}
  const rawFavors = own(raw, 'favors')
  if (!isObject(rawFavors)) repair('quests.favors')
  else {
    if (Object.keys(rawFavors).some((id) => !NPC_IDS.some((npc) => npc === id))) {
      repair('quests.favors')
    }
    for (const npc of NPC_IDS) {
      const each = own(rawFavors, npc)
      if (each === undefined) continue
      const path = `quests.favors.${npc}`
      if (!isObject(each)) {
        repair(path)
        continue
      }
      const done = whole(own(each, 'done'), 0, FAVOR_STEPS, path, repair)
      const isActive = Object.hasOwn(each, 'have') && done < FAVOR_STEPS
      if (Object.hasOwn(each, 'have') && !isActive) repair(path)
      if (done === 0 && !isActive) {
        repair(path)
        continue
      }
      const need = isActive ? FAVORS[favorOf(npc, done)].need : 0
      const have = isActive && { have: whole(own(each, 'have'), 0, need, path, repair) }
      favors[npc] = { done, ...have }
    }
  }
  const quests = { next, cells, tickets, spent, finished, caught, favors }
  return isFreshQuests(quests) ? null : quests
}
