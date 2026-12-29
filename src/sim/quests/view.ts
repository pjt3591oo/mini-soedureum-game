// 의뢰의 뷰. 바뀔 때만 새 객체다. 갈 곳은 1초마다 다시 본다.

import { DELVE_GATES, frontOf } from '../../data/delve.ts'
import { BOUNTIES, BOUNTY, FAVOR_STEPS, FAVORS, favorOf, QUEST } from '../../data/quests.ts'
import { STAGES } from '../../data/stages.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { distance } from '../../shared/math.ts'
import {
  FAVOR_NPCS,
  type FavorData,
  type QuestMark,
  type QuestSpec,
  type QuestView,
} from '../../shared/quests.ts'
import { STREET_REGION } from '../../shared/street.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { countLiving, rosterOf } from '../ai/wake.ts'
import type { RunState } from '../pond/run.ts'
import { atBoard } from '../pond/use.ts'
import { remember } from '../pond/view.ts'
import { streetLand } from '../street/world.ts'
import { landHere, probeBank } from '../world/land.ts'
import { isPit } from '../world/pits.ts'
import { echoOf, isOuterOpen, type Place, payOf, redrawPrice } from './board.ts'
import { favorPay, isFavorOpen, namedSlots, ticketPrice } from './commands.ts'
import { hasHelp, questLimit } from './state.ts'
import type { Task } from './tasks.ts'

const bank = { depth: 0, inX: 0, inZ: 0 }

/** 그 지역의 산 무리 가운데 가장 가까운 것. `enemy`를 주면 그것이 살아 있는 무리다 */
function nearestPack({ state, world }: Place, { region, enemy }: Task): QuestMark | null {
  const land = state.run?.street?.inside ? streetLand() : world.land
  const now = landHere(state)
  if (!land || !now) return null
  let found: QuestMark | null = null
  let nearest = Number.POSITIVE_INFINITY
  land.spawns.forEach((spawn, index) => {
    const { x, z, place } = spawn
    if (land.layout.regions[spawn.region]?.id !== region || isPit(place)) return
    const away = distance(state.player, spawn)
    if (away >= nearest || countLiving(now, spawn, index) === 0) return
    const { dead } = now.packs[index]
    const isWanted = (each: { enemy: string }, i: number) =>
      each.enemy === enemy && (dead & (1 << i)) === 0
    if (enemy && !rosterOf(now, spawn, index).some(isWanted)) return
    if (probeBank(land, x, z, bank) > 0) return
    nearest = away
    found = { x, z, radius: 0 }
  })
  return found
}

function markOf(ctx: Place, run: DeepReadonly<RunState>, task: Task): QuestMark | null {
  // 굴과 거리의 자리는 골짜기와 겹친다. 다른 땅에 있으면 들어가는 곳만 가리킨다
  if (run.delve) return null
  if (run.street?.inside && task.region !== STREET_REGION) return null
  // 다른 스테이지의 일이면 여기에는 가리킬 데가 없다
  if (task.region && task.region !== STAGES[run.stage.now].region) return null
  switch (task.kind) {
    case 'hunt':
    case 'gather':
      return nearestPack(ctx, task)
    case 'bounty':
      return task.bounty ? { ...BOUNTIES[task.bounty].at, radius: BOUNTY.mark } : null
    case 'delve': {
      const { player } = ctx.state
      const gates = DELVE_GATES.filter(
        ({ id, region }) =>
          region === STAGES[run.stage.now].region && (!task.gate || id === task.gate),
      ).map((each) => frontOf(each))
      const near = gates.toSorted((a, b) => distance(player, a) - distance(player, b)).at(0)
      return near ? { ...near, radius: 0 } : null
    }
    case 'visit': {
      const poi = ctx.world.land?.layout.pois.find(({ id }) => id === task.poi)
      return poi ? { x: poi.at.x, z: poi.at.z, radius: QUEST.visit } : null
    }
    case 'event':
    case 'bring':
      return null
  }
}

const personMark = ({ world }: Place, npc: string): QuestMark | null => {
  const at = world.land?.layout.usables?.find((each) => each.npc === npc)
  return at ? { x: at.x, z: at.z, radius: 0 } : null
}

