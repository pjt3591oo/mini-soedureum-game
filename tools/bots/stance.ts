// 스킬 교체와 모루 서기를 쓰는 손. 다른 봇에 덧씌운다. 분포를 재는 봇은 쓰지 않는다. 앞서 잰 값과 견줄 수 있어야 한다.
import type { SkillId } from '../../src/shared/ids.ts'
import type { Command, MenuCommand } from '../../src/shared/types.ts'
import type { SimView } from '../../src/sim/view.ts'
import { overlapsShape } from '../../src/sim/world/shapes.ts'
import type { Bot } from './bot.ts'

const STANCE: SkillId = 'skill.anvilStance'
/** 판정까지 이만큼 남은 예고를 받는다(틱). 자세는 3틱 뒤부터 24틱 동안 받는다 */
const CATCH = { from: 8, to: 20 }
const PRESS_AGAIN = 30

/** 모루 서기를 첫 칸에 든다. 그럴 일이 없거나 잠겨 있으면 null이다 */
export function takeStance({ player, run }: SimView): MenuCommand | null {
  if (!run?.skills.includes(STANCE) || run.skillLock || player.health <= 0) return null
  return player.skills[0].id === STANCE ? null : { type: 'equipSkill', slot: 0, skill: STANCE }
}

/** 몸에 닿을 예고가 차기 직전에 구르지 않고 받는다. 나머지는 `bot`이 한다 */
export function withStance(bot: Bot): Bot {
  let pressedAt = -PRESS_AGAIN
  return (view) => {
    const commands = bot(view)
    const { player, hazards, time } = view
    const slot = player.skills.findIndex(({ id, cooldownLeft }) => id === STANCE && !cooldownLeft)
    if (slot < 0 || time.tick - pressedAt < PRESS_AGAIN) return commands
    const comes = hazards.some(({ alive, attack, shape, x, z, facing, total, elapsed }) => {
      const left = total - elapsed
      if (!alive || !shape || attack === 'attack.coldBlast') return false
      if (left < CATCH.from || left > CATCH.to) return false
      return overlapsShape(shape, x, z, facing, player.x, player.z, 0.3)
    })
    if (!comes) return commands
    pressedAt = time.tick
    const kept = commands.filter(({ type }: Command) => type !== 'roll' && type !== 'skill')
    return [...kept, { type: 'skill', slot: slot as 0 | 1 | 2 }]
  }
}
