// 현상범 스물이 실제 월드에 서는 자리(02의 3.3절). 시드 셋으로, 걸어 닿는 곳에서 다가가 세우고 지도의 표시와 견준다.
import { beforeAll, describe, expect, test } from 'vitest'
import { isReadyBoss, YARDS } from '../../src/data/bosses.ts'
import { BOUNTIES, BOUNTY } from '../../src/data/quests.ts'
import { STREET_MAP } from '../../src/data/world/streetMap.ts'
import { distance, TAU } from '../../src/shared/math.ts'
import { BOUNTY_IDS, type BountyId, type QuestCell } from '../../src/shared/quests.ts'
import { STREET_REGION } from '../../src/shared/street.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { streetLand } from '../../src/sim/street/world.ts'
import { flood, stepsTo, UNREACHED } from '../../src/sim/world/reach.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, type Play, play, reload, storySave } from './deepPlay.ts'
import { createPondWorld } from './pondWorld.ts'
import { FRONT, reachNow } from './questWalk.ts'

const world = createPondWorld()
const SEEDS = [11, 4021, 990_137]
const isStreet = (id: BountyId) => BOUNTIES[id].region === STREET_REGION
/** 바깥 세 지역의 현상범은 그을음이 짙은 이야기 초반에 세운다 */
const isLate = (id: BountyId) => isStreet(id) || BOUNTIES[id].region === 'region.greatFoundry'

function saveFor(bounty: BountyId, runSeed: number): SaveData {
  const cell: QuestCell = {
    ...{ no: 0, kind: 'bounty', region: BOUNTIES[bounty].region, bounty, need: 1, have: 0 },
    taken: true,
  }
  return reload({
    ...{ ...(isLate(bounty) ? courtyardSave() : storySave()), runSeed },
    quests: {
      ...{ next: 1, cells: [cell], tickets: 0, spent: 0, finished: 0, caught: [], favors: {} },
    },
  })
}

type Reach = (at: Readonly<Vec2>) => boolean
let early: Reach
let late: Reach
let street: Reach
beforeAll(() => {
  early = reachNow(world, play(world, storySave()))
  late = reachNow(world, play(world, courtyardSave()))
  const { blocked, layout } = streetLand()
  const steps = flood(blocked, layout.size, STREET_MAP.start)
  street = (at) => stepsTo(steps, layout.size, at) !== UNREACHED
})

const cellOf = ({ run }: Play) => run.quests?.cells.find(({ no }) => no === 0)

describe.each(SEEDS)('시드 %i', (seed) => {
  test.each(BOUNTY_IDS)('%s', (bounty) => {
    const { at, crowd, lead, marks } = BOUNTIES[bounty]
    const played = play(world, saveFor(bounty, seed))
    const { step, state } = played
    expect(state().run?.runSeed).toBe(seed)
    if (isStreet(bounty)) step([{ type: 'debug', op: 'street' }], 2)
    const reach = isStreet(bounty) ? street : isLate(bounty) ? late : early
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
  const { pois = [], deepYards = [] } = world.land?.layout ?? {}
  const yards = [...pois, ...deepYards]
  for (const { boss, at, facing } of yards) {
    if (!boss || !isReadyBoss(boss)) continue
    const { yardRadius, ahead = 0 } = YARDS[boss]
    const yard = { x: at.x + ahead * Math.cos(facing), z: at.z + ahead * Math.sin(facing) }
    for (const id of BOUNTY_IDS) {
      if (isStreet(id)) continue
      const away = distance(yard, BOUNTIES[id].at)
      expect(away, `${id} ${boss}`).toBeGreaterThan(yardRadius + BOUNTY.ring[1] + 4)
    }
  }
})

test('의뢰판에서 바깥 자리까지 걸어 닿는다', () => {
  expect(early(FRONT)).toBe(true)
  for (const id of BOUNTY_IDS) {
    if (!isLate(id)) expect(early(BOUNTIES[id].at), id).toBe(true)
    if (!isStreet(id)) expect(late(BOUNTIES[id].at), id).toBe(true)
  }
})