export function createQuestView(ctx: Place, run: DeepReadonly<RunState>): () => QuestView | null {
  const { state } = ctx
  const favorsOf = (): Omit<FavorData, 'mark'>[] =>
    FAVOR_NPCS.map((npc) => {
      const {
        done,
        have = 0,
        ...own
      } = {
        ...{ done: 0 },
        ...run.quests?.favors[npc],
      } as { done: number; have?: number }
      const taken = run.quests?.favors[npc]?.have !== undefined
      const favor = favorOf(npc, Math.min(done, FAVOR_STEPS - 1))
      const { kind, need, region, enemy, item, bounty, poi, good } = FAVORS[favor]
      const got = good ? Math.min(run.growth.goods[good] ?? 0, need) : have
      const stage = () => {
        if (done >= FAVOR_STEPS) return 'over'
        if (taken) return got >= need ? 'ready' : 'taken'
        return isFavorOpen(ctx, run, npc, done) ? 'offer' : 'shut'
      }
      return {
        ...own,
        ...{ npc, favor, done, stage: stage(), kind, have: got, need, region },
        ...(enemy && { enemy }),
        ...(item && { item }),
        ...(bounty && { bounty }),
        ...(poi && { poi }),
        ...(good && { good }),
        pay: favorPay(ctx, run, done),
      }
    })

  const second = () => Math.floor(state.playTicks / TICKS_PER_SEC)
  const place = () => [
    ...[run.quests?.cells, run.quests?.favors, second(), Boolean(run.delve), run.street?.inside],
    ...[run.growth.goods, run.done.length, state.land?.sootStage],
  ]
  // 자리가 그대로면 같은 글이라 화면을 다시 그리지 않는다
  const marks = remember(place, () => {
    const cells = (run.quests?.cells ?? []).map((cell: DeepReadonly<QuestSpec>) =>
      markOf(ctx, run, cell),
    )
    const favors = favorsOf().map(({ stage, npc, favor }) =>
      stage === 'taken'
        ? markOf(ctx, run, FAVORS[favor])
        : run.delve || run.street?.inside
          ? null
          : personMark(ctx, npc),
    )
    return JSON.stringify({ cells, favors })
  })
  const slots = remember(
    () => [run.bag, run.equipped, run.growth.worn, run.growth.stash, state.land?.beaten.length],
    () => namedSlots(ctx, run),
  )
  const beside = () => atBoard(ctx)
  const shown = remember(
    () => [
      ...[run.quests, run.quests?.cells, run.quests?.favors, run.quests?.tickets, marks()],
      ...[run.quests?.caught, run.quests?.finished, run.quests?.drops, beside()],
      ...[state.player.level, echoOf(run), state.land?.beaten.length, isOuterOpen(run)],
      ...[run.growth.goods, beside() && slots()],
    ],
    (): QuestView | null => {
      const { quests } = run
      if (!quests) return null
      const at = JSON.parse(marks()) as Record<'cells' | 'favors', (QuestMark | null)[]>
      return {
        atBoard: beside(),
        cells: quests.cells.map(({ taken, ...cell }, i) => ({
          ...cell,
          stage: !taken ? 'offer' : cell.have >= cell.need ? 'ready' : 'taken',
          mark: at.cells[i] ?? null,
          pay: payOf(ctx, run, cell),
        })),
        taken: quests.cells.filter(({ taken }) => taken).length,
        limit: questLimit(run),
        redrawPrice: redrawPrice(ctx, run),
        tickets: quests.tickets,
        prices: { named: ticketPrice(ctx, run, 'named'), set: ticketPrice(ctx, run, 'set') },
        namedSlots: slots(),
        favors: favorsOf().map((each, i) => ({ ...each, mark: at.favors[i] ?? null })),
        helps: FAVOR_NPCS.filter((npc) => hasHelp(run, npc)),
        finished: quests.finished,
        caught: quests.caught,
        items: quests.drops.map(({ no, item, x, z }) => ({ no, item, x, z })),
      }
    },
  )
  return shown
}
