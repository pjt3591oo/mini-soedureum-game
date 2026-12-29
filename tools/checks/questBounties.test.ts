// 현상범 스물이 실제 월드에 서는 자리(02의 3.3절). 스테이지마다 시드 셋으로, 걸어 닿는 곳에서 다가가 세우고 지도의 표시와 견준다.
import { beforeAll, describe, expect, test } from 'vitest'
import { isReadyBoss, YARDS } from '../../src/data/bosses.ts'
import { BOUNTIES, BOUNTY } from '../../src/data/quests.ts'
import { stageOfRegion } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { distance, TAU } from '../../src/shared/math.ts'
import { BOUNTY_IDS, type BountyId, type QuestCell } from '../../src/shared/quests.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, type Play, play, reload, storySave } from './deepPlay.ts'
import { reachNow, saveAt } from './questWalk.ts'
import { worldOf } from './stageSaves.ts'

const SEEDS = [11, 4021, 990_137]
const stageOf = (id: BountyId): StageId => stageOfRegion(BOUNTIES[id].region)

/** 앞의 스테이지를 깨고 막 들어선 저장. 안뜰의 둑이 걷혀야 하는 대주조당만 쐐기 셋을 박은 저장이다 */
const storyAt = (stage: StageId): SaveData =>
  stage === 'stage.greatFoundry' ? courtyardSave() : saveAt(storySave(), stage)

function saveFor(bounty: BountyId, runSeed: number): SaveData {
  const cell: QuestCell = {
    ...{ no: 0, kind: 'bounty', region: BOUNTIES[bounty].region, bounty, need: 1, have: 0 },
    taken: true,
  }
  return reload({
    ...{ ...storyAt(stageOf(bounty)), runSeed },
    quests: {
      ...{ next: 1, cells: [cell], tickets: 0, spent: 0, finished: 0, caught: [], favors: {} },
    },
  })
}

type Reach = (at: Readonly<Vec2>) => boolean
const reaches = new Map<StageId, Reach>()
/** 그 스테이지의 의뢰판 앞에서 걸어 닿는가 */
const reachIn = (stage: StageId): Reach => {
  const { board } = STAGE_MAPS[stage].village
  const world = worldOf(stage)
  const front = { x: board.x - 1.2, z: board.z + 1.2 }
  const reach = reaches.get(stage) ?? reachNow(world, play(world, storyAt(stage)), front)
  reaches.set(stage, reach)
  return reach
}
beforeAll(() => {
  for (const id of STAGE_IDS) reachIn(id)
}, 60_000)

const cellOf = ({ run }: Play) => run.quests?.cells.find(({ no }) => no === 0)

describe.each(SEEDS)('시드 %i', (seed) => {
  test.each(BOUNTY_IDS)('%s', (bounty) => {
    const { at, crowd, lead, marks } = BOUNTIES[bounty]
    const stage = stageOf(bounty)
    const played = play(worldOf(stage), saveFor(bounty, seed))
    const { step, state } = played
    expect(state().run?.runSeed).toBe(seed)
    expect(played.run.stage?.now).toBe(stage)
    const reach = reachIn(stage)
    // 28 m 밖의 걸어 닿는 곳에서 본다
    const near = Array.from({ length: 24 }, (_, i) => ({
      x: at.x + 28 * Math.cos((i / 24) * TAU),
      z: at.z + 28 * Math.sin((i / 24) * TAU),
    })).find(reach)
    if (!near) throw new Error('다가갈 곳이 없다')
    step([goTo(near), HEAL], 3)
    const { quests } = state().run ?? {}
    const [stand] = quests?.stands ?? []
    if (!stand) throw new Error('서지 않았다')
    const { enemies } = state()
    const chief = enemies.get(stand.lead)
    expect(chief).toMatchObject({ id: lead, bounty, elite: marks[0], elite2: marks[1] })
    const band = stand.crowd.flatMap((each) => enemies.get(each) ?? [])
    const size = crowd.reduce((sum, { count }) => sum + count, 0)
    expect(band.length).toBeGreaterThanOrEqual(size * 0.8)
    // 지도의 동그라미가 자리이고, 떼가 그 안에 선다
    step([goTo(near), HEAL], 62)
    const mark = cellOf(played)?.mark
    expect(mark).toEqual({ ...at, radius: BOUNTY.mark })
    if (chief) expect(distance(chief, at)).toBeLessThan(BOUNTY.mark)
    for (const each of band) {
      expect(distance(each, at)).toBeLessThan(BOUNTY.mark)
      expect(reach(each), `${each.id} ${each.x},${each.z}`).toBe(true)
    }
    expect(reach(at)).toBe(true)
    expect(played.broken).toEqual([])
  })
})

test('도편수의 터와 겹치지 않는다. 다가가다 다른 싸움이 열리지 않는다', () => {
  for (const id of BOUNTY_IDS) {
    const { pois, deepYards = [] } = STAGE_MAPS[stageOf(id)].layout
    for (const { boss, at, facing } of [...pois, ...deepYards]) {
      if (!boss || !isReadyBoss(boss)) continue
      const { yardRadius, ahead = 0 } = YARDS[boss]
      const yard = { x: at.x + ahead * Math.cos(facing), z: at.z + ahead * Math.sin(facing) }
      const away = distance(yard, BOUNTIES[id].at)
      expect(away, `${id} ${boss}`).toBeGreaterThan(yardRadius + BOUNTY.ring[1] + 4)
    }
  }
})

test('스테이지마다 현상범이 있고, 그 마을의 의뢰판에서 자리까지 걸어 닿는다', () => {
  expect([...new Set(BOUNTY_IDS.map(stageOf))].sort()).toEqual([...STAGE_IDS].sort())
  for (const id of BOUNTY_IDS) expect(reachIn(stageOf(id))(BOUNTIES[id].at), id).toBe(true)
})
