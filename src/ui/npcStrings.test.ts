import { expect, test } from 'vitest'
import { ksx1001Syllables } from '../../tools/checks/titleGlyphs.ts'
import { NPCS } from '../data/village.ts'
import { FAVOR_NPCS } from '../shared/quests.ts'
import { STAGE_IDS, type StageId } from '../shared/stages.ts'
import { NPC_STRINGS, TALK_STAGES, TALKS, talkOf, talkStage } from './npcStrings.ko.ts'

const START = { wedges: 0, pondDone: false, ended: false, bellRung: false }
const ENDED = { wedges: 3, pondDone: true, ended: true, bellRung: true }
const LAST = STAGE_IDS[STAGE_IDS.length - 1]
/** 다른 다섯 마을의 사람과, 그 마을에 온 보따리장수가 고비마다 하는 말. 마지막 스테이지는 깨면 곧 끝이다 */
const inTowns = NPCS.flatMap(({ id, stage }) =>
  STAGE_IDS.slice(1).flatMap((now) => {
    if (stage ? stage !== now : id !== 'npc.peddler') return []
    const first = talkOf(id, START, { now, cleared: [] })
    const cleared = now === LAST ? [] : [talkOf(id, START, { now, cleared: [now] })]
    return [first, ...cleared, ...(stage ? [talkOf(id, ENDED, { now, cleared: [now] })] : [])]
  }),
)
const said = [
  ...FAVOR_NPCS.flatMap((id) => TALK_STAGES.flatMap((stage) => TALKS[id][stage])),
  ...inTowns.flat(),
]

test('물목의 여섯은 고비마다 두 마디 넘게 하고, 누구나 한 번에 두 문장까지다', () => {
  for (const id of FAVOR_NPCS) {
    for (const stage of TALK_STAGES)
      expect(TALKS[id][stage].length, `${id} ${stage}`).toBeGreaterThan(1)
  }
  for (const line of said) {
    expect(line.match(/\./g)?.length, line).toBeLessThanOrEqual(2)
    expect(line, line).toMatch(/^[^!?]+\.$/)
    expect(line.length, line).toBeLessThanOrEqual(64)
  }
  expect(new Set(said).size).toBe(said.length)
})

test('다른 마을의 스무 사람은 처음 왔을 때, 깬 뒤, 끝난 뒤에 저마다 다른 말을 한다', () => {
  const town = NPCS.filter(({ stage }) => stage && stage !== 'stage.pond')
  expect(town).toHaveLength(20)
  for (const lines of inTowns) expect(lines.length).toBeGreaterThan(0)
  for (const { id } of NPCS) {
    expect(NPC_STRINGS, id).toHaveProperty([id])
    expect(NPC_STRINGS, id).toHaveProperty([`${id}.trade`])
  }
})

test('보따리장수는 물목에서 하던 이야기를 하고, 다른 마을에서는 그 마을의 이야기를 한다', () => {
  const at = (now: StageId, progress = START) =>
    talkOf('npc.peddler', progress, { now, cleared: [] })
  expect(at('stage.pond')).toBe(TALKS['npc.peddler'].start)
  expect(at('stage.charWood')).not.toBe(TALKS['npc.peddler'].start)
  expect(at('stage.charWood', ENDED)).toBe(TALKS['npc.peddler'].end)
})

test('글꼴에 없는 글자를 쓰지 않는다', () => {
  const known = ksx1001Syllables()
  const all = [...said, ...Object.values(NPC_STRINGS).map(({ text }) => text)].join('')
  const outside = [...new Set(all)].filter((char) => !known.has(char) && !/[ -~·]/.test(char))
  expect(outside).toEqual([])
})

test('이야기는 진행의 가장 뒤 고비를 따른다', () => {
  const now = START
  expect(talkStage(now)).toBe('start')
  expect(talkStage({ ...now, bellRung: true })).toBe('bell')
  expect(talkStage({ ...now, bellRung: true, pondDone: true })).toBe('pond')
  expect(talkStage({ ...now, bellRung: true, pondDone: true, wedges: 2 })).toBe('wedge2')
  expect(talkStage({ ...now, wedges: 3 })).toBe('wedge3')
  expect(talkStage({ ...now, wedges: 3, ended: true })).toBe('end')
})
