// 벼린 단. 엔딩을 본 회차에서 최고 레벨 뒤의 경험치가 단을 채우고, 단마다 점수 하나를 네 갈래에 나눈다.
import {
  isMastery,
  MASTERY_CAPS,
  MASTERY_GAINS,
  MASTERY_MOST,
  MASTERY_SCRAP,
  masteryXp,
} from '../../data/echo.ts'
import { LEVEL_MAX } from '../../data/levels.ts'
import {
  MASTERY_IDS,
  type MasteryData,
  type MasteryId,
  type MasteryPoints,
  type MasterySave,
} from '../../shared/echo.ts'
import type { StatLineData, StatPart } from '../../shared/growth.ts'
import type { SheetStatId } from '../../shared/growthIds.ts'
import type { DeepReadonly, RejectReason } from '../../shared/types.ts'
import type { GearStats } from '../growth/gear.ts'

type Mastery = DeepReadonly<MasterySave> | undefined

export const noMastery = (): MasteryPoints => ({
  'mastery.edge': 0,
  'mastery.hide': 0,
  'mastery.haste': 0,
  'mastery.gather': 0,
})

export const masteryLeft = ({ rank, points }: DeepReadonly<MasterySave>): number =>
  rank - MASTERY_IDS.reduce((sum, id) => sum + points[id], 0)

/** 경험치를 더한다. `scrapped`는 점수 대신 쇳조각이 된 단의 수다. 새 객체를 돌려준다 */
export function gainMastery(
  before: Mastery,
  amount: number,
): { mastery: MasterySave; ranked: number[]; scrapped: number } {
  let rank = before?.rank ?? 0
  let xp = (before?.xp ?? 0) + amount
  let scrapped = 0
  const ranked: number[] = []
  while (xp >= masteryXp(rank)) {
    xp -= masteryXp(rank)
    if (rank < MASTERY_MOST) ranked.push(++rank)
    else scrapped += 1
  }
  return { mastery: { rank, xp, points: { ...noMastery(), ...before?.points } }, ranked, scrapped }
}

/** 점수를 나눈다. 못 나누면 까닭을 준다 */
export function spendMastery(
  now: Mastery,
  id: MasteryId,
  points: number,
): MasterySave | RejectReason {
  if (!isMastery(id) || !Number.isInteger(points) || points < 1) return 'invalid'
  if (!now) return 'unavailable'
  if (points > masteryLeft(now)) return 'points'
  const next = now.points[id] + points
  if (next > MASTERY_CAPS[id]) return 'cap'
  return { ...now, points: { ...now.points, [id]: next } }
}

/** 장비의 수치에 벼린 단을 얹는다. 나눈 점수가 없으면 받은 것을 그대로 준다 */
export function withMastery(stats: GearStats, mastery: Mastery): GearStats {
  if (!mastery || masteryLeft(mastery) === mastery.rank) return stats
  const { points } = mastery
  const { edge, hide, haste, gather } = MASTERY_GAINS
  const quick = points['mastery.haste']
  return {
    ...stats,
    power: stats.power * (1 + edge.power * points['mastery.edge']),
    healthMax: stats.healthMax + healthMore(stats.healthMax, points['mastery.hide']),
    armor: stats.armor + hide.armor * points['mastery.hide'],
    attackSpeed: stats.attackSpeed + haste.attackSpeed * quick,
    moveSpeed: stats.moveSpeed + haste.moveSpeed * quick,
    cooldown: stats.cooldown + haste.cooldown * quick,
    scrapGain: stats.scrapGain + gather.scrap * points['mastery.gather'],
  }
}
/** 정수로 맞춘다 */
const healthMore = (health: number, points: number): number =>
  Math.round(health * MASTERY_GAINS.hide.health * points)

/** 줍는 거리에 더하는 m */
export const reachMore = (mastery: Mastery): number =>
  mastery ? MASTERY_GAINS.gather.reach * mastery.points['mastery.gather'] : 0

/** 세부 수치의 줄마다 벼린 단의 몫을 더한다 */
export function masterSheet(
  lines: StatLineData[],
  mastery: DeepReadonly<Pick<MasterySave, 'points'>> | null | undefined,
): StatLineData[] {
  if (!mastery || MASTERY_IDS.every((id) => mastery.points[id] === 0)) return lines
  const { points } = mastery
  const { edge, hide, haste, gather } = MASTERY_GAINS
  const quick = points['mastery.haste']
  const shareOf = ({ id, value }: StatLineData): [MasteryId, number] | null => {
    const shares: Partial<Record<SheetStatId, [MasteryId, number]>> = {
      'sheet.power': ['mastery.edge', value * edge.power * points['mastery.edge']],
      'sheet.healthMax': ['mastery.hide', healthMore(value, points['mastery.hide'])],
      'sheet.armor': ['mastery.hide', hide.armor * points['mastery.hide']],
      'sheet.attackSpeed': ['mastery.haste', haste.attackSpeed * quick],
      'sheet.moveSpeed': ['mastery.haste', haste.moveSpeed * quick],
      'sheet.cooldown': ['mastery.haste', haste.cooldown * quick],
      'sheet.scrapGain': ['mastery.gather', (gather.scrap / 100) * points['mastery.gather']],
    }
    return shares[id] ?? null
  }
  return lines.map((line) => {
    const share = shareOf(line)
    if (!share || share[1] === 0) return line
    const part: StatPart = { source: { from: 'mastery', id: share[0] }, amount: share[1] }
    return { ...line, value: line.value + share[1], parts: [...line.parts, part] }
  })
}

/** 화면이 읽는 것. 엔딩을 보고 최고 레벨이거나, 이미 모은 것이 있으면 있다 */
export function masteryView(now: Mastery, level: number, seen: boolean): MasteryData | null {
  if (!now && !(seen && level >= LEVEL_MAX)) return null
  const { rank, xp, points } = now ?? { rank: 0, xp: 0, points: noMastery() }
  return {
    ...{ rank, xp01: xp / masteryXp(rank), points: { ...points }, caps: MASTERY_CAPS },
    left: masteryLeft({ rank, xp, points }),
    full: rank >= MASTERY_MOST,
  }
}

export const masteryScrap = (scrapped: number): number => scrapped * MASTERY_SCRAP
