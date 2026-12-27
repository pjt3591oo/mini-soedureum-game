// 바닥 없는 거푸집에서 층마다의 세기와 시드, 덕의 카드를 정하는 순수한 함수들.

import { DELVE_CLASH } from '../../data/delve.ts'
import { itemLevelMost } from '../../data/echo.ts'
import { BLESSING, ENDLESS, mostOf } from '../../data/endless.ts'
import {
  DELVE_HARD_IDS,
  DELVE_HELP_IDS,
  type DelveEnd,
  type DelvePick,
} from '../../shared/delve.ts'
import { BLESSING_IDS, type BlessingId, type BlessingStack } from '../../shared/goals.ts'
import { hash } from '../../shared/hash.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { shuffled } from '../delve/shuffle.ts'
import type { GearStats } from '../growth/gear.ts'
import type { RunState } from '../pond/run.ts'
import type { SimState } from '../state.ts'
import type { EndlessState } from './state.ts'

type Runs = DeepReadonly<RunState>
type Now = DeepReadonly<EndlessState>

export const isBossFloor = (floor: number): boolean => floor % ENDLESS.bossEvery === 0

export const floorSeed = (run: Runs, { descent, floor }: Pick<Now, 'descent' | 'floor'>): number =>
  hash(run.runSeed, 'endless', descent, floor)

/** 다섯 층마다 두 보스가 번갈아 선다 */
export function floorEnd(run: Runs, { descent, floor }: Pick<Now, 'descent' | 'floor'>): DelveEnd {
  if (!isBossFloor(floor)) return 'elites'
  const turn = hash(run.runSeed, 'endless.boss', descent) + floor / ENDLESS.bossEvery
  return turn % 2 === 0 ? 'boss.anvilBack' : 'boss.millWheel'
}

/** 층의 조건. 덤은 쓰지 않는다 */
export function floorPick(seed: number): DelvePick {
  const [hard] = shuffled(DELVE_HARD_IDS, seed)
  const helps = shuffled(DELVE_HELP_IDS, seed)
  const help = helps.find((id) => !DELVE_CLASH.some(([a, b]) => a === hard && b === id))
  return { hard, help: help ?? helps[0], bonus: 'bonus.xp' }
}

export const stackOf = (endless: Now | undefined, id: BlessingId): number =>
  endless?.blessings.find((each) => each.id === id)?.stack ?? 0

/** 앞의 열다섯은 싸움을 바꾸고 나머지는 숫자를 올린다 */
export const TURNING = BLESSING_IDS.slice(0, BLESSING_IDS.indexOf('blessing.heavyHand'))
const CARDS = 3

/** 고를 셋. 둘은 싸움을 바꾸는 것이다. 다 겹친 것은 나오지 않는다 */
export function blessingsFor(seed: number, endless: Now): BlessingStack[] {
  const open = shuffled(BLESSING_IDS, hash(seed, 'blessing')).filter(
    (id) => stackOf(endless, id) < mostOf(id),
  )
  const turning = open.filter((id) => TURNING.includes(id)).slice(0, CARDS - 1)
  const rest = open.filter((id) => !turning.includes(id))
  const plain = rest.filter((id) => !TURNING.includes(id))
  const cards = [...turning, ...plain, ...rest.filter((id) => !plain.includes(id))].slice(0, CARDS)
  // 모두 다 찬 판이라도 내려갈 수는 있어야 한다
  const shown = cards.length > 0 ? cards : (['blessing.thickHide'] as const)
  return shown.map((id) => ({ id, stack: Math.min(stackOf(endless, id) + 1, mostOf(id)) }))
}

export const withBlessing = (endless: Now, { id, stack }: BlessingStack): BlessingStack[] =>
  stackOf(endless, id) > 0
    ? endless.blessings.map((each) => (each.id === id ? { id, stack } : { ...each }))
    : [...endless.blessings.map((each) => ({ ...each })), { id, stack }]

/** 숫자가 오르는 덕을 장비의 수치에 얹는다 */
export function withBlessings(stats: GearStats, endless: Now | undefined): GearStats {
  if (!endless || endless.blessings.length === 0) return stats
  const { heavyHand, thickHide, warmBlood, quickHands, lightFeet, sharpEye } = BLESSING
  const of = (id: BlessingId) => stackOf(endless, id)
  const [light, sharp, thick] = [
    of('blessing.lightFeet'),
    of('blessing.sharpEye'),
    of('blessing.thickHide'),
  ]
  return {
    ...stats,
    power: stats.power * (1 + heavyHand.power * of('blessing.heavyHand')),
    healthMax: Math.round(stats.healthMax * (1 + thickHide.health * thick)),
    armor: stats.armor + thickHide.armor * thick,
    healOnKill: stats.healOnKill + warmBlood.heal * of('blessing.warmBlood'),
    cooldown: stats.cooldown + quickHands.cooldown * of('blessing.quickHands'),
    moveSpeed: stats.moveSpeed + lightFeet.moveSpeed * light,
    attackSpeed: stats.attackSpeed + lightFeet.attackSpeed * light,
    crit: stats.crit + sharpEye.crit * sharp,
    critDamage: stats.critDamage + sharpEye.critDamage * sharp,
  }
}

// ── 보상의 세기. 적은 끝없이 세지지만 장비는 연 되울림까지다 ──

/** 보상이 따르는 되울림의 단계. 도전 굴과 골짜기에서는 `tier` 그대로다 */
export const lootTier = ({ run }: DeepReadonly<Pick<SimState, 'run'>>, tier: number): number =>
  run?.delve?.endless ? Math.min(tier, run.echo?.open ?? 0) : tier
export const lootLevel = ({ run }: DeepReadonly<Pick<SimState, 'run'>>, level: number): number =>
  run?.delve?.endless ? Math.min(level, itemLevelMost(run.echo?.open ?? 0)) : level
