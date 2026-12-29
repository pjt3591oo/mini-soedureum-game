// 부탁 열여덟을 끝까지 잇는다(02의 3.3절). 맡고 마치는 곳은 물목이고 할 일은 여러 스테이지에 있다. 그 땅으로 건너가 자리를
// 실제로 밟고, 그 자리까지 걸어 닿는지도 본다.
import { describe, expect, test } from 'vitest'
import { FAVORS, favorOf } from '../../src/data/quests.ts'
import { stageOfRegion } from '../../src/data/stages.ts'
import { enterStage, STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { FAVOR_NPCS, type FavorNpc } from '../../src/shared/quests.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { tongueSave } from '../bots/tongueRun.ts'
import { goTo, HEAL, KILL, type Play, play, reload } from './deepPlay.ts'
import { besideNpc, reachNow, saveAt, workOn } from './questWalk.ts'
import { createStageWorld } from './stageWorld.ts'

const worlds = new Map<StageId, GeneratedWorld>()
const worldOf = (id: StageId): GeneratedWorld => {
  const world = worlds.get(id) ?? createStageWorld(id)
  worlds.set(id, world)
  return world
}
const enter = (save: SaveData) => {
  const now = save.stage?.now ?? 'stage.pond'
  enterStage(now)
  return play(worldOf(now), save)
}
/** 건너간다. app처럼 저장을 옮겨 다시 연다 */
const move = ({ sim, broken }: Play, to: StageId): Play => {
  expect(broken).toEqual([])
  return enter(saveAt(sim.exportSave() as SaveData, to))
}

const why = (events: readonly SimEvent[]) =>
  events.flatMap((each) => (each.type === 'commandRejected' ? each.reason : []))
const favorIn = ({ run }: Play, npc: FavorNpc) => {
  const found = run.quests?.favors.find((each) => each.npc === npc)
  if (!found) throw new Error(npc)
  return found
}
const beside = ({ step }: Play, npc: FavorNpc) => {
  step([goTo(besideNpc(npc)), HEAL], 2)
  step([KILL, HEAL], 4)
}

/** 열려 있는 데까지 차례로 마친다. 마친 수와 물목에 돌아온 회차를 준다 */
function carry(from: Play, npc: FavorNpc): { count: number; played: Play } {
  let played = from
  let count = 0
  for (;;) {
    beside(played, npc)
    const { stage, favor, done } = favorIn(played, npc)
    if (stage === 'over' || stage === 'shut') return { count, played }
    expect(favor).toBe(favorOf(npc, done))
    expect(stage).toBe('offer')
    expect(why(played.menu({ type: 'takeFavor', npc }))).toEqual([])
    played.step([HEAL], 62)
    const job = FAVORS[favor]
    const place = stageOfRegion(job.region)
    if (place !== 'stage.pond') played = move(played, place)
    const world = worldOf(place)
    const canReach = reachNow(world, played, STAGE_MAPS[place].layout.start)
    const there = played
    const spots = workOn(world, there, job, () => favorIn(there, npc))
    for (const at of spots) expect(canReach(at), `${favor} ${at.x},${at.z}`).toBe(true)
    if (place !== 'stage.pond') played = move(played, 'stage.pond')
    beside(played, npc)
    expect(favorIn(played, npc).stage, favor).toBe('ready')
    const { tickets = 0 } = played.run.quests ?? {}
    const { scrap } = played.run
    const events = played.menu({ type: 'finishFavor', npc })
    expect(why(events)).toEqual([])
    const paid = events.find((each) => each.type === 'favorDone')
    expect(paid).toMatchObject({ favor, npc })
    expect(played.run.scrap).toBeGreaterThan(scrap)
    expect(played.run.quests?.tickets).toBeGreaterThan(tickets)
    count += 1
  }
}
const helpsOf = ({ run }: Play) => run.quests?.helps ?? []

describe('이야기', () => {
  let story = enter(createNewSave(3))
  /** 첫 곁종은 식은 문 너머에 있다. 문을 연 뒤에야 울린다 */
  const isBellShut = () => {
    const world = worldOf('stage.pond')
    const { layout } = world.land ?? {}
    const bell = layout?.pois.find(({ id }) => id === 'poi.sluiceBell')
    return layout && bell && !reachNow(world, story, layout.start)(bell.at)
  }
  const wasShut = isBellShut()
  story.step([{ type: 'debug', op: 'gate', id: 'gate.cold', open: true }], 1)
  story.step([{ type: 'debug', op: 'ring', bell: 'poi.sluiceBell' }], 2)

  test('첫 곁종을 울렸으면 식은 문은 열려 있다', () => {
    expect(wasShut).toBe(true)
    expect(isBellShut()).toBe(false)
  })

  test('첫 스테이지에서는 못골의 부탁만 되고, 나머지는 닫혀 있다', () => {
    const done = Object.fromEntries(FAVOR_NPCS.map((npc) => [npc, carry(story, npc).count]))
    expect(done).toEqual({
      ...{ 'npc.guide': 2, 'npc.elder': 1, 'npc.smith': 1 },
      ...{ 'npc.grocer': 0, 'npc.peddler': 1, 'npc.keeper': 0 },
    })
    expect(helpsOf(story)).toEqual([])
    expect(story.broken).toEqual([])
    // 서리 능선까지 갈 수 있게 셋을 깬 것으로 하고 돌아온다
    story = move(move(story, 'stage.coldRidge'), 'stage.pond')
  })

  test.each(FAVOR_NPCS)('다른 스테이지의 일을 하고 돌아와 끝낸다: %s', (npc) => {
    story = carry(story, npc).played
    expect(favorIn(story, npc).stage).toBe('over')
    expect(helpsOf(story)).toContain(npc)
    expect(story.broken).toEqual([])
  })

  test('보탬이 모두 듣고, 다른 마을에서도 듣는다', () => {
    for (const each of [story, move(story, 'stage.slagFlat')]) {
      expect(each.run.quests).toMatchObject({ helps: FAVOR_NPCS, limit: 4 })
      expect(each.player.flask.max).toBe(4)
    }
  })
})

describe('되울림', () => {
  // `tongueSave`가 비워 둔 보관함 같은 칸은 저장이 채운다
  const read = decodeSave(encodeSave(tongueSave(11)).text)
  if (read.status !== 'ok') throw new Error(read.status)
  const stage = { now: 'stage.pond' as const, cleared: [...STAGE_IDS], away: {} }
  const ended = withEnding({ ...saveAt(read.save, 'stage.pond'), stage, level: 12, xp: 0 }, 5)
  const echo = { ...{ tier: 1, open: 1, beaten: [], sites: [], named: [] }, ticks: 0, kills: 0 }
  let late = enter(reload({ ...ended, echo }))

  test.each(FAVOR_NPCS)('처음부터 셋을 끝낸다: %s', (npc) => {
    const { count, played } = carry(late, npc)
    late = played
    expect(count).toBe(3)
    expect(helpsOf(late)).toContain(npc)
    expect(late.broken).toEqual([])
  })
})
