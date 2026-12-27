// 의뢰판의 종이를 만든다. 무엇이 붙을지는 회차의 시드와 종이의 번호로 정하고 전투와 전리품의 난수를 쓰지 않는다.
import { craftLevel } from '../../data/echo.ts'
import { REGION_MATERIALS, USABLE_GOOD_IDS } from '../../data/goods.ts'
import { paceMul, scrapOf, xpOf } from '../../data/levels.ts'
import {
  BOUNTIES,
  DELVE_QUESTS,
  GATHER,
  HUNTS,
  QUEST,
  QUEST_CORE,
  QUEST_COURTYARD_STAGE,
  QUEST_GOODS,
  QUEST_ITEMS,
  QUEST_KINDS,
  QUEST_OUTER_BELL,
  QUEST_PAY,
  QUEST_REGIONS,
  questTier,
} from '../../data/quests.ts'
import { forgeScale } from '../../data/reforge.ts'
import { hash } from '../../shared/hash.ts'
import type { RegionId } from '../../shared/ids.ts'
import {
  BOUNTY_IDS,
  type QuestCell,
  type QuestKind,
  type QuestPay,
  type QuestSpec,
} from '../../shared/quests.ts'
import { createRng, nextInt } from '../../shared/rng.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { pickWeighted } from '../growth/loot.ts'
import type { RunState } from '../pond/run.ts'
import { isStreetOpen } from '../street/state.ts'
import type { QuestState } from './state.ts'
import { supplyOf } from './supply.ts'

export type Place = Pick<SimContext, 'state' | 'world'>
type Run = DeepReadonly<RunState>

/** 쐐기문 종을 울려 세 지역과 굴과 들판의 사건이 열렸는가 */
export const isOuterOpen = (run: Run): boolean => run.done.includes(QUEST_OUTER_BELL)

/** 지금 갈 수 있는 지역 */
export function isRegionOpen({ state }: Place, run: Run, region: RegionId): boolean {
  if (region === 'region.pondVillage') return true
  if (!isOuterOpen(run)) return false
  // 굴이나 거리 안에서도 골짜기의 진행으로 본다
  if (region === 'region.sunkenStreet') return isStreetOpen(run, state.land?.beaten.length ?? 0)
  // 대주조당의 의뢰는 안뜰의 것이다
  if (region === 'region.greatFoundry') return (state.land?.sootStage ?? 3) <= QUEST_COURTYARD_STAGE
  return true
}

/** 되울림의 단계. 굴의 깊이가 아니다 */
export const echoOf = (run: Run): number => run.echo?.tier ?? 0
export const questLevel = ({ state }: Place, run: Run): number =>
  craftLevel(state.player.level, echoOf(run))

type Draft = Omit<QuestSpec, 'no'>

const more = (need: number, echo: number, step: number): number =>
  echo > 0 ? Math.round((need * QUEST.echoMul) / step) * step : need

/** 지금 붙을 수 있는 것 모두. 판에 있는 것과 같은 일은 뺀다 */
function draftsOf(ctx: Place, run: Run, kind: QuestKind, cells: readonly QuestCell[]): Draft[] {
  const echo = echoOf(run)
  const regions = QUEST_REGIONS.filter((id) => isRegionOpen(ctx, run, id))
  const isUp = (test: (cell: QuestCell) => boolean) => cells.some((c) => c.kind === kind && test(c))
  switch (kind) {
    case 'hunt':
      return regions.flatMap((region) =>
        (HUNTS[region] ?? [])
          .filter(({ enemy }) => !isUp((each) => each.enemy === enemy && each.region === region))
          .map(({ enemy, need }) => {
            // 있는 것보다 많이 잡으라고 하지 않는다. 다시 설 때까지 기다리게 된다
            const share = supplyOf(ctx.world, region, enemy, echo) * QUEST.huntShare
            const most = Math.min(Math.floor(share / 5) * 5, QUEST.huntMost)
            return { ...{ kind, region, enemy }, need: Math.min(more(need, echo, 5), most) }
          })
          .filter(({ need }) => need >= QUEST.huntLeast),
      )
    case 'gather':
      return regions.flatMap((region) => {
        const item = QUEST_ITEMS[region]
        if (!item || isUp((each) => each.item === item)) return []
        return [{ kind, region, item, need: more(GATHER.need, echo, 1) }]
      })
    case 'bounty': {
      const open = BOUNTY_IDS.filter(
        (id) => regions.includes(BOUNTIES[id].region) && !isUp((each) => each.bounty === id),
      )
      // 아직 못 잡은 이름부터 붙는다
      const fresh = open.filter((id) => !run.quests?.caught.includes(id))
      return (fresh.length > 0 ? fresh : open).map((bounty) => ({
        ...{ kind, region: BOUNTIES[bounty].region, bounty, need: 1 },
      }))
    }
    case 'delve':
      if (!isOuterOpen(run)) return []
      return DELVE_QUESTS.map(({ gate, region }) => ({
        ...{ kind, region, gate, need: 1 },
        ...(echo > 0 && { depth: echo }),
      }))
    case 'event':
      return isOuterOpen(run) ? [{ kind, region: null, need: echo > 0 ? 2 : 1 }] : []
  }
}

