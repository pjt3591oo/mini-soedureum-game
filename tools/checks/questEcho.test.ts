// 되울림의 의뢰(01의 12.9절). 다섯 종류를 판에서 떼어 끝까지 하고 받는다. 사냥과 되찾기는 표의 모든 줄을 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { DELVE_QUESTS, HUNTS, QUEST, QUEST_ITEMS, QUEST_REGIONS } from '../../src/data/quests.ts'
import { STAGES, stageOfRegion } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { STREET_MAP } from '../../src/data/world/streetMap.ts'
import type { RegionId } from '../../src/shared/ids.ts'
import type { QuestCell, QuestKind } from '../../src/shared/quests.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { supplyOf } from '../../src/sim/quests/supply.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, KILL, type Play, play } from './deepPlay.ts'
import { workOn } from './questWalk.ts'
import { endedAt, worldOf } from './stageSaves.ts'

const ended = withEnding({ ...courtyardSave(), level: 12, xp: 0, scrap: 1e6 }, 5)
const inEcho = (tier: number, stage: StageId, cells?: QuestCell[]): Play => {
  const echo = { ...{ tier, open: tier, beaten: [], sites: [], named: [] }, ticks: 0, kills: 0 }
  const rest = { next: 9, tickets: 0, spent: 0, finished: 0, caught: [], favors: {} }
  const save = { ...ended, echo, ...(cells && { quests: { ...rest, cells } }) }
  return play(worldOf(stage), endedAt(save, stage))
}
const why = (events: readonly SimEvent[]) =>
  events.flatMap((each) => (each.type === 'commandRejected' ? each.reason : []))
const cellsOf = ({ run }: Play) => run.quests?.cells ?? []
const cellIn = (played: Play, no: number) => {
  const found = cellsOf(played).find((each) => each.no === no)
  if (!found) throw new Error(`종이가 없다: ${no}`)
  return found
}
/** 그 마을의 의뢰판 앞 */
const toBoard = ({ step, run }: Play) => {
  if (run.street) {
    step([goTo(STREET_MAP.exit), HEAL], 2)
    step([KILL, HEAL], 6)
    step([{ type: 'leaveStreet' }, HEAL], 2)
    expect(run.street).toBeNull()
  }
  const { board } = STAGE_MAPS[run.stage?.now ?? 'stage.pond'].village
  step([goTo({ x: board.x - 1.2, z: board.z + 1.2 }), HEAL], 2)
  step([KILL, HEAL], 4)
}
/** 판을 바꿔 가며 그 종류의 종이를 찾는다 */
function draw(played: Play, wants: (cell: ReturnType<typeof cellIn>) => boolean) {
  toBoard(played)
  for (let i = 0; i < 80; i++) {
    const found = cellsOf(played).find((each) => each.stage === 'offer' && wants(each))
    if (found) return found
    expect(why(played.menu({ type: 'redrawBoard' }))).toEqual([])
    played.step([HEAL])
  }
  throw new Error('그런 종이가 붙지 않는다')
}
function finish(played: Play, no: number) {
  const cell = cellIn(played, no)
  workOn(worldOf(played.run.stage?.now ?? 'stage.pond'), played, cell, () => cellIn(played, no))
  expect(cellIn(played, no).stage).toBe('ready')
  const { tickets = 0, finished = 0 } = played.run.quests ?? {}
  expect(why(played.menu({ type: 'claimQuest', no, reward: 'goods' }))).toEqual([])
  expect(played.run.quests?.tickets).toBeGreaterThan(tickets)
  expect(played.run.quests?.finished).toBe(finished + 1)
  expect(played.broken).toEqual([])
}

describe.each(STAGE_IDS)('되울림 2단계의 %s', (stage) => {
  const tier = 2
  const { region } = STAGES[stage]
  let played: Play
  beforeAll(() => {
    played = inEcho(tier, stage)
  })
  const hasDelve = DELVE_QUESTS.some((each) => each.region === region)
  const kinds: QuestKind[] = ['hunt', 'bounty', 'event']
  if (QUEST_ITEMS[region]) kinds.push('gather')
  if (hasDelve) kinds.push('delve')
  test.each(kinds)('판에서 뗀 것을 마친다: %s', (kind) => {
    const cell = draw(played, (each) => each.kind === kind)
    if (kind !== 'event') expect(cell.region).toBe(region)
    if (kind === 'delve') expect(cell.depth).toBe(tier)
    if (kind === 'event') expect(cell.need).toBe(2)
    expect(why(played.menu({ type: 'takeQuest', no: cell.no }))).toEqual([])
    played.step([HEAL], 62)
    finish(played, cell.no)
  })

  test.runIf(hasDelve)('서둘러야 하는 굴도 마친다', () => {
    const cell = draw(played, ({ kind, hurry }) => kind === 'delve' && hurry === true)
    expect(why(played.menu({ type: 'takeQuest', no: cell.no }))).toEqual([])
    finish(played, cell.no)
  })
})

test('얕은 굴은 세지 않는다', () => {
  const wood = 'stage.charWood'
  const played = inEcho(
    3,
    wood,
    [
      { ...{ no: 0, kind: 'delve', region: 'region.charWood', gate: 'delve.charWood' }, depth: 3 },
    ].map((each) => ({ ...each, need: 1, have: 0, taken: true })) as QuestCell[],
  )
  workOn(worldOf(wood), played, { ...cellIn(played, 0), depth: 2 }, () => cellIn(played, 0))
  expect(cellIn(played, 0).have).toBe(0)
  finish(played, 0)
})

describe('표의 모든 줄', () => {
  const rows = QUEST_REGIONS.flatMap((region) =>
    (HUNTS[region] ?? []).map(({ enemy, need }) => ({ region, enemy, need })),
  )
  test.each(rows)('사냥: $region $enemy', ({ region, enemy, need }) => {
    const most =
      Math.floor(
        (supplyOf(worldOf(stageOfRegion(region)), region, enemy, 1) * QUEST.huntShare) / 5,
      ) * 5
    const more = Math.min(Math.round((need * QUEST.echoMul) / 5) * 5, QUEST.huntMost, most)
    if (more < QUEST.huntLeast) return expect(region).toBe('region.sunkenStreet')
    const cell = { no: 0, kind: 'hunt', region, enemy, need: more, have: 0, taken: true } as const
    finish(inEcho(1, stageOfRegion(region), [cell]), 0)
  })

  test.each(Object.entries(QUEST_ITEMS))('되찾기: %s', (region, item) => {
    const cell = { ...{ no: 0, kind: 'gather', region, item }, need: 11, have: 0, taken: true }
    finish(inEcho(1, stageOfRegion(region as RegionId), [cell as QuestCell]), 0)
  })
})
