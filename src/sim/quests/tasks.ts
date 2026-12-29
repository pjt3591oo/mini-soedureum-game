// 맡은 의뢰와 부탁의 셈. 한 번의 일이 맡은 것 모두에 함께 든다.
import { isElite } from '../../data/enemies.ts'
import { BOUNTIES, FAVOR_STEPS, FAVORS, favorOf, GATHER, QUEST } from '../../data/quests.ts'
import { hash } from '../../shared/hash.ts'
import type { RegionId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import type {
  BountyId,
  FavorId,
  FavorKind,
  FavorNpc,
  QuestItemId,
  QuestSpec,
} from '../../shared/quests.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { addSorted } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import { regionAt, requestSave } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { type QuestDrop, type QuestState, questLimit } from './state.ts'

/** 의뢰와 부탁이 함께 갖는 모양 */
export interface Task extends Omit<Partial<QuestSpec>, 'kind'> {
  kind: FavorKind
  need: number
  poi?: string
}

/** 지금 맡은 부탁 */
export function activeFavors(
  quests: DeepReadonly<QuestState>,
): { npc: FavorNpc; favor: FavorId; have: number }[] {
  return (Object.keys(quests.favors) as FavorNpc[]).flatMap((npc) => {
    const { done, have } = quests.favors[npc] ?? { done: 0 }
    if (have === undefined || done >= FAVOR_STEPS) return []
    return [{ npc, favor: favorOf(npc, done), have }]
  })
}

/** 맡았고 아직 다 하지 않은 것 */
function openTasks(quests: DeepReadonly<QuestState>): Task[] {
  const cells = quests.cells.filter(({ taken, have, need }) => taken && have < need)
  const favors = activeFavors(quests).filter(({ favor, have }) => have < FAVORS[favor].need)
  return [...cells, ...favors.map(({ favor }) => FAVORS[favor])]
}

export const wantedBounties = (quests: DeepReadonly<QuestState>): BountyId[] => [
  ...new Set(openTasks(quests).flatMap(({ bounty }) => bounty ?? [])),
]

/** `matches`에 드는 맡은 일을 하나씩 늘린다 */
function advance(
  ctx: SimContext,
  run: RunState,
  quests: QuestState,
  { x, z }: Readonly<Vec2>,
  matches: (task: Task) => boolean,
): void {
  let isReady = false
  quests.cells.forEach((cell, i) => {
    if (!cell.taken || cell.have >= cell.need || !matches(cell)) return
    const { no, kind, need } = cell
    const have = cell.have + 1
    quests.cells = quests.cells.with(i, { ...cell, have })
    ctx.emit({ type: 'questProgress', no, have, need, x, z })
    if (have < need) return
    isReady = true
    ctx.emit({ type: 'questReady', no, kind, x, z })
  })
  for (const { npc, favor, have } of activeFavors(quests)) {
    const task = FAVORS[favor]
    if (have >= task.need || !matches(task)) continue
    const { done } = quests.favors[npc] ?? { done: 0 }
    quests.favors = { ...quests.favors, [npc]: { done, have: have + 1 } }
    if (have + 1 < task.need) continue
    isReady = true
    ctx.emit({ type: 'favorReady', favor, npc, x, z })
  }
  // 하나씩 늘 때마다 적지 않는다. 다음 저장에 함께 실린다
  if (isReady) requestSave(ctx, run, 'quest')
}

/** 13단계. 처치 하나 */
export function countQuestKill(ctx: SimContext, run: RunState, enemy: EnemyState): void {
  const { quests } = run
  if (!quests || enemy.fuel) return
  const { bounty, id } = enemy
  if (bounty) {
    quests.stands = quests.stands.filter((each) => each.bounty !== bounty)
    const caught = [...quests.caught]
    addSorted(caught, bounty)
    quests.caught = caught
    ctx.emit({ type: 'bountySlain', bounty, x: enemy.x, z: enemy.z })
    advance(ctx, run, quests, enemy, (task) => task.bounty === bounty)
  }
  const tasks = openTasks(quests)
  if (!tasks.some(({ kind }) => kind === 'hunt' || kind === 'gather')) return
  const region = regionAt(ctx, enemy)
  advance(ctx, run, quests, enemy, (task) => {
    return task.kind === 'hunt' && task.enemy === id && task.region === region
  })
  for (const item of itemsOf(tasks, region)) spill(ctx, run, quests, enemy, item)
}

const itemsOf = (tasks: readonly Task[], region: RegionId | null): QuestItemId[] => [
  ...new Set(tasks.flatMap(({ item, region: own }) => (item && own === region ? item : []))),
]

const insideOf = (run: RunState): QuestDrop['inside'] =>
  run.delve ? 'delve' : run.street?.inside ? 'street' : undefined

/** 되찾을 물건을 흘린다. 전리품의 난수를 쓰지 않는다 */
function spill(
  ctx: SimContext,
  run: RunState,
  quests: QuestState,
  { id, elite, x, z }: EnemyState,
  item: QuestItemId,
): void {
  const roll = hash(run.runSeed, item, run.kills, quests.dropNo) % 100
  if (!isElite({ id, elite }) && roll >= GATHER.chance) return
  const inside = insideOf(run)
  const drop = { no: quests.dropNo, item, x, z, age: 0, ...(inside && { inside }) }
  quests.dropNo += 1
  quests.drops = [...quests.drops, drop].slice(-GATHER.most)
  ctx.emit({ type: 'questItemDropped', item, x, z })
}

/** 14단계 */
export function tickTasks(ctx: SimContext, run: RunState, quests: QuestState): void {
  const { player } = ctx.state
  if (quests.drops.length > 0) pickItems(ctx, run, quests)
  // 굴을 깼거나 들판의 사건을 이긴 틱을 한 번만 센다
  const { delve, fieldEvent } = run
  // 바닥 없는 거푸집은 층마다 이기므로 세지 않는다
  const wonDelve = delve?.won === true && !delve.endless
  if (wonDelve && !quests.sawDelve) {
    const fast = delve.ticks <= delve.parTicks
    advance(ctx, run, quests, player, ({ kind, gate, depth = 0, hurry }) => {
      if (kind !== 'delve' || (gate && gate !== delve.gate)) return false
      return delve.depth >= depth && (!hurry || fast)
    })
  }
  quests.sawDelve = wonDelve
  const wonEvent = !!fieldEvent && fieldEvent.stage !== 'run' && fieldEvent.grade > 0
  if (wonEvent && !quests.sawEvent) advance(ctx, run, quests, player, (t) => t.kind === 'event')
  quests.sawEvent = wonEvent

  if (delve || player.health <= 0) return
  const goals = openTasks(quests).flatMap(({ poi }) => poi ?? [])
  for (const { id, at } of goals.length > 0 ? (ctx.world.land?.layout.pois ?? []) : []) {
    if (!goals.includes(id) || distance(player, at) > QUEST.visit) continue
    advance(ctx, run, quests, player, ({ kind, poi }) => kind === 'visit' && poi === id)
  }
}

/** 멀어져 보이지 않는 물건은 거둔다(m) */
const FORGET = 60

function pickItems(ctx: SimContext, run: RunState, quests: QuestState): void {
  const { player } = ctx.state
  const wanted = openTasks(quests).flatMap(({ item }) => item ?? [])
  const taken: QuestItemId[] = []
  const left = quests.drops.filter((drop) => {
    // 들고 나면 두고 온 것은 없어진다
    if (drop.inside !== insideOf(run) || !wanted.includes(drop.item)) return false
    const away = distance(player, drop)
    if (away > FORGET) return false
    drop.age += 1
    if (drop.age < GATHER.settle || player.health <= 0 || away > GATHER.reach) return true
    taken.push(drop.item)
    ctx.emit({ type: 'questItemTaken', item: drop.item, x: drop.x, z: drop.z })
    return false
  })
  if (left.length !== quests.drops.length) quests.drops = left
  for (const item of taken) advance(ctx, run, quests, player, (task) => task.item === item)
}

/** 더 맡을 수 있는가 */
export const canTakeMore = (run: RunState, quests: QuestState): boolean =>
  quests.cells.filter(({ taken }) => taken).length < questLimit(run)

/** 그 현상범의 자리 */
export const bountySpot = (bounty: BountyId): Vec2 => BOUNTIES[bounty].at
