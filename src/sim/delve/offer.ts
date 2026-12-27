// 입구가 내놓는 카드 셋과 들어갈 수 있는 깊이. 들어간 횟수가 시드라, 들어가기 전에는 몇 번을 열어도 같다.
import {
  DELVE_CLASH,
  DELVE_GATES,
  DELVE_MOUTH,
  DELVE_OPENS_AT,
  DELVE_REWARD,
  frontOf,
} from '../../data/delve.ts'
import { tierLevels } from '../../data/echo.ts'
import { LEVEL_MAX } from '../../data/levels.ts'
import {
  DELVE_HARD_IDS,
  DELVE_HELP_IDS,
  type DelveBonusId,
  type DelveEnd,
  type DelveGateId,
  type DelvePick,
} from '../../shared/delve.ts'
import { hash } from '../../shared/hash.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import { isThreatened } from '../ai/threat.ts'
import type { RunState } from '../pond/run.ts'
import type { SimState } from '../state.ts'
import type { DelveOfferData } from '../view.ts'
import { enemyLevels } from '../world/progress.ts'
import { shuffled } from './shuffle.ts'

export const PICKS = 3
const BONUS_IDS: readonly DelveBonusId[] = [
  ...(['bonus.gear', 'bonus.named', 'bonus.scrap', 'bonus.goods', 'bonus.xp'] as const),
]
const ENDS: readonly DelveEnd[] = ['boss.anvilBack', 'boss.millWheel', 'elites']

export const gateDefOf = (id: DelveGateId) => {
  const gate = DELVE_GATES.find((each) => each.id === id)
  if (!gate) throw new Error(`없는 입구다: ${id}`)
  return gate
}

/** 나와서 서는 자리. 쓰는 것의 가장자리 바로 밖이다 */
export const gateStand = (id: DelveGateId): Vec2 => frontOf(gateDefOf(id), DELVE_MOUTH.ahead + 2)

export function picksOf(run: DeepReadonly<RunState>): DelvePick[] {
  const seed = hash(run.runSeed, 'delve.picks', run.delveLog?.entered ?? 0)
  const hards = shuffled(DELVE_HARD_IDS, seed)
  const helps = shuffled(DELVE_HELP_IDS, seed)
  const bonuses = shuffled(BONUS_IDS, seed)
  return Array.from({ length: PICKS }, (_, i) => {
    const hard = hards[i]
    // 서로 지우는 짝이면 아직 쓰지 않은 다음 도움으로 바꾼다
    const clash = DELVE_CLASH.some(([a, b]) => a === hard && b === helps[i])
    return { hard, help: clash ? helps[PICKS + i] : helps[i], bonus: bonuses[i] }
  })
}

/** 이번 판의 시드와 끝 방. 끝 방은 차례로 돌아 셋을 고루 만난다 */
export function drawOf(run: DeepReadonly<RunState>): { seed: number; end: DelveEnd } {
  const entered = run.delveLog?.entered ?? 0
  const from = hash(run.runSeed, 'delve.end') % ENDS.length
  return { seed: hash(run.runSeed, 'delve', entered), end: ENDS[(from + entered) % ENDS.length] }
}

/** 고를 수 있는 가장 깊은 단계. 이야기는 0이다 */
export const mostDepth = ({ echo }: DeepReadonly<RunState>): number => echo?.tier ?? 0

/** 그 깊이의 일반 적 레벨. 이야기는 지금 못골 밖의 적과 같다 */
export const levelAt = (state: DeepReadonly<SimState>, depth: number): number =>
  depth > 0
    ? tierLevels(depth).common[0]
    : enemyLevels(state.land?.beaten.length ?? 0, state.player.level).common[1]
/** 상자의 아이템 레벨 */
export const chestLevel = (depth: number, level: number): number =>
  depth > 0 ? tierLevels(depth).chest : Math.min(level + 1, LEVEL_MAX)

export function delveLock(state: SimState, run: DeepReadonly<RunState>): DelveOfferData['lock'] {
  if (!run.done.includes(DELVE_OPENS_AT)) return 'shut'
  if (state.boss?.fighting) return 'boss'
  return isThreatened(state) || run.altar ? 'foe' : null
}

export const namedChance = (depth: number): number =>
  depth > 0
    ? DELVE_REWARD.named.echo + DELVE_REWARD.named.perTier * depth
    : DELVE_REWARD.named.story
