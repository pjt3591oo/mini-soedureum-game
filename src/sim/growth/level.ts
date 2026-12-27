// 경험치와 레벨, 문양(01의 11절).
import { LEVEL_MAX, XP_TO_NEXT } from '../../data/levels.ts'
import type { RuleSet } from '../../data/rules.ts'
import type { EngravingId } from '../../shared/ids.ts'
import { ENGRAVING_TIERS } from '../save/catalog.ts'
import type { SaveData } from '../save/schema.ts'

/** `xp`는 지금 레벨에서 모은 만큼이다(06의 12.1절) */
export type LevelState = Pick<SaveData, 'level' | 'xp'>
type Engravings = Readonly<SaveData['engravings']>

/** `reached`는 이번에 닿은 레벨을 차례로 담는다. 마지막 레벨에서는 경험치를 모으지 않는다 */
export function gainXp(
  { level, xp }: Readonly<LevelState>,
  amount: number,
): LevelState & { reached: number[] } {
  const reached: number[] = []
  let at = level
  let left = xp + amount
  while (at < LEVEL_MAX && left >= XP_TO_NEXT[at - 1]) {
    left -= XP_TO_NEXT[at - 1]
    at += 1
    reached.push(at)
  }
  return { level: at, xp: at < LEVEL_MAX ? left : 0, reached }
}

/** 경험치 막대. 마지막 레벨이면 가득이다 */
export const xp01 = ({ level, xp }: Readonly<LevelState>): number =>
  level < LEVEL_MAX ? xp / XP_TO_NEXT[level - 1] : 1

/** 문양이 바꾸는 규칙 값(06의 8.4절). 깊은 담금과 고른 끓음은 빈 값이고 훅으로 듣는다(quench.ts, boil.ts) */
export const ENGRAVING_RULES: Partial<Record<EngravingId, Partial<RuleSet>>> = {
  'engraving.afterglow': { decayGraceTicks: 240 },
  'engraving.strongFire': { killHeat: 140 },
  'engraving.deepQuench': {},
  'engraving.wideQuench': { explosionRadiusAdd: 1.5 },
  'engraving.longTemper': { temperTicks: 1_800 },
  'engraving.layeredTemper': { temperSlots: 3 },
  'engraving.longBoil': { boilTicks: 540 },
  'engraving.evenBoil': {},
  'engraving.whiteMastery': { whiteFrom: 'yellow' },
  'engraving.redMastery': { heatedFrom: 250, heatedCost: 70 },
}

/** 다음에 고를 문양의 레벨과 두 선택지. 쌓였으면 낮은 레벨부터다. 고를 것이 없으면 null */
export function nextEngraving(
  level: number,
  engravings: Engravings,
): (typeof ENGRAVING_TIERS)[number] | null {
  const tier = ENGRAVING_TIERS.find((_, i) => engravings[i] === null)
  if (!tier || tier.level > level) return null
  return tier.pair.some((id) => ENGRAVING_RULES[id]) ? tier : null
}

/** 새긴 뒤의 다섯 칸. 이미 새긴 레벨은 곁종 정비에서만 다시 고른다. 새길 수 없으면 null */
export function engrave(
  level: number,
  engravings: Engravings,
  id: EngravingId,
  atBell: boolean,
): SaveData['engravings'] | null {
  const index = ENGRAVING_TIERS.findIndex(({ pair }) => pair.includes(id))
  if (index < 0 || !ENGRAVING_RULES[id]) return null
  const fresh = nextEngraving(level, engravings) === ENGRAVING_TIERS[index]
  if (!fresh && (engravings[index] === null || !atBell)) return null
  return engravings.with(index, id)
}
