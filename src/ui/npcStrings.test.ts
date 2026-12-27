import { expect, test } from 'vitest'
import { ksx1001Syllables } from '../../tools/checks/titleGlyphs.ts'
import { NPCS } from '../data/village.ts'
import { NPC_STRINGS, TALK_STAGES, TALKS, talkStage } from './npcStrings.ko.ts'

const said = NPCS.flatMap(({ id }) => TALK_STAGES.flatMap((stage) => TALKS[id][stage]))

test('여섯 사람이 고비마다 두 마디 넘게 하고, 한 번에 두 문장까지다', () => {
  for (const { id } of NPCS) {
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

test('글꼴에 없는 글자를 쓰지 않는다', () => {
  const known = ksx1001Syllables()
  const all = [...said, ...Object.values(NPC_STRINGS).map(({ text }) => text)].join('')
  const outside = [...new Set(all)].filter((char) => !known.has(char) && !/[ -~·]/.test(char))
  expect(outside).toEqual([])
})

test('이야기는 진행의 가장 뒤 고비를 따른다', () => {
  const now = { wedges: 0, pondDone: false, ended: false, bellRung: false }
  expect(talkStage(now)).toBe('start')
  expect(talkStage({ ...now, bellRung: true })).toBe('bell')
  expect(talkStage({ ...now, bellRung: true, pondDone: true })).toBe('pond')
  expect(talkStage({ ...now, bellRung: true, pondDone: true, wedges: 2 })).toBe('wedge2')
  expect(talkStage({ ...now, wedges: 3 })).toBe('wedge3')
  expect(talkStage({ ...now, wedges: 3, ended: true })).toBe('end')
})
