import type { SimContext } from '../context.ts'

const EVERY_TICKS = 15

/** 4단계. 플레이어를 향한 흐름장을 15틱마다, 그리고 막힘이 바뀐 틱에 다시 만든다(06의 10.2절) */
export function updateFlowField({ state, flow }: SimContext): void {
  if (state.tick % EVERY_TICKS === 1 || flow.stale) flow.rebuild(state.player.x, state.player.z)
}
