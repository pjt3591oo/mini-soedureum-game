// 덕의 한 줄. 겹마다의 수를 data/endless.ts에서 셈해 끼운다. DOM을 모른다.
import { BLESSING, mostOf, powerAt } from '../../data/endless.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { BlessingId } from '../../shared/goals.ts'
import { say } from '../pondStrings.ko.ts'

const pct = (share: number) => Math.round(share * 100)
const round = (value: number) => Math.round(value * 10) / 10

/** 그 겹에서의 `{0}`과 `{1}` */
export function factsOf(id: BlessingId, stack: number): (number | string)[] {
  const name = id.slice('blessing.'.length) as keyof typeof BLESSING
  switch (name) {
    case 'corpseBlast':
    case 'ironRain':
      return [pct(powerAt(BLESSING[name], stack)), BLESSING[name].kills]
    case 'leapingSpark':
    case 'dodgeStorm':
      return [pct(powerAt(BLESSING[name], stack)), BLESSING[name].count]
    case 'finalBlow':
      return [pct(BLESSING.finalBlow.share + BLESSING.finalBlow.more * (stack - 1))]
    case 'coldBreath': {
      const { ticks, more, every } = BLESSING.coldBreath
      return [round((ticks + more * (stack - 1)) / TICKS_PER_SEC), every / TICKS_PER_SEC]
    }
    case 'lastCoal':
      return [stack, pct(BLESSING.lastCoal.health)]
    case 'heavyHand':
      return [pct(BLESSING.heavyHand.power * stack)]
    case 'thickHide':
      return [pct(BLESSING.thickHide.health * stack), BLESSING.thickHide.armor * stack]
    case 'warmBlood':
      return [round(BLESSING.warmBlood.heal * stack)]
    case 'quickHands':
      return [pct(BLESSING.quickHands.cooldown * stack)]
    case 'lightFeet':
      return [
        pct(BLESSING.lightFeet.moveSpeed * stack),
        pct(BLESSING.lightFeet.attackSpeed * stack),
      ]
    case 'sharpEye':
      return [pct(BLESSING.sharpEye.crit * stack), pct(BLESSING.sharpEye.critDamage * stack)]
    default:
      return [pct(powerAt(BLESSING[name], stack))]
  }
}
export const effectOf = (id: BlessingId, stack: number): string =>
  say(`${id}.effect`, ...factsOf(id, stack))
export const stackText = (id: BlessingId, stack: number): string =>
  say('endless.stackOf', stack, mostOf(id))
