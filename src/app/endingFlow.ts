// 엔딩과 쐐기 의식을 입력, 저장, 도면에 잇는다(01의 14.4·15.2절). 순서와 시간은 sim의 `ending.ts`가 정한다.
import { GREAT_BELL } from '../data/world/courtyardTerrain.ts'
import { stageHere } from '../data/world/stages/index.ts'
import type { Command, EndingStep } from '../shared/types.ts'
import { withEnding } from '../sim/save/ending.ts'
import type { RunView, SimView } from '../sim/view.ts'
import type { DrawingPlan } from '../ui/ending/drawing.ts'
import { landOf } from '../ui/map/mapDraw.ts'
import type { SaveSlot } from './storage.ts'

/**
 * 엔딩에서는 담금 키와 약공격 키가 그 순서의 입력이 된다. 바꾼 키가 그대로 듣도록 명령에서 고른다.
 * 엔딩이 아니면 받은 것을 그대로 준다
 */
export function endingCommands(
  step: EndingStep | null | undefined,
  commands: readonly Command[],
): readonly Command[] {
  if (!step) return commands
  const isPressed = (command: Command) =>
    step === 'quench'
      ? command.type === 'use'
      : step === 'strike' && command.type === 'light' && command.down
  return (step === 'quench' || step === 'strike') && commands.some(isPressed)
    ? [{ type: 'endingInput', step }]
    : []
}

/** 칸에 남은 종의 혀 직전 상태에 엔딩을 본 것과 최고 등급만 더 적는다. 다른 회차의 저장이면 건드리지 않는다 */
export function recordEnding(slot: SaveSlot, runSeed: number, bells: number): 'saved' | 'failed' {
  const found = slot.load()
  if (found.status !== 'ok' || found.save.runSeed !== runSeed) return 'failed'
  return slot.write(withEnding(found.save, bells)).status === 'saved' ? 'saved' : 'failed'
}

/** 그을음 단에서 열려 있는 둑 */
const banksAt = (sootStage: number): Record<string, boolean> =>
  Object.fromEntries(
    stageHere().layout.banks.map(({ id, clearsAt }) => [id, sootStage <= clearsAt]),
  )

const common = (run: RunView, view: SimView) => ({
  ...{ land: landOf(run, view), rung: [...run.bells], trail: [...(run.growth?.trail ?? [])] },
  clock: { seconds: 0 },
})

/** 엔딩의 도면. 골짜기를 덮던 둑이 모두 빗금으로 남은 데서 시작해 고리가 지우며 간다 */
export const endingPlan = (run: RunView, view: SimView): DrawingPlan => ({
  ...common(run, view),
  ...{ kind: 'ending', origin: { x: GREAT_BELL.x, z: GREAT_BELL.z }, banksBefore: banksAt(3) },
})

/** 쐐기를 박은 뒤의 도면. `index`는 박은 쐐기의 순번(0~2)이다 */
export function ritualPlan(run: RunView, view: SimView, index: number): DrawingPlan {
  const plan = common(run, view)
  const { gates, start } = stageHere().layout
  const gate = gates.find(({ kind }) => kind === 'wedgeGate')?.at ?? start
  return {
    ...plan,
    ...{ kind: 'ritual', origin: { x: gate.x, z: gate.z }, banksBefore: banksAt(3 - index) },
    land: { ...plan.land, sootStage: 2 - index, banksOpen: banksAt(2 - index) },
  }
}
