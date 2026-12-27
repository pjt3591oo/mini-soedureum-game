// `run.growth`의 뷰(shared/growth.ts의 `GrowthData`). 묶음은 바뀔 때만 새 객체다. `effects`, `foe`, `goodCooldown01`은 읽을 때마다 만든다.

import { isAilment } from '../../data/effects.ts'
import { SET_IDS } from '../../data/sets.ts'
import type {
  EffectData,
  FoeData,
  FoeEffectData,
  GrowthData,
  WornSetData,
} from '../../shared/growth.ts'
import { attributeCapAt, GOOD_COOLDOWN_TICKS } from '../../shared/growthLimits.ts'
import type { StatusId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import type { EntityRef } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { setStores } from '../combat/setWork.ts'
import { statusLeft } from '../combat/status.ts'
import { masterSheet, masteryView } from '../echo/mastery.ts'
import type { RunState } from '../pond/run.ts'
import { atBell, atForge, atStash } from '../pond/use.ts'
import { remember } from '../pond/view.ts'
import type { SimState } from '../state.ts'
import type { SimWorld } from '../world/world.ts'
import { attributePointsLeft, suggestedAt } from './attributes.ts'
import { codexOf } from './found.ts'
import { setActive, setSlots } from './gear.ts'
import { nextEngraving } from './level.ts'
import { sheetOf } from './sheet.ts'
import { bulkOf } from './sift.ts'
import { canRankNow, skillPointsLeft } from './skillPoints.ts'
import { rankOf } from './state.ts'
import { travelLock } from './travel.ts'

/** 커서에서 이 안의 적을 고르고, 없으면 이 틱 안에 때린 적이다 */
const FOE = { reach: 10, ticks: 120 } as const
const SHOWN: readonly StatusId[] = [
  'status.slow',
  'status.burning',
  'status.wet',
  'status.groggy',
  'status.stun',
]

export function createGrowthView(state: SimState, run: RunState, world: SimWorld): GrowthData {
  const { player } = state
  const { growth } = run
  const points = remember(
    () =>
      [
        player.level,
        growth.attributes,
        growth.ranks,
        growth.passives,
        run.skills,
        run.wedgesDriven,
      ] as const,
    () => ({
      attribute: attributePointsLeft(player.level, growth),
      skill: skillPointsLeft(player.level, run),
    }),
  )
  const suggested = remember(
    () => [player.level],
    () => suggestedAt(player.level),
  )
  const sheet = remember(
    () => [
      ...([player.level, run.equipped, growth.attributes, growth.worn] as const),
      ...([growth.passives, run.job, growth.mastery?.points] as const),
    ],
    () =>
      masterSheet(
        sheetOf(player.level, run.equipped, growth, player.head, run.job),
        growth.mastery,
      ),
  )
  const mastery = remember(
    () => [growth.mastery, player.level, run.ending.seen],
    () => masteryView(growth.mastery, player.level, run.ending.seen),
  )
  const ranks = remember(
    () => [run.skills, growth.ranks],
    () => Object.fromEntries(run.skills.map((id) => [id, rankOf(run, id)])) as GrowthData['ranks'],
  )
  const canRank = remember(
    () => [player.level, growth.ranks, growth.passives, run.skills, run.wedgesDriven, run.job],
    () => canRankNow(player.level, run),
  )
  const engraving = remember(
    () => [player.level, run.engravings],
    () => {
      const tier = nextEngraving(player.level, run.engravings)
      return tier && { level: tier.level, pair: [...tier.pair] }
    },
  )
  const sets = remember(
    () => [run.equipped, growth.worn, run.job],
    () =>
      SET_IDS.flatMap((set): WornSetData[] => {
        const slots = setSlots(run, set)
        return slots.length > 0
          ? [{ set, count: slots.length, active: setActive(run, set), slots }]
          : []
      }),
  )
  const bulk = remember(
    () => [run.bag, run.equipped, growth.worn],
    () => bulkOf(run),
  )
  const codex = remember(
    () => [growth.found],
    () => codexOf(growth.found),
  )
  return {
    get sets() {
      return sets()
    },
    get setStores() {
      return setStores(state)
    },
    get lootFilter() {
      return growth.lootFilter ?? 'all'
    },
    get bulk() {
      return bulk()
    },
    get offerAuto() {
      return run.bagBlocked && growth.autoSalvage === null
    },
    get codex() {
      return codex()
    },
    get mastery() {
      return mastery()
    },
    get points() {
      return points()
    },
    get attributes() {
      return growth.attributes
    },
    get attributeCap() {
      return attributeCapAt(player.level)
    },
    get suggested() {
      return suggested()
    },
    get sheet() {
      return sheet()
    },
    get ranks() {
      return ranks()
    },
    get branches() {
      return growth.branches
    },
    get passives() {
      return growth.passives
    },
    get canRank() {
      return canRank()
    },
    get engravings() {
      return run.engravings
    },
    get nextEngraving() {
      return engraving()
    },
    get skillSlots() {
      return player.skills.length > 3 ? 4 : 3
    },
    get worn() {
      return growth.worn as GrowthData['worn']
    },
    get stash() {
      return growth.stash as GrowthData['stash']
    },
    get autoSalvage() {
      return growth.autoSalvage
    },
    get goods() {
      return growth.goods
    },
    get quick() {
      return growth.quick
    },
    get goodCooldown01() {
      return growth.goodCooldown / GOOD_COOLDOWN_TICKS
    },
    get effects() {
      return effectsOf(state, run)
    },
    get foe() {
      return foeOf(state)
    },
    get atBell() {
      return atBell({ state, world })
    },
    get atForge() {
      return atForge({ state, world })
    },
    get atStash() {
      return atStash({ state, world })
    },
    get marks() {
      return growth.marks
    },
    get trail() {
      return run.trail
    },
    get travelLock() {
      return travelLock(state, run)
    },
  }
}

/** 해로운 것, 이로운 것, 뜨임의 차례다 */
function effectsOf({ player }: SimState, { growth }: RunState): EffectData[] {
  const own = growth.effects.map(({ id, left, total, stacks, amount }): EffectData => {
    const left01 = left === null ? 1 : left / Math.max(total, 1)
    return { id, left, left01, stacks, harmful: isAilment(id), amount }
  })
  const tempers = player.tempers.map(
    ({ kind, stage, left, left01, hits }): EffectData => ({
      ...{ id: `temper.${kind}`, left: hits === undefined ? left : null, left01 },
      ...{ stacks: 1, harmful: false, amount: stage },
    }),
  )
  return [
    ...own.filter(({ harmful }) => harmful),
    ...own.filter(({ harmful }) => !harmful),
    ...tempers,
  ]
}

function shownOn(enemy: EnemyState): FoeEffectData[] {
  const shown: FoeEffectData[] = SHOWN.map((id) => ({ id, left: statusLeft(enemy, id), stacks: 1 }))
  if (enemy.cracked) shown.push({ id: 'mark.cracked', ...enemy.cracked })
  return shown.filter(({ left }) => left > 0)
}

/** 상태를 띄울 적. 보이는 상태가 하나도 없으면 null이다 */
function foeOf({ player, enemies, tick }: SimState): FoeData | null {
  const cursor = player.aim ?? player
  let target: EntityRef | null = null
  let nearest = Number.POSITIVE_INFINITY
  enemies.items.forEach((enemy, index) => {
    if (!enemy.isTarget) return
    const away = distance(cursor, enemy)
    if (away > FOE.reach || away >= nearest) return
    nearest = away
    target = { index, gen: enemy.gen }
  })
  const { lastFoe } = player
  if (!target && lastFoe && tick - lastFoe.tick <= FOE.ticks) target = { ...lastFoe.target }
  const enemy = target && enemies.get(target)
  if (!target || !enemy?.isTarget) return null
  const effects = shownOn(enemy)
  return effects.length > 0 ? { target, effects } : null
}