const KINDS = Object.keys(QUEST_KINDS) as QuestKind[]

/** `cells`에 없는 새 종이 한 장. 번호와 진행이 같으면 늘 같다. 붙일 일이 없으면 null이다 */
export function drawPaper(
  ctx: Place,
  run: Run,
  no: number,
  cells: readonly QuestCell[],
): QuestCell | null {
  const rng = createRng(hash(run.runSeed, 'quest', no))
  const drafts = new Map(KINDS.map((kind) => [kind, draftsOf(ctx, run, kind, cells)]))
  const weightOf = (kind: QuestKind): number => {
    const up = cells.filter((each) => each.kind === kind).length
    const { weight, most } = QUEST_KINDS[kind]
    return up < most && drafts.get(kind)?.length ? weight : 0
  }
  const weights = Object.fromEntries(KINDS.map((kind) => [kind, weightOf(kind)]))
  if (KINDS.every((kind) => weights[kind] === 0)) return null
  const kind = pickWeighted(rng, weights as Record<QuestKind, number>)
  const all = drafts.get(kind) ?? []
  // 지역을 먼저 골라, 일이 많은 지역으로 쏠리지 않게 한다
  const regions = [...new Set(all.map(({ region }) => region))]
  const region = regions[nextInt(rng, regions.length)]
  const own = all.filter((each) => each.region === region)
  const draft = own[nextInt(rng, own.length)]
  const hurry = kind === 'delve' && echoOf(run) > 0 && nextInt(rng, 2) === 0
  return { no, ...draft, ...(hurry && { hurry: true as const }), have: 0 }
}

/** 빈 자리를 새 종이로 채운다. 붙일 일이 없으면 비워 둔다 */
export function fillBoard(ctx: Place, run: Run, quests: QuestState): void {
  while (quests.cells.length < QUEST.cells) {
    const paper = drawPaper(ctx, run, quests.next, quests.cells)
    if (!paper) return
    quests.cells = [...quests.cells, paper]
    quests.next += 1
  }
}
/** 그 자리의 종이를 새것으로 바꾼다. 새것이 없으면 맡은 종이는 떼고 안 맡은 종이는 그대로 둔다 */
export function replacePaper(ctx: Place, run: Run, quests: QuestState, index: number): void {
  const others = quests.cells.filter((_, i) => i !== index)
  const paper = drawPaper(ctx, run, quests.next, others)
  if (!paper) {
    if (quests.cells[index].taken) quests.cells = others
    return
  }
  quests.cells = quests.cells.with(index, paper)
  quests.next += 1
}

/** 이야기보다 앞선 레벨이면 경험치가 준다. 처치와 같은 셈이다 */
export function questXp(ctx: Place, run: Run, grade: number): number {
  const { player, land } = ctx.state
  const pace = run.echo ? 1 : paceMul(player.level, land?.beaten.length ?? 0)
  return Math.max(Math.round(xpOf(questLevel(ctx, run), grade) * pace), 1)
}
export const questScrap = (ctx: Place, run: Run, grade: number): number =>
  scrapOf(questLevel(ctx, run), grade)
export const redrawPrice = (ctx: Place, run: Run): number =>
  Math.round(QUEST.redraw * forgeScale(questLevel(ctx, run)))

/** 다 했을 때 고를 셋과 표. 지금의 레벨로 셈한다 */
export function payOf(ctx: Place, run: Run, spec: DeepReadonly<QuestSpec>): QuestPay {
  const { xp, scrap, gear, goods, tickets } = QUEST_PAY[spec.kind]
  const size = spec.kind === 'hunt' ? spec.need : 1
  const echo = echoOf(run)
  const level = questLevel(ctx, run)
  const seed = hash(run.runSeed, 'questGoods', spec.no)
  const own = REGION_MATERIALS.find(([id]) => id === spec.region)
  const material = (own ?? REGION_MATERIALS[seed % REGION_MATERIALS.length])[1]
  const others = USABLE_GOOD_IDS.filter((id) => id !== 'good.salve' && id !== 'good.returnCord')
  const hard = spec.kind === 'bounty' || spec.kind === 'delve'
  return {
    scrap: { scrap: questScrap(ctx, run, scrap * size), xp: questXp(ctx, run, xp * size) },
    gear: { tier: questTier(level, echo), count: gear, level },
    goods: [
      { good: 'good.salve', count: QUEST_GOODS.salve },
      { good: others[(seed >>> 8) % others.length], count: QUEST_GOODS.good * goods },
      { good: 'material.ironScale', count: QUEST_GOODS.scales * goods },
      { good: material, count: QUEST_GOODS.region * goods },
      ...(echo > 0 && hard ? [{ good: QUEST_CORE, count: 1 }] : []),
    ],
    tickets,
  }
}
