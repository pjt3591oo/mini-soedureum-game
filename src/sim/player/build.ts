// 메머리와 방울, 그것이 만드는 규칙 값(06의 8.4절).

import { PASSIVES } from '../../data/passives.ts'
import { ROLL } from '../../data/player.ts'
import { BASE_RULES, type RuleSet } from '../../data/rules.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { AffixId, RattleId, SkillId } from '../../shared/ids.ts'
import { ENGRAVING_RULES } from '../growth/level.ts'
import { passiveRank } from '../growth/state.ts'
import type { RunState } from '../pond/run.ts'
import type { PlayerState } from './playerState.ts'

/** 지금 만들어 둔 방울. 센박, 옮겨붙는 뜨임, 재바람 주머니, 끓는 솥귀는 규칙 값이 아니라 훅으로 듣고, 풀무 허파는 둘 다다. 맞울림, 첫울음, 거꾸로 담금도 훅이 있다. 새것은 뒤에 더한다 */
export const READY_RATTLES: readonly RattleId[] = [
  'rattle.downbeat',
  'rattle.twiceQuench',
  'rattle.spreadingTemper',
  'rattle.ashWindPouch',
  'rattle.boilingLug',
  'rattle.bellowsLung',
  'rattle.emberIron',
  'rattle.counterRing',
  'rattle.firstCry',
  'rattle.farChain',
  'rattle.reverseQuench',
  'rattle.oldTemperStone',
]

const CHANGES: Partial<Record<RattleId, Partial<RuleSet>>> = {
  'rattle.twiceQuench': { quenchHeatShare: 0.5, explosionMul: 0.7 },
  'rattle.bellowsLung': { fixedCharge: true },
  'rattle.emberIron': { decayFloor: 250 },
  'rattle.counterRing': { dodgeHeat: 250 },
  'rattle.farChain': { quenchRange: 7, executeMul: 0.8 },
  'rattle.reverseQuench': { temperStageCap: 1 },
  'rattle.oldTemperStone': { temperWear: 'hits' },
}

/** 규칙 값을 바꾸는 성장. 연습장에는 없다 */
type Grown = Pick<RunState, 'engravings' | 'growth' | 'equipped'>

/** 낀 장비의 규칙형 접사. 여럿이면 가장 큰 값 하나만 듣는다(02의 12.2절) */
const strongest = ({ equipped }: Grown, id: AffixId): number =>
  Math.max(
    0,
    ...Object.values(equipped).flatMap(({ affixes }) =>
      affixes.flatMap((each) => (each.id === id ? [each.value] : [])),
    ),
  )

/** 규칙 값을 처음부터 다시 만든다. 방울, 문양, 지속 효과, 장비의 규칙형 접사의 차례다 */
export function rebuildRules(player: PlayerState, grown?: Grown): void {
  player.rules = { ...BASE_RULES }
  for (const id of player.wornRattles) Object.assign(player.rules, CHANGES[id])
  if (!grown) return
  for (const id of grown.engravings) if (id) Object.assign(player.rules, ENGRAVING_RULES[id])
  player.rules.quenchRange += PASSIVES.longArm[passiveRank(grown, 'passive.longArm')]
  const breath = PASSIVES.evenBreath[passiveRank(grown, 'passive.evenBreath')]
  // 접사의 열기는 화면의 단위이고 규칙 값은 0.1 단위다
  player.rules.heavyHeat += 10 * strongest(grown, 'affix.heavyHeat')
  player.rules.mediumFieldMul += strongest(grown, 'affix.fieldDuration') / 100
  if (breath > 0) player.rollTicks = Math.round(ROLL.rechargeTicks * (1 - breath))
  else delete player.rollTicks
}

/** 고리를 바꾸고 규칙 값을 다시 만든다. 같은 방울은 하나만 찬다 */
export function wearRattle(
  player: PlayerState,
  ring: number,
  rattle: RattleId | null,
  grown?: Grown,
): void {
  player.rings = player.rings.map((worn, i) => {
    if (i === ring) return rattle
    return worn === rattle ? null : worn
  })
  player.wornRattles = player.rings.filter((each) => each !== null)
  rebuildRules(player, grown)
}

/**
 * 스킬을 칸에 든다. 이미 다른 칸에 있으면 두 칸을 바꾼다. 칸의 객체가 스킬과 함께 옮겨 다니므로 남은 재사용은
 * 그대로고, 어느 칸에도 들지 않은 동안에도 줄어든다(`benched`)
 */
export function wearSkill(player: PlayerState, slot: SkillSlotIndex, id: SkillId): void {
  const from = player.skills.findIndex((each) => each.id === id)
  if (from === slot) return
  const old = player.skills[slot]
  const benched = player.benched ?? []
  const fresh = { id, cooldownLeft: 0, cooldownTicks: 0 }
  const next = from >= 0 ? player.skills[from] : (benched.find((each) => each.id === id) ?? fresh)
  player.skills = player.skills.map((each, i) => (i === slot ? next : i === from ? old : each))
  const left = benched.filter((each) => each !== next)
  if (from < 0 && old.cooldownLeft > 0) left.push(old)
  if (left.length > 0) player.benched = left
  else delete player.benched
  // 눌러 둔 것은 그 칸에 있던 스킬이다
  if (player.buffer?.intent === 'skill') player.buffer = null
}

/** 칸을 비운다. 남은 재사용은 내린 뒤에도 줄어든다 */
export function doffSkill(player: PlayerState, slot: number): void {
  const old = player.skills[slot]
  if (old.cooldownLeft > 0) player.benched = [...(player.benched ?? []), old]
  player.skills = player.skills.with(slot, { id: null, cooldownLeft: 0, cooldownTicks: 0 })
  if (player.buffer?.intent === 'skill') player.buffer = null
}

export const wears = (player: PlayerState, rattle: RattleId): boolean =>
  player.wornRattles.includes(rattle)
