// 쓰러졌을 때와 스테이지를 깼을 때의 글. 상태에서 줄을 만든다.

import { nextStage, STAGES } from '../data/stages.ts'
import { STAGE_MAPS } from '../data/world/stages/index.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { BossId, PoiId, RattleId, SkillId } from '../shared/ids.ts'
import type { StageData, StageId } from '../shared/stages.ts'
import type { RunView } from '../sim/view.ts'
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

/** 깬 스테이지와 지금까지 한 것. `stageSummary`가 뷰에서 만든다 */
export interface PondSummary {
  stage: StageId
  /** 이제 갈 수 있는 스테이지. 마지막이면 null이다 */
  next: StageId | null
  /** 화면을 연 때에 떠나지 못하는 까닭. 갈 수 있으면 null이다 */
  lock: StageData['lock']
  boss: BossId
  /** 이 스테이지에서 울린 곁종과 연 상자. [한 것, 모두] */
  bells: readonly [number, number]
  camps: readonly [number, number]
  playTicks: number
  kills: number
  level: number
  /** 주운 장비의 수. 분해한 것도 센다 */
  items: number
  /** 지금 가진 쇳조각 */
  scrap: number
  skills: readonly SkillId[]
  rattles: readonly RattleId[]
}

type SummaryRun = Pick<
  RunView,
  | 'bells'
  | 'chests'
  | 'itemsTaken'
  | 'kills'
  | 'level'
  | 'playTicks'
  | 'rattles'
  | 'scrap'
  | 'skills'
  | 'stage'
>
/** 깬 스테이지의 마무리. 화면을 여는 때에 한 번 부른다 */
export function stageSummary(run: SummaryRun, stage: StageId): PondSummary {
  const { pois } = STAGE_MAPS[stage].layout
  const count = (kinds: readonly string[], done: readonly PoiId[]): [number, number] => {
    const all = pois.filter(({ kind }) => kinds.includes(kind))
    return [all.filter(({ id }) => done.includes(id)).length, all.length]
  }
  const { playTicks, kills, level, itemsTaken, scrap } = run
  return {
    ...{ stage, next: nextStage(stage), lock: run.stage?.lock ?? null, boss: STAGES[stage].boss },
    ...{ playTicks, kills, level, scrap, items: itemsTaken },
    bells: count(['sideBell'], run.bells),
    camps: count(['camp', 'moldPit'], run.chests),
    skills: [...run.skills],
    rattles: [...run.rattles],
  }
}

/** 이름에 `을/를`이나 `으로/로`를 붙인다. ㄹ 받침 뒤에는 `로`다 */
export function withParticle(name: string, kind: 'object' | 'toward'): string {
  const tail = (name.charCodeAt(name.length - 1) - 0xac00) % 28
  if (kind === 'object') return `${name}${tail === 0 ? '를' : '을'}`
  return `${name}${tail === 0 || tail === 8 ? '로' : '으로'}`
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
    { key: 'stageClear.boss', text: say(done.boss) },
    { key: 'stageClear.bells', text: done.bells.join('/') },
    { key: 'stageClear.camps', text: done.camps.join('/') },
  ]
}

export const gainedLines = ({ skills, rattles, items, scrap }: Readonly<PondSummary>): string[] => [
  // 이름을 모두 늘어놓으면 뒤 땅으로 갈수록 단추를 밀어낸다
  ...(skills.length > 0 ? [say('stageClear.skills', skills.length)] : []),
  ...(rattles.length > 0 ? [say('stageClear.rattles', rattles.length)] : []),
  say('clear.items', items),
  say('bag.scrap', scrap),
]
