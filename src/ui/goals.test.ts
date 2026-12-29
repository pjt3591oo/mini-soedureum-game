import { beforeEach, expect, test } from 'vitest'
import { journeyOf } from '../data/journey.ts'
import { STAGES } from '../data/stages.ts'
import { enterStage, STAGE_MAPS } from '../data/world/stages/index.ts'
import type { PoiId } from '../shared/ids.ts'
import { STAGE_IDS, type StageId } from '../shared/stages.ts'
import { goalOf, type PondProgress, wayTo } from './goals.ts'
import { MAP_STRINGS } from './map/mapStrings.ko.ts'
import { sayIfAny } from './pondStrings.ko.ts'

const START: PondProgress = {
  ...{ coldGateOpen: false, bells: [], chests: [], done: [], rackTaken: false },
  ...{ wedge: 'none', wedgeFrom: null, stage: { cleared: [] } },
}
beforeEach(() => enterStage('stage.pond'))

/** 할 일 하나를 끝낸 진행 */
function after(now: PondProgress, { use, poi }: ReturnType<typeof journeyOf>['steps'][number]) {
  if (use === 'coldGate') return { ...now, coldGateOpen: true }
  if (use === 'rack') return { ...now, rackTaken: true }
  const key = use === 'bell' ? 'bells' : use === 'chest' ? 'chests' : 'done'
  return { ...now, [key]: [...now[key], poi as PoiId] }
}

test.each(STAGE_IDS)('%s: 할 일이 끝 보스까지 한 줄로 이어지고 글이 다 있다', (id) => {
  enterStage(id)
  const { steps, socket, exit } = journeyOf(STAGE_MAPS[id])
  expect(steps.length).toBeGreaterThan(4)
  let now = START
  const seen: (string | undefined)[] = []
  for (const step of steps) {
    seen.push(goalOf(now)?.goal)
    now = after(now, step)
  }
  expect(seen).toEqual(steps.map(({ goal }) => goal))
  expect(steps.at(-1)?.poi).toBe(STAGES[id].yard)
  const words = [...seen.map((goal) => `goal.${goal}`), ...steps.map(({ poi }) => poi ?? id)]
  expect(words.filter((key) => sayIfAny(key) === null && !Object.hasOwn(MAP_STRINGS, key))).toEqual(
    [],
  )

  expect(socket !== null).toBe(STAGES[id].wedge)
  if (socket) {
    const wedgeFrom = STAGES[id].boss as 'boss.charMother'
    expect(goalOf({ ...now, wedge: 'held', wedgeFrom })).toEqual({ goal: 'seatWedge', at: socket })
    expect(goalOf({ ...now, wedge: 'seated', wedgeFrom })?.goal).toBe('driveWedge')
  }
  const cleared = goalOf({ ...now, stage: { cleared: [id] } })
  expect(cleared).toEqual(exit && { goal: 'stageExit', at: { x: exit.x, z: exit.z } })
})

test('앞의 것을 지나쳤으면 되돌리지 않고, 다른 땅의 쐐기는 여기서 권하지 않는다', () => {
  const { steps } = journeyOf(STAGE_MAPS['stage.pond'])
  expect(goalOf(after(START, steps[2]))?.goal).toBe(steps[3].goal)
  enterStage('stage.charWood')
  const held = { ...START, wedge: 'held', wedgeFrom: 'boss.greatBellows' } as const
  expect(goalOf(held)?.goal).toBe(journeyOf(STAGE_MAPS['stage.charWood']).steps[0].goal)
})

test('할 일로 걷는 쪽을 화면의 각도로 가리키고, 가까우면 거둔다', () => {
  for (const id of STAGE_IDS as readonly StageId[]) {
    enterStage(id)
    const { start } = STAGE_MAPS[id].layout
    const at = journeyOf(STAGE_MAPS[id]).steps.at(-1)?.at ?? start
    expect(wayTo(at, start)).toMatch(/^-?\d+:\d+$/)
    // 걷는 거리는 곧은 거리보다 짧을 수 없다. 5 m로 끊은 만큼은 봐준다
    const far = Number(wayTo(at, start).split(':')[1])
    expect(far).toBeGreaterThan(Math.hypot(at.x - start.x, at.z - start.z) - 3)
    expect(wayTo(at, { x: at.x + 4, z: at.z + 4 })).toBe('')
  }
})
