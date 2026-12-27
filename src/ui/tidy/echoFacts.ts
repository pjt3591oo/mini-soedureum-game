// 되울림의 단계와 벼린 단의 숫자를 글로 옮긴다. 숫자의 정본은 data/echo.ts다.
import {
  foremanMore,
  MASTERY_GAINS,
  TIER_PACK,
  tierDamage,
  tierHealth,
  tierLevels,
  tierNamed,
} from '../../data/echo.ts'
import type { MasteryId } from '../../shared/echo.ts'
import { type PondKey, say } from '../pondStrings.ko.ts'

/** 소수는 한 자리까지만 */
const short = (value: number) => String(Math.round(value * 10) / 10)
const percent = (share: number) => `+${short(share * 100)}%`

export function tierFacts(tier: number): { key: PondKey; text: string }[] {
  const { common, foreman } = tierLevels(tier)
  const { more, eliteBase, elitePerTier, twoFrom } = TIER_PACK
  return [
    { key: 'echo.foeLevel', text: `${common[0]}~${common[1]} / ${foreman}` },
    { key: 'echo.foeHealth', text: percent(tierHealth(tier) - 1) },
    { key: 'echo.foeDamage', text: percent(tierDamage(tier) - 1) },
    { key: 'echo.packs', text: percent(more * tier) },
    { key: 'echo.elites', text: `${eliteBase + elitePerTier * tier}%` },
    { key: 'echo.eliteTwo', text: say(tier >= twoFrom ? 'echo.two' : 'echo.one') },
    {
      key: 'echo.uniques',
      text: `${short(tierNamed('elite', tier) / 10)}% / ${short(tierNamed('chest', tier) / 10)}%`,
    },
    { key: 'echo.second', text: `${foremanMore(tier)}%` },
  ]
}

/** 지금까지 나눈 점수의 효과. 0점이면 한 점의 효과를 보인다 */
export function masteryLine(id: MasteryId, points: number): string {
  const n = Math.max(points, 1)
  const { edge, hide, haste, gather } = MASTERY_GAINS
  switch (id) {
    case 'mastery.edge':
      return say('mastery.edge.gain', percent(edge.power * n))
    case 'mastery.hide':
      return say('mastery.hide.gain', percent(hide.health * n), `+${hide.armor * n}`)
    case 'mastery.haste':
      return say(
        'mastery.haste.gain',
        percent(haste.attackSpeed * n),
        percent(haste.moveSpeed * n),
        percent(haste.cooldown * n),
      )
    case 'mastery.gather':
      return say('mastery.gather.gain', `+${short(gather.reach * n)} m`, `+${gather.scrap * n}%`)
  }
}
