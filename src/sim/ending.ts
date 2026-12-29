// 엔딩(01의 15.2절). 종이 백열에 닿으면 시간이 멈추고 담금과 치기를 한 번씩 받는다. 시간 제한도 실패도 없다.
// 이 상태가 있는 동안 sim은 틱 번호와 아래의 시계만 돌린다. 저장은 app이 `withEnding`으로 한다.

import { SIDE_BELLS } from '../data/bellNotes.ts'
import { ENDING_TICKS } from '../data/bellTongue.ts'
import type { Command, EndingStep, MenuCommand, Vec2 } from '../shared/types.ts'
import type { ForemanState } from './ai/foremanState.ts'
import { endBoil } from './combat/boil.ts'
import { setHeat } from './combat/heat.ts'
import type { SimContext } from './context.ts'
import { clearInput } from './player/intent.ts'
import { bestOf } from './save/ending.ts'
import { clearStage } from './stage/stage.ts'

/** 여섯 땅의 곁종 모두다 */
export const MOST_BELLS = SIDE_BELLS.length

export interface EndingState {
  step: EndingStep
  /** 이 단계에서 흐른 틱과 길이. 입력을 기다리거나 끝났으면 둘 다 0이다 */
  tick: number
  ticks: number
  bells: number
  best: number
  /** 먼동종의 자리 */
  bell: Vec2
  /** 담금을 시작할 때 종메에 있던 열기 */
  heat: number
}

const NEXT = { quenching: 'strike', striking: 'cracking', cracking: 'done' } as const

/** 12단계. 모든 적이 그 자리에 멈춘다 */
export function startEnding(ctx: SimContext, { poi }: ForemanState): void {
  const { state, world } = ctx
  const { player, run } = state
  if (state.ending) return
  const at = world.land?.layout.pois.find(({ id }) => id === poi)?.at ?? player
  const bells = Math.min(state.land?.rung.length ?? 0, MOST_BELLS)
  state.ending = {
    ...{ step: 'quench', tick: 0, ticks: 0, bells, heat: 0 },
    best: bestOf(run?.ending.bestBells ?? null, bells),
    bell: { x: at.x, z: at.z },
  }
  clearInput(player)
  player.quenchTarget = null
  if (run) run.use = null
  state.slowmoLeft = 0
  state.slowmoPhase = 0
  state.worldTickSpan = 1
  tell(ctx, state.ending)
}

function tell(ctx: SimContext, { step, bells, bell }: EndingState): void {
  ctx.emit({ type: 'endingStep', step, bells, x: bell.x, z: bell.z })
}

function enter(ctx: SimContext, ending: EndingState, step: EndingStep): void {
  ending.step = step
  ending.tick = 0
  ending.ticks = step in ENDING_TICKS ? ENDING_TICKS[step as keyof typeof ENDING_TICKS] : 0
  const { run, player } = ctx.state
  if (step === 'quenching') {
    ending.heat = player.heat
    endBoil(ctx, 'quench')
  }
  if (step === 'done' && run) {
    run.ending = { seen: true, bestBells: ending.best }
    clearStage(ctx, run, 'stage.greatFoundry', ending.bell)
  }
  tell(ctx, ending)
}

/** 순서가 맞는 입력만 듣고 나머지 명령은 흘려보낸다 */
export function hearEnding(
  ctx: SimContext,
  ending: EndingState,
  commands: readonly (Command | MenuCommand)[],
): void {
  for (const command of commands) {
    if (command.type !== 'endingInput' || command.step !== ending.step) continue
    enter(ctx, ending, command.step === 'quench' ? 'quenching' : 'striking')
  }
}

/** 엔딩의 한 틱. 멈춘 세계는 돌리지 않는다 */
export function tickEnding(ctx: SimContext, ending: EndingState, commands: readonly Command[]) {
  ctx.state.tick += 1
  ctx.state.worldTicks = false
  hearEnding(ctx, ending, commands)
  const { step } = ending
  if (step !== 'quenching' && step !== 'striking' && step !== 'cracking') return
  ending.tick += 1
  // 종메에 남은 열이 종의 금으로 천천히 빠져나간다
  if (step === 'quenching') setHeat(ctx, ending.heat * (1 - ending.tick / ending.ticks))
  if (ending.tick >= ending.ticks) enter(ctx, ending, NEXT[step])
}
