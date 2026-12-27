// 덕이 듣는 사건. 여기서는 적어 두기만 하고 다음 플레이어 틱의 `tickBlessings`가 터뜨린다.
// 덕의 타격은 모두 `field`로 나가고 여기서 `field`를 듣지 않으므로 덕이 덕을 부르지 않는다. 덕마다 기다리는 수에 상한이 있다.
import { BLESSING } from '../../data/endless.ts'
import { enemyOf, isElite } from '../../data/enemies.ts'
import type { BlessingId } from '../../shared/goals.ts'
import type { SimEventBody } from '../../shared/types.ts'
import type { SimState } from '../state.ts'
import { stackOf } from './build.ts'
import type { BlessingDue, EndlessState } from './state.ts'

/** 따로 적지 않은 덕이 한꺼번에 기다리는 수 */
const MOST = 3
const MOST_DUE: Partial<Record<BlessingId, number>> = {
  'blessing.corpseBlast': BLESSING.corpseBlast.perTick,
  'blessing.splitEdge': BLESSING.splitEdge.perTick,
  'blessing.finalBlow': 8,
}

function wait({ work }: EndlessState, due: BlessingDue): void {
  const { length } = work.due.filter(({ id }) => id === due.id)
  if (length < (MOST_DUE[due.id] ?? MOST)) work.due.push(due)
}

/** 쉬는 중이 아니면 이만큼 쉬게 하고 true다 */
export function rested({ work }: EndlessState, id: BlessingId, ticks: number): boolean {
  if (work.wait[id]) return false
  work.wait[id] = ticks
  return true
}

export function hearBlessing(state: SimState, endless: EndlessState, event: SimEventBody): void {
  const has = (id: BlessingId) => stackOf(endless, id) > 0
  const { player, enemies } = state
  const mine = { x: player.x, z: player.z, facing: player.facing }
  switch (event.type) {
    case 'hitLanded': {
      const { source, target, critical, lethal, step, facing } = event
      const enemy = enemies.items[target.index]
      const at = { x: enemy.x, z: enemy.z, facing }
      if (source === 'heavy' && has('blessing.groundSplit')) {
        if (rested(endless, 'blessing.groundSplit', BLESSING.groundSplit.every))
          wait(endless, { id: 'blessing.groundSplit', left: 1, ...mine })
      }
      if (source === 'light' && step === 2 && has('blessing.leapingSpark')) {
        if (rested(endless, 'blessing.leapingSpark', BLESSING.leapingSpark.every))
          wait(endless, { id: 'blessing.leapingSpark', left: 1, ...at, target: { ...target } })
      }
      if (critical && has('blessing.splitEdge')) {
        wait(endless, { id: 'blessing.splitEdge', left: 1, ...at, target: { ...target } })
      }
      const ends = source === 'heavy' || source === 'quench'
      if (ends && !lethal && has('blessing.finalBlow') && !enemyOf(enemy.id).boss) {
        const { share, more, elite } = BLESSING.finalBlow
        const limit = share + more * (stackOf(endless, 'blessing.finalBlow') - 1)
        if (enemy.health01 <= limit * (isElite(enemy) ? elite : 1)) {
          wait(endless, { id: 'blessing.finalBlow', left: 1, ...at, target: { ...target } })
        }
      }
      return
    }
    case 'enemyDied': {
      const { work } = endless
      if (event.source === 'debug') return
      if (has('blessing.ironRain')) {
        work.rain = Math.min(work.rain + 1, BLESSING.ironRain.kills)
      }
      if (event.source === 'field' || !has('blessing.corpseBlast')) return
      work.corpses += 1
      if (work.corpses < BLESSING.corpseBlast.kills) return
      work.corpses = 0
      const { x, z, facing } = event
      wait(endless, { id: 'blessing.corpseBlast', left: 1, x, z, facing })
      return
    }
    case 'rolled':
      if (has('blessing.hotStep'))
        wait(endless, { id: 'blessing.hotStep', left: BLESSING.hotStep.delay, ...mine })
      return
    case 'quenched':
      if (has('blessing.wideQuench')) {
        const { x, z } = event
        const left = BLESSING.wideQuench.delay
        wait(endless, { id: 'blessing.wideQuench', left, x, z, facing: 0 })
      }
      return
    case 'skillUsed':
      if (!has('blessing.skillEcho')) return
      if (rested(endless, 'blessing.skillEcho', BLESSING.skillEcho.every))
        wait(endless, { id: 'blessing.skillEcho', left: BLESSING.skillEcho.delay, ...mine })
      return
    case 'playerHurt':
      if (!has('blessing.thornPlate')) return
      if (rested(endless, 'blessing.thornPlate', BLESSING.thornPlate.every))
        wait(endless, { id: 'blessing.thornPlate', left: 1, ...mine })
      return
    case 'perfectDodge':
      if (has('blessing.dodgeStorm')) wait(endless, { id: 'blessing.dodgeStorm', left: 1, ...mine })
      return
    case 'flaskUsed':
      endless.wet = true
      if (has('blessing.boilingFlask'))
        wait(endless, { id: 'blessing.boilingFlask', left: 1, ...mine })
      return
  }
}
