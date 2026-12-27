// 쓰러졌을 때와 쐐기 셋을 다 박았을 때의 글. 상태에서 줄을 만든다.

import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { BossId, ForemanId, PoiId, RattleId, SkillId } from '../shared/ids.ts'
import { type PondKey, say, sayIfAny } from './pondStrings.ko.ts'

/** 울린 곁종이 없으면 시작 못이다(01의 8.5절) */
export function reviveLine(bell: PoiId | null, boss: BossId | null = null): string {
  // 도편수와 싸우다 쓰러졌으면 종이 아니라 터의 어귀다
  if (boss) return say('fallen.yard', say(boss))
  const name = bell && sayIfAny(bell)
  return name ? say('fallen.at', name) : say('fallen.start')
}

/** 거듭 쓰러지면 도편수가 약해진 채 시작한다. 말하지 않으면 알 수 없다 */
export const scarLine = (boss: BossId | null, scar: number): string | null =>
  boss && scar > 0 ? say('fallen.weak', say(boss), scar) : null

/** 이번 회차에 한 것 */
export interface PondSummary {
  playTicks: number
  kills: number
  level: number
  bells: number
  /** 식힌 도편수. `ordered`면 식힌 차례다 */
  bosses: readonly ForemanId[]
  ordered: boolean
  /** 주운 장비의 수. 분해한 것도 센다 */
  items: number
  /** 지금 가진 쇳조각 */
  scrap: number
  skills: readonly SkillId[]
  rattles: readonly RattleId[]
}

export interface ResultLine {
  key: PondKey
  text: string
}

/** 틱을 `분 초`로 */
export function echoClock(ticks: number): string {
  const seconds = Math.floor(ticks / TICKS_PER_SEC)
  return say('clear.minutes', Math.floor(seconds / 60), String(seconds % 60).padStart(2, '0'))
}

export function summaryLines(done: Readonly<PondSummary>): ResultLine[] {
  return [
    { key: 'clear.time', text: echoClock(done.playTicks) },
    { key: 'clear.kills', text: String(done.kills) },
    { key: 'clear.level', text: String(done.level) },
    { key: 'clear.bells', text: String(done.bells) },
  ]
}

export const gainedLines = ({ skills, rattles, items, scrap }: Readonly<PondSummary>): string[] => [
  ...[...skills, ...rattles].flatMap((id) => sayIfAny(id) ?? []),
  say('clear.items', items),
  say('bag.scrap', scrap),
]
