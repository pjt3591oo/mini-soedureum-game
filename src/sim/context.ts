import type { SimEvent, SimEventBody } from '../shared/types.ts'
import type { EnemyState } from './ai/enemyState.ts'
import { createFlowField, type FlowField } from './ai/flowField.ts'
import { liveWorld } from './delve/world.ts'
import { hearBlessing } from './endless/hear.ts'
import { noteGoal } from './goals/note.ts'
import type { SimState } from './state.ts'
import { BodyIndex } from './world/spatialHash.ts'
import type { SimWorld } from './world/world.ts'

/** 모든 시스템이 받는 것. 상태가 아닌 `bodies`와 `flow`는 상태에서 다시 만들 수 있어 해시에 넣지 않는다 */
export interface SimContext {
  readonly state: SimState
  /** 지금의 문과 둑을 덮은 월드. 굴 안이면 굴의 것이다. 부를 때마다 고르므로 틱을 넘겨 들고 있지 않는다 */
  readonly world: SimWorld
  /** 때릴 수 있는 적의 색인. 2단계 뒤와 7단계 뒤에 다시 만든다. 번호는 `state.enemies.items`의 것이다 */
  readonly bodies: BodyIndex<EnemyState>
  readonly flow: FlowField
  /** 이벤트를 낸다. `tick`은 여기서 붙인다 */
  emit(event: SimEventBody): void
}

export function createContext(
  state: SimState,
  world: SimWorld,
  push: (event: SimEvent) => void,
): SimContext {
  const live = liveWorld(world, state)
  return {
    state,
    world: live,
    bodies: new BodyIndex(state.enemies.items),
    flow: createFlowField(live),
    emit(event) {
      push({ ...event, tick: state.tick } as SimEvent)
      const { run } = state
      if (!run) return
      noteGoal(state, run, event)
      const endless = run.delve?.endless
      if (endless) hearBlessing(state, endless, event)
    },
  }
}
