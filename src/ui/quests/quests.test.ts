import { describe, expect, it } from 'vitest'
import { BLESSING_IDS, GOAL_IDS } from '../../shared/goals.ts'
import type { RunView, SimView } from '../../sim/view.ts'
import { effectOf } from '../endless/blessingText.ts'
import { questMarks } from '../map/questMarks.ts'
import { featHow, featName } from '../tidy/featsTab.tsx'
import { questNow, TRACK_MOST } from './questNow.ts'

const cell = (no: number, over: object = {}) => ({
  ...{ no, kind: 'hunt', region: 'region.charWood', enemy: 'enemy.charHound', need: 80, have: 3 },
  ...{ stage: 'taken', mark: { x: 100, z: 0 } },
  ...over,
})
const inStreet = { region: 'region.sunkenStreet', mark: { x: 500, z: 500, radius: 14 } }
const viewOf = (cells: object[], run: object = {}) =>
  ({
    player: { x: 0, z: 0, facing: 0 },
    boss: null,
    run: { street: null, delve: null, streetLog: null, quests: { cells, favors: [] }, ...run },
  }) as unknown as SimView

describe('맡은 일의 계기', () => {
  it('맡지 않은 종이는 보이지 않고 넷을 넘으면 수로 접는다', () => {
    expect(questNow(viewOf([cell(1, { stage: 'offer' })]))).toBeNull()
    const now = questNow(viewOf([1, 2, 3, 4, 5].map((no) => cell(no))))
    expect(now?.lines).toHaveLength(TRACK_MOST)
    expect(now?.more).toBe(1)
  })
  it('다 한 의뢰가 맨 위에 선다', () => {
    const now = questNow(viewOf([cell(1), cell(2, { stage: 'ready' })]))
    expect(now?.lines.map(({ key }) => key)).toEqual(['q2', 'q1'])
    expect(now?.lines[0].ready).toBe('quest')
  })
  it('거리의 일은 골짜기에서 입구를, 거리에서는 그 자리를 가리킨다', () => {
    const gate = { x: 0, z: 40 }
    const valley = viewOf([cell(1, inStreet)], { streetLog: { open: true, gate } })
    expect(questNow(valley)?.lines[0].way).toMatch(/:40$/)
    expect(questMarks(valley.run as RunView)[0]).toMatchObject(gate)
    const street = viewOf([cell(1, inStreet), cell(2)], { street: {} })
    expect(questMarks(street.run as RunView)).toHaveLength(1)
    expect(questNow(street)?.lines.map(({ way }) => way !== '')).toEqual([true, false])
  })
})

it('공적과 덕은 빈칸 없는 글을 갖는다', () => {
  for (const id of GOAL_IDS) {
    expect(featName(id), id).not.toMatch(/feat\.|goal\.|\{/)
    expect(featHow(id, 10), id).not.toMatch(/feat\.|goal\.|\{/)
  }
  for (const id of BLESSING_IDS)
    expect(effectOf(id, 2), id).not.toMatch(/blessing\.|\{|NaN|undefined/)
})
