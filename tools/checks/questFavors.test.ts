// 부탁 열여덟을 끝까지 잇는다(02의 3.3절). 할 일의 자리를 실제 월드에서 밟고, 그 자리까지 걸어 닿는지도 본다.
import { describe, expect, test } from 'vitest'
import { FAVORS, favorOf } from '../../src/data/quests.ts'
import { NPCS } from '../../src/data/village.ts'
import type { NpcId } from '../../src/shared/ids.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { createNewSave } from '../../src/sim/save/schema.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, KILL, type Play, play, reload } from './deepPlay.ts'
import { createPondWorld } from './pondWorld.ts'
import { besideNpc, reachNow, workOn } from './questWalk.ts'

const world = createPondWorld()
const why = (events: readonly SimEvent[]) =>
  events.flatMap((each) => (each.type === 'commandRejected' ? each.reason : []))
const favorIn = ({ run }: Play, npc: NpcId) => {
  const found = run.quests?.favors.find((each) => each.npc === npc)
  if (!found) throw new Error(npc)
  return found
}
const beside = ({ step }: Play, npc: NpcId) => {
  step([goTo(besideNpc(npc)), HEAL], 2)
  step([KILL, HEAL], 4)
}

/** 열려 있는 데까지 차례로 마친다. 마친 수를 준다 */
function carry(played: Play, npc: NpcId): number {
  const { menu, step } = played
  const canReach = reachNow(world, played)
  let count = 0
  for (;;) {
    beside(played, npc)
    const { stage, favor, done } = favorIn(played, npc)
    if (stage === 'over' || stage === 'shut') return count
    expect(favor).toBe(favorOf(npc, done))
    expect(stage).toBe('offer')
    expect(why(menu({ type: 'takeFavor', npc }))).toEqual([])
    step([HEAL], 62)
    const job = FAVORS[favor]
    const spots = workOn(world, played, job, () => favorIn(played, npc))
    for (const at of spots) expect(canReach(at), `${favor} ${at.x},${at.z}`).toBe(true)
    beside(played, npc)
    expect(favorIn(played, npc).stage, favor).toBe('ready')
    const { tickets = 0 } = played.run.quests ?? {}
    const { scrap } = played.run
    const events = menu({ type: 'finishFavor', npc })
    expect(why(events)).toEqual([])
    const paid = events.find((each) => each.type === 'favorDone')
    expect(paid).toMatchObject({ favor, npc })
    expect(played.run.scrap).toBeGreaterThan(scrap)
    expect(played.run.quests?.tickets).toBeGreaterThan(tickets)
    count += 1
  }
}
const IDS = NPCS.map(({ id }) => id)
const helpsOf = ({ run }: Play) => run.quests?.helps ?? []

describe('이야기 초반', () => {
  const early = play(world, createNewSave(3))
  /** 첫 곁종은 식은 문 너머에 있다. 문을 연 뒤에야 울린다 */
  const isBellShut = () => {
    const { layout } = world.land ?? {}
    const bell = layout?.pois.find(({ id }) => id === 'poi.sluiceBell')
    return layout && bell && !reachNow(world, early, layout.start)(bell.at)
  }
  const wasShut = isBellShut()
  early.step([{ type: 'debug', op: 'gate', id: 'gate.cold', open: true }], 1)
  early.step([{ type: 'debug', op: 'ring', bell: 'poi.sluiceBell' }], 2)

  test('첫 곁종을 울렸으면 식은 문은 열려 있다', () => {
    expect(wasShut).toBe(true)
    expect(isBellShut()).toBe(false)
  })

  test('곁종 하나로는 못골의 부탁만 되고, 나머지는 닫혀 있다', () => {
    const done = Object.fromEntries(IDS.map((npc) => [npc, carry(early, npc)]))
    expect(done).toEqual({
      ...{ 'npc.guide': 2, 'npc.elder': 1, 'npc.smith': 1 },
      ...{ 'npc.grocer': 0, 'npc.peddler': 1, 'npc.keeper': 0 },
    })
    expect(helpsOf(early)).toEqual([])
    expect(early.broken).toEqual([])
  })

  test.each(IDS)('쐐기문 종을 울리면 이어서 끝난다: %s', (npc) => {
    early.step([{ type: 'debug', op: 'ring', bell: 'poi.gateBell' }], 2)
    carry(early, npc)
    expect(favorIn(early, npc).stage).toBe('over')
    expect(helpsOf(early)).toContain(npc)
    expect(early.broken).toEqual([])
  })

  test('보탬이 모두 듣는다', () => {
    expect(early.run.quests).toMatchObject({ helps: IDS, limit: 4 })
    expect(early.player.flask.max).toBe(4)
  })
})

describe('되울림', () => {
  const ended = withEnding({ ...courtyardSave(), level: 12, xp: 0 }, 5)
  const echo = { ...{ tier: 1, open: 1, beaten: [], sites: [], named: [] }, ticks: 0, kills: 0 }
  const late = play(world, reload({ ...ended, echo }))

  test.each(IDS)('처음부터 셋을 끝낸다: %s', (npc) => {
    expect(carry(late, npc)).toBe(3)
    expect(helpsOf(late)).toContain(npc)
    expect(late.broken).toEqual([])
  })
})
