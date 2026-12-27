// 되울림의 의뢰(01의 12.9절). 다섯 종류를 판에서 떼어 끝까지 하고 받는다. 사냥과 되찾기는 표의 모든 줄을 본다.
import { describe, expect, test } from 'vitest'
import { HUNTS, QUEST, QUEST_ITEMS, QUEST_REGIONS } from '../../src/data/quests.ts'
import { STREET_MAP } from '../../src/data/world/streetMap.ts'
import type { QuestCell, QuestKind } from '../../src/shared/quests.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { supplyOf } from '../../src/sim/quests/supply.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, KILL, type Play, play, reload } from './deepPlay.ts'
import { createPondWorld } from './pondWorld.ts'
import { FRONT, workOn } from './questWalk.ts'

const world = createPondWorld()
const ended = withEnding({ ...courtyardSave(), level: 12, xp: 0, scrap: 1e6 }, 5)
const inEcho = (tier: number, cells?: QuestCell[]): Play => {
  const echo = { ...{ tier, open: tier, beaten: [], sites: [], named: [] }, ticks: 0, kills: 0 }
  const rest = { next: 9, tickets: 0, spent: 0, finished: 0, caught: [], favors: {} }
  return play(world, reload({ ...ended, echo, ...(cells && { quests: { ...rest, cells } }) }))
}
const why = (events: readonly SimEvent[]) =>
  events.flatMap((each) => (each.type === 'commandRejected' ? each.reason : []))
const cellsOf = ({ run }: Play) => run.quests?.cells ?? []
const cellIn = (played: Play, no: number) => {
  const found = cellsOf(played).find((each) => each.no === no)
  if (!found) throw new Error(`종이가 없다: ${no}`)
  return found
}
const toBoard = ({ step, run }: Play) => {
  if (run.street) {
    step([goTo(STREET_MAP.exit), HEAL], 2)
    step([KILL, HEAL], 6)
    step([{ type: 'leaveStreet' }, HEAL], 2)
    expect(run.street).toBeNull()
  }
  step([goTo(FRONT), HEAL], 2)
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
  workOn(world, played, cell, () => cellIn(played, no))
  expect(cellIn(played, no).stage).toBe('ready')
  const { tickets = 0, finished = 0 } = played.run.quests ?? {}
  expect(why(played.menu({ type: 'claimQuest', no, reward: 'goods' }))).toEqual([])
  expect(played.run.quests?.tickets).toBeGreaterThan(tickets)
  expect(played.run.quests?.finished).toBe(finished + 1)
  expect(played.broken).toEqual([])
}

describe.each([1, 3])('되울림 %i단계', (tier) => {
  const played = inEcho(tier)
  const KINDS: QuestKind[] = ['hunt', 'gather', 'bounty', 'event', 'delve']
  test.each(KINDS)('판에서 뗀 것을 마친다: %s', (kind) => {
    const cell = draw(played, (each) => each.kind === kind)
    if (kind === 'delve') expect(cell.depth).toBe(tier)
    if (kind === 'event') expect(cell.need).toBe(2)
    expect(why(played.menu({ type: 'takeQuest', no: cell.no }))).toEqual([])
    played.step([HEAL], 62)
    finish(played, cell.no)
  })

  test('서둘러야 하는 굴도 마친다', () => {
    const cell = draw(played, ({ kind, hurry }) => kind === 'delve' && hurry === true)
    expect(why(played.menu({ type: 'takeQuest', no: cell.no }))).toEqual([])
    finish(played, cell.no)
  })
})

test('얕은 굴은 세지 않는다', () => {
  const played = inEcho(
    3,
    [
      { ...{ no: 0, kind: 'delve', region: 'region.charWood', gate: 'delve.charWood' }, depth: 3 },
    ].map((each) => ({ ...each, need: 1, have: 0, taken: true })) as QuestCell[],
  )
  workOn(world, played, { ...cellIn(played, 0), depth: 2 }, () => cellIn(played, 0))
  expect(cellIn(played, 0).have).toBe(0)
  finish(played, 0)
})

describe('표의 모든 줄', () => {
  const rows = QUEST_REGIONS.flatMap((region) =>
    (HUNTS[region] ?? []).map(({ enemy, need }) => ({ region, enemy, need })),
  )
  test.each(rows)('사냥: $region $enemy', ({ region, enemy, need }) => {
    const most = Math.floor((supplyOf(world, region, enemy, 1) * QUEST.huntShare) / 5) * 5
    const more = Math.min(Math.round((need * QUEST.echoMul) / 5) * 5, QUEST.huntMost, most)
    if (more < QUEST.huntLeast) return expect(region).toBe('region.sunkenStreet')
    const cell = { no: 0, kind: 'hunt', region, enemy, need: more, have: 0, taken: true } as const
    finish(inEcho(1, [cell]), 0)
  })

  test.each(Object.entries(QUEST_ITEMS))('되찾기: %s', (region, item) => {
    const cell = { ...{ no: 0, kind: 'gather', region, item }, need: 11, have: 0, taken: true }
    finish(inEcho(1, [cell as QuestCell]), 0)
  })
})
