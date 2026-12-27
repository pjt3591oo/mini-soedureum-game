import { expect, test } from 'vitest'
import { isStruck } from '../synth/instruments.ts'
import { isAllowed, PASSING } from './notation.ts'
import { pickRoot } from './player.ts'
import { SCORES } from './scores.ts'
import { LAYERS, type Score, type ScoreNote, TUNE_IDS } from './types.ts'

const ALL = Object.values(SCORES)
const secondsPerBar = ({ bpm, beatsPerBar }: Score) => (beatsPerBar * 60) / bpm
const pitched = (score: Score) =>
  score.parts
    .filter(({ layer }) => !layer.startsWith('wedge'))
    .flatMap((part) => part.notes.filter(({ midi }) => midi > 0).map((note) => ({ ...note, part })))

test('곡마다 제 이름이 있고 정한 길이보다 길게 돈다', () => {
  expect(Object.keys(SCORES).sort()).toEqual([...TUNE_IDS].sort())
  for (const score of ALL) {
    const { id, bars, loopTo, parts } = score
    const loop = (bars - (loopTo ?? 0)) * secondsPerBar(score)
    const isFight = ['charMother', 'cauldronKeeper', 'greatBellows', 'oldRinger'].includes(id)
    expect(loop, id).toBeGreaterThan(isFight || id.startsWith('tongue') ? 40 : 60)
    const layers = new Set(parts.map(({ layer }) => layer))
    for (const layer of ['base', 'melody', 'pulse'] as const) expect(layers, id).toContain(layer)
  }
  for (const id of ['pond', 'wood', 'slag', 'ridge', 'yard', 'pit', 'street'] as const) {
    const layers = new Set(SCORES[id].parts.map(({ layer }) => layer))
    for (const layer of LAYERS) expect(layers, id).toContain(layer)
  }
})

test('쓰는 음은 타격음과 부딪지 않고, 만들어 둔 음에서 3반음 안에 있다', () => {
  for (const { id, parts } of ALL) {
    for (const { instrument, notes } of parts) {
      for (const { midi, beat } of notes) {
        const where = `${id} ${instrument} ${midi} ${beat}`
        if (isStruck(instrument)) expect(midi, where).toBe(0)
        else {
          expect(isAllowed(midi), where).toBe(true)
          expect(midi, where).toBeLessThanOrEqual(75)
          expect(Math.abs(pickRoot(instrument, midi).shift), where).toBeLessThanOrEqual(3)
        }
      }
    }
  }
})

test('음은 때의 차례이고 곡 안에 있으며 크기가 0보다 크다', () => {
  for (const { id, parts, bars, beatsPerBar } of ALL) {
    for (const { notes, instrument } of parts) {
      expect(notes.length, `${id} ${instrument}`).toBeGreaterThan(0)
      for (const [i, { beat, beats, gain }] of notes.entries()) {
        expect(beat).toBeGreaterThanOrEqual(notes[i - 1]?.beat ?? 0)
        expect(beat).toBeLessThan(bars * beatsPerBar)
        expect(beats).toBeGreaterThan(0)
        expect(gain).toBeGreaterThan(0)
      }
    }
  }
})

const overlap = (a: ScoreNote, b: ScoreNote) =>
  Math.min(a.beat + a.beats, b.beat + b.beats) - Math.max(a.beat, b.beat)

test('지나가는 음보다 길게 겹치는 반음이 없다', () => {
  for (const score of ALL) {
    const notes = pitched(score).sort((a, b) => a.beat - b.beat)
    const clashes: string[] = []
    for (const [i, a] of notes.entries()) {
      for (const b of notes.slice(i + 1)) {
        if (b.beat >= a.beat + a.beats) break
        if (Math.abs(a.midi - b.midi) === 1 && overlap(a, b) > PASSING) {
          clashes.push(`${a.part.instrument} ${a.midi} ~ ${b.part.instrument} ${b.midi} @${b.beat}`)
        }
      }
    }
    expect(clashes, score.id).toEqual([])
  }
})

test('이어지는 바탕과 가락이 한 박 넘게 단9도로 겹치지 않는다', () => {
  for (const score of ALL) {
    const held = pitched(score).filter(
      ({ part }) =>
        ['base', 'melody'].includes(part.layer) &&
        (['strings', 'horn', 'brass', 'choirLow', 'choirHigh', 'reed'] as string[]).includes(
          part.instrument,
        ),
    )
    const clashes = held.flatMap((low) =>
      held
        .filter((high) => high.midi - low.midi === 13 && overlap(low, high) > 1)
        .map((high) => `${low.midi} ~ ${high.midi} @${Math.max(low.beat, high.beat)}`),
    )
    expect(clashes, score.id).toEqual([])
  }
})

test('같은 네 마디가 그대로 되풀이되지 않는다', () => {
  for (const score of ALL) {
    const span = 4 * score.beatsPerBar
    const lead = score.loopTo ?? 0
    const seen = new Set<string>()
    for (let from = lead * score.beatsPerBar; from < score.bars * score.beatsPerBar; from += span) {
      const shape = pitched(score)
        .filter(({ beat }) => beat >= from && beat < from + span)
        .map(({ beat, midi, part }) => `${part.layer}${part.instrument}${midi}@${beat - from}`)
        .sort()
        .join()
      expect(seen.has(shape), `${score.id} ${from / score.beatsPerBar}`).toBe(false)
      seen.add(shape)
    }
  }
})

test('제목은 20초 안에 나팔과 합창과 쇠판이 함께 터진다', () => {
  const { parts, bpm } = SCORES.title
  for (const instrument of ['brass', 'choirHigh', 'choirLow', 'plateCrash'] as const) {
    const first = Math.min(
      ...parts
        .filter((part) => part.instrument === instrument)
        .map(({ notes }) => notes[0]?.beat ?? 999),
    )
    expect((first * 60) / bpm, instrument).toBeLessThan(20)
  }
})

test('엔딩은 곁종의 화답이 끝난 뒤에 시작하고 빈 마디로 돌아가지 않는다', () => {
  const { parts, loopTo, beatsPerBar, bpm } = SCORES.ending
  const first = Math.min(...parts.map(({ notes }) => notes[0]?.beat ?? 999))
  expect((first * 60) / bpm).toBeGreaterThan(10)
  expect(first).toBe((loopTo ?? 0) * beatsPerBar)
})
