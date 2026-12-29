// 의뢰판과 부탁의 명령(01의 12.9절). 거절하면 상태는 그대로다.
import { GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import { USE } from '../../data/places.ts'
import { FAVOR_PAY, FAVOR_STEPS, FAVORS, favorOf, QUEST, QUEST_TIER_UP } from '../../data/quests.ts'
import type { GearSlotId, UniqueId } from '../../shared/growthIds.ts'
import { hash } from '../../shared/hash.ts'
import type { NpcId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import {
  type FavorNpc,
  isFavorNpc,
  QUEST_REWARDS,
  type QuestCommand,
  type QuestReward,
  type QuestSpec,
  type TicketPrize,
} from '../../shared/quests.ts'
import { createRng, nextInt } from '../../shared/rng.ts'
import type { DeepReadonly, Item, RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { gainGoods, spendGood } from '../growth/goodsWork.ts'
import { rollItem, rollNamed } from '../growth/loot.ts'
import { rollPiece, setsOpen } from '../growth/setPool.ts'
import { pickUnique } from '../growth/uniquePool.ts'
import {
  earnScrap,
  earnXp,
  giveItems,
  giveKept,
  requestSave,
  setRollOf,
  uniquesOf,
} from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { atBoard, canTidy } from '../pond/use.ts'
import {
  echoOf,
  isOuterOpen,
  isRegionOpen,
  type Place,
  payOf,
  questLevel,
  questScrap,
  questXp,
  redrawPrice,
  replacePaper,
} from './board.ts'
import { emptyQuests, fitFlask, hasHelp, type QuestState } from './state.ts'
import { canTakeMore } from './tasks.ts'

const TYPES: readonly string[] = [
  ...(['takeQuest', 'dropQuest', 'claimQuest', 'redrawBoard', 'spendTickets'] as const),
  ...(['takeFavor', 'finishFavor'] as const),
] satisfies QuestCommand['type'][]
export const isQuestCommand = (command: { type: string }): command is QuestCommand =>
  TYPES.includes(command.type)

export function applyQuest(
  ctx: SimContext,
  run: RunState,
  command: QuestCommand,
): RejectReason | null {
  const { quests } = run
  if (!quests || ctx.state.player.health <= 0) return 'unavailable'
  switch (command.type) {
    case 'takeQuest':
      return take(ctx, run, quests, command.no)
    case 'dropQuest':
      return drop(ctx, run, quests, command.no)
    case 'claimQuest':
      return claim(ctx, run, quests, command.no, command.reward)
    case 'redrawBoard':
      return redraw(ctx, run, quests)
    case 'spendTickets':
      return spend(ctx, run, quests, command.prize, command.slot)
    case 'takeFavor':
      return takeFavor(ctx, run, quests, command.npc)
    case 'finishFavor':
      return finishFavor(ctx, run, quests, command.npc)
  }
}

const here = ({ state: { player } }: SimContext) => ({ x: player.x, z: player.z })

/** 의뢰판의 일을 할 수 없는 까닭 */
const boardLock = (ctx: SimContext): RejectReason | null => {
  if (!atBoard(ctx)) return 'unavailable'
  return canTidy(ctx) ? null : 'foe'
}

// ── 의뢰 ──

function take(ctx: SimContext, run: RunState, quests: QuestState, no: number): RejectReason | null {
  const index = quests.cells.findIndex((each) => each.no === no)
  if (index < 0) return 'invalid'
  const lock = boardLock(ctx)
  if (lock) return lock
  const cell = quests.cells[index]
  if (cell.taken) return 'unavailable'
  if (!canTakeMore(run, quests)) return 'full'
  quests.cells = quests.cells.with(index, { ...cell, have: 0, taken: true })
  ctx.emit({ type: 'questTaken', no, kind: cell.kind, ...here(ctx) })
  requestSave(ctx, run, 'quest')
  return null
}

function drop(ctx: SimContext, run: RunState, quests: QuestState, no: number): RejectReason | null {
  const index = quests.cells.findIndex((each) => each.no === no && each.taken)
  if (index < 0) return 'invalid'
  const { taken: _, ...cell } = quests.cells[index]
  quests.cells = quests.cells.with(index, { ...cell, have: 0 })
  ctx.emit({ type: 'questDropped', no, kind: cell.kind, ...here(ctx) })
  requestSave(ctx, run, 'quest')
  return null
}

/** 다 한 자리에서 바로 받는다. 싸우는 중이어도 된다 */
function claim(
  ctx: SimContext,
  run: RunState,
  quests: QuestState,
  no: number,
  reward: QuestReward,
): RejectReason | null {
  if (!QUEST_REWARDS.includes(reward)) return 'invalid'
  const index = quests.cells.findIndex((each) => each.no === no && each.taken)
  if (index < 0) return 'invalid'
  const cell = quests.cells[index]
  if (cell.have < cell.need) return 'unavailable'
  const pay = payOf(ctx, run, cell)
  const got = reward === 'scrap' ? pay.scrap : { scrap: 0, xp: 0 }
  quests.finished += 1
  replacePaper(ctx, run, quests, index)
  ctx.emit({
    ...{ type: 'questPaid', no, kind: cell.kind, reward, ...got, tickets: pay.tickets },
    ...here(ctx),
  })
  if (reward === 'gear') giveItems(ctx, run, gearOf(ctx, run, cell), here(ctx))
  if (reward === 'goods') gainGoods(ctx, run, pay.goods)
  earnScrap(ctx, run, got.scrap)
  gainTickets(ctx, run, pay.tickets)
  if (got.xp > 0) earnXp(ctx, run, got.xp)
  requestSave(ctx, run, 'quest')
  return null
}

/** 의뢰의 장비. 종이의 번호로 정해 다시 열어도 같다 */
function gearOf(ctx: SimContext, run: RunState, cell: DeepReadonly<QuestSpec>): Item[] {
  const { count, level, tier } = payOf(ctx, run, cell).gear
  const rng = createRng(hash(run.runSeed, 'questGear', cell.no))
  return Array.from({ length: count }, () => {
    const up = nextInt(rng, 100) < QUEST_TIER_UP
    if (tier === 'named') throw new Error('의뢰의 장비는 이름쇠가 아니다')
    return rollItem(rng, up && tier === 'brass' ? 'quenchSteel' : tier, level)
  })
}

function redraw(ctx: SimContext, run: RunState, quests: QuestState): RejectReason | null {
  const lock = boardLock(ctx)
  if (lock) return lock
  if (quests.cells.every(({ taken }) => taken)) return 'unavailable'
  const price = redrawPrice(ctx, run)
  if (run.scrap < price) return 'materials'
  run.scrap -= price
  quests.cells.forEach(({ taken }, i) => {
    if (!taken) replacePaper(ctx, run, quests, i)
  })
  ctx.emit({ type: 'boardRedrawn', scrap: price, ...here(ctx) })
  requestSave(ctx, run, 'quest')
  return null
}

// ── 의뢰 표 ──

/** 의뢰 표를 얻는다. 거리의 보스와 공적도 이것을 부른다. 저장은 부르는 쪽이 한다 */
export function gainTickets(ctx: SimContext, run: RunState, count: number): void {
  if (count <= 0) return
  run.quests ??= emptyQuests()
  const { quests } = run
  quests.tickets = Math.min(quests.tickets + count, QUEST.ticketsMost)
  ctx.emit({ type: 'ticketsGained', count, total: quests.tickets, ...here(ctx) })
}

const pickNamed = (ctx: Place, run: DeepReadonly<RunState>, slot: GearSlotId, seed: number) => {
  const owned = uniquesOf(run)
  const beaten = ctx.state.land?.beaten ?? []
  const pick = { job: run.job, slot, tier: echoOf(run), owned, beaten: [...beaten] }
  const id = pickUnique(createRng(seed), pick)
  return id && !owned.includes(id) ? id : null
}
/** 아직 갖지 않은 이름쇠가 나올 수 있는 부위 */
export const namedSlots = (ctx: Place, run: DeepReadonly<RunState>): GearSlotId[] =>
  GEAR_SLOT_IDS.filter((slot) => pickNamed(ctx, run, slot, 1) !== null)

/** 표의 값. 벌은 이야기에서 도편수를 꺾은 뒤에 열린다 */
export function ticketPrice(
  { state }: Place,
  run: DeepReadonly<RunState>,
  prize: TicketPrize,
): number | null {
  const beaten = state.land?.beaten.length ?? 0
  if (prize === 'set' && !setsOpen({ tier: echoOf(run), beaten })) return null
  return QUEST.prices[prize]
}

function spend(
  ctx: SimContext,
  run: RunState,
  quests: QuestState,
  prize: TicketPrize,
  slot: GearSlotId,
): RejectReason | null {
  if ((prize !== 'named' && prize !== 'set') || !GEAR_SLOT_IDS.includes(slot)) return 'invalid'
  const lock = boardLock(ctx)
  if (lock) return lock
  const price = ticketPrice(ctx, run, prize)
  if (price === null) return 'unavailable'
  const seed = hash(run.runSeed, 'ticket', quests.spent, slot)
  const level = questLevel(ctx, run)
  const name: UniqueId | null = prize === 'named' ? pickNamed(ctx, run, slot, seed) : null
  if (prize === 'named' && !name) return 'unavailable'
  if (quests.tickets < price) return 'materials'
  const rng = createRng(hash(seed, 'roll'))
  const item = name
    ? rollNamed(rng, name, level)
    : rollPiece(rng, { ...setRollOf(ctx, run), slot }, level)
  quests.tickets -= price
  quests.spent += price
  ctx.emit({
    ...{ type: 'ticketsSpent', count: price },
    ...(item.unique && { unique: item.unique }),
    ...(item.set && { set: item.set }),
    ...here(ctx),
  })
  giveKept(ctx, run, item, here(ctx))
  requestSave(ctx, run, 'quest')
  return null
}

// ── 부탁 ──

/** 그 사람에게 말을 걸 수 있는 거리에 있는가 */
function atPerson({ state, world }: SimContext, npc: NpcId): boolean {
  const person = world.land?.layout.usables?.find((each) => each.npc === npc)
  return (
    !!person &&
    !state.run?.delve &&
    !state.run?.street?.inside &&
    distance(state.player, person) - 0.5 <= USE.reach
  )
}

/** 다음 부탁의 할 일이 지금 갈 수 있는 곳인가 */
export function isFavorOpen(_ctx: Place, run: DeepReadonly<RunState>, npc: FavorNpc, step: number) {
  if (step >= FAVOR_STEPS) return false
  const { kind, region } = FAVORS[favorOf(npc, step)]
  if ((kind === 'delve' || kind === 'event') && !isOuterOpen(run)) return false
  return isRegionOpen(run, region)
}

function takeFavor(
  ctx: SimContext,
  run: RunState,
  quests: QuestState,
  npc: NpcId,
): RejectReason | null {
  if (!isFavorNpc(npc)) return 'invalid'
  if (!atPerson(ctx, npc)) return 'unavailable'
  const { done, have } = quests.favors[npc] ?? { done: 0 }
  if (have !== undefined || !isFavorOpen(ctx, run, npc, done)) return 'unavailable'
  quests.favors = { ...quests.favors, [npc]: { done, have: 0 } }
  ctx.emit({ type: 'favorTaken', favor: favorOf(npc, done), npc, ...here(ctx) })
  requestSave(ctx, run, 'quest')
  return null
}

function finishFavor(
  ctx: SimContext,
  run: RunState,
  quests: QuestState,
  npc: NpcId,
): RejectReason | null {
  if (!isFavorNpc(npc)) return 'invalid'
  if (!atPerson(ctx, npc)) return 'unavailable'
  const { done, have } = quests.favors[npc] ?? { done: 0 }
  if (have === undefined || done >= FAVOR_STEPS) return 'unavailable'
  const favor = favorOf(npc, done)
  const { kind, need, good } = FAVORS[favor]
  if (kind === 'bring' && good) {
    if ((run.growth.goods[good] ?? 0) < need) return 'materials'
    spendGood(run, good, need)
  } else if (have < need) return 'unavailable'
  quests.favors = { ...quests.favors, [npc]: { done: done + 1 } }
  const { scrap, xp, tickets } = favorPay(ctx, run, done)
  ctx.emit({ type: 'favorDone', favor, npc, scrap, xp, tickets, ...here(ctx) })
  earnScrap(ctx, run, scrap)
  gainTickets(ctx, run, tickets)
  earnXp(ctx, run, xp)
  if (hasHelp(run, npc)) {
    fitFlask(ctx.state.player, run)
    ctx.emit({ type: 'helpGained', npc, ...here(ctx) })
  }
  requestSave(ctx, run, 'quest')
  return null
}

export function favorPay(ctx: Place, run: DeepReadonly<RunState>, step: number) {
  const { xp, scrap, tickets } = FAVOR_PAY[Math.min(step, FAVOR_STEPS - 1)]
  return { xp: questXp(ctx, run, xp), scrap: questScrap(ctx, run, scrap), tickets }
}
