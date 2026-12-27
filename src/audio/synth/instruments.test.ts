import { expect, test } from 'vitest'
import type { Clip } from './dsp.ts'
import { type NoteRequest, noteKey, noteRequests, renderNote } from './instruments.ts'

const made = noteRequests().map((note): [NoteRequest, Clip] => [note, renderNote(note)])

test('음의 이름이 겹치지 않고, 모두 합쳐 12 MB 안이다', () => {
  expect(new Set(made.map(([note]) => noteKey(note))).size).toBe(made.length)
  const bytes = made.flatMap(([, { channels }]) => channels.map(({ byteLength }) => byteLength))
  expect(bytes.reduce((sum, size) => sum + size, 0)).toBeLessThan(12e6)
})

test('같은 음은 언제나 같은 파형이다', () => {
  const [note, clip] = made[0] ?? []
  if (!note) throw new Error('음이 없다')
  expect(renderNote(note)).toEqual(clip)
})

test('모든 음이 0에서 시작하고 유한하며 넘치지 않는다. 때리는 음은 0에서 끝난다', () => {
  for (const [note, { channels, hold }] of made) {
    for (const wave of channels) {
      const top = wave.reduce((most, value) => Math.max(most, Math.abs(value)), 0)
      expect(top, noteKey(note)).toBeGreaterThan(0.05)
      expect(top, noteKey(note)).toBeLessThan(1)
      expect(Math.abs(wave[0] ?? 1), noteKey(note)).toBeLessThan(0.05)
      if (!hold) expect(Math.abs(wave.at(-1) ?? 1), noteKey(note)).toBeLessThan(0.01)
    }
  }
})

test('이어 켜는 음은 되풀이하는 자리에서 파형이 이어진다', () => {
  for (const [note, { channels, hold, rate }] of made) {
    if (!hold) continue
    const [from, to] = [Math.round(hold.from * rate), Math.round(hold.to * rate)]
    for (const wave of channels) {
      const body = wave.subarray(from, to)
      const steepest = body.reduce(
        (most, value, i) => Math.max(most, Math.abs(value - (body[i - 1] ?? value))),
        0,
      )
      expect(Math.abs((wave[to] ?? 9) - (wave[from] ?? 0)), noteKey(note)).toBeLessThan(steepest)
    }
  }
})
