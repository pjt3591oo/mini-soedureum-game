// 단계와 장비가 스킬에 얹는 몫(spec/growth.md의 5.1절). 회차가 없으면 표의 값 그대로다.
import { RANK } from '../../data/learnedSkills.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { SkillId } from '../../shared/ids.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { rankOf } from '../growth/state.ts'
import type { SimState } from '../state.ts'

/** 피해의 배수. 단계의 몫과 장비와 불씨의 몫을 더하고, 깊은 허파로 쓴 스킬이면 그만큼 곱한다 */
export function skillShare({ run, player }: Pick<SimState, 'run' | 'player'>, id: SkillId): number {
  if (!run) return 1
  const deep = player.uniqueWork?.deep?.includes(id) ? 1 + UNIQUE.deepLung.more : 1
  return (1 + (player.gear?.skillPower ?? 0) + RANK.power * (rankOf(run, id) - 1)) * deep
}

/** 재사용의 틱 */
export function cooldownOf(
  { run, player }: Pick<SimState, 'run' | 'player'>,
  id: SkillId,
  ticks: number,
): number {
  if (!run) return ticks
  const less = (player.gear?.cooldown ?? 0) + RANK.cooldown * (rankOf(run, id) - 1)
  const follows = id === 'skill.emberRain' && uniqueWorn(run, 'unique.rainFollower')
  const left = follows ? 1 - UNIQUE.rainFollower.cooldownLess : 1
  return Math.round(ticks * (1 - less) * left)
}
