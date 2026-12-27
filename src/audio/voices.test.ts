import { expect, test } from 'vitest'
import { type CueId, SOUND_CUES } from '../data/soundCues.ts'
import { createRng } from '../shared/rng.ts'
import { createTakePicker, makeRoom, VOICE_LIMIT } from './voices.ts'

const voicesOf = (...cues: CueId[]) => cues.map((cue, id) => ({ cue, id }))
const fill = (count: number, cues: readonly CueId[]) =>
  voicesOf(...Array.from({ length: count }, (_, i) => cues[i % cues.length]))

test('자리가 있으면 아무것도 끊지 않는다', () => {
  expect(makeRoom(voicesOf('cue.swoosh'), 'cue.lightHit')).toEqual([])
})

test('같은 큐는 셋까지이고 가장 오래된 것을 끊는다', () => {
  const voices = fill(3, ['cue.lightHit'])
  expect(makeRoom(voices, 'cue.lightHit')).toEqual([voices[0]])
})

test('가득 차면 덜 급하고 오래된 것부터 끊는다', () => {
  const voices = [
    ...fill(VOICE_LIMIT - 2, ['cue.telegraph', 'cue.quench']),
    ...voicesOf('cue.sloughFall', 'cue.heavyLanding'),
  ]
  expect(makeRoom(voices, 'cue.lightHit')).toEqual([voices[VOICE_LIMIT - 2]])
})

test('모두 더 급하면 새 소리를 내지 않는다', () => {
  const voices = fill(VOICE_LIMIT, ['cue.telegraph', 'cue.playerHurt'])
  expect(makeRoom(voices, 'cue.sloughFall')).toBeNull()
})

test('엔딩에서는 아홉 종이 함께 울린다', () => {
  const { most } = SOUND_CUES['cue.sideBellRing']
  expect(most).toBe(9)
  expect(makeRoom(fill(most - 1, ['cue.sideBellRing']), 'cue.sideBellRing')).toEqual([])
})

test('바로 앞의 벌은 다시 울리지 않고, 모든 벌이 쓰인다', () => {
  const pick = createTakePicker(createRng(7))
  const takes = Array.from({ length: 60 }, () => pick('a', 3, () => true))
  expect(takes.every((take, i) => i === 0 || take !== takes[i - 1])).toBe(true)
  expect([...new Set(takes)].sort()).toEqual([0, 1, 2])
})

test('벌이 하나거나 아직 만들지 않았으면 첫 벌이다', () => {
  const pick = createTakePicker(createRng(7))
  for (let i = 0; i < 10; i++) {
    expect(pick('a', 1, () => true)).toBe(0)
    expect(pick('b', 4, () => false)).toBe(0)
  }
})
