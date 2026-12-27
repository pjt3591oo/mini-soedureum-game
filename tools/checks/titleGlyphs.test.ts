import { expect, test } from 'vitest'
import { checkTitleGlyphs, ksx1001Syllables } from './titleGlyphs.ts'

test('KS X 1001의 한글 음절은 2,350자다', () => {
  const syllables = ksx1001Syllables()
  expect(syllables.size).toBe(2350)
  expect(syllables.has('가')).toBe(true)
  expect(syllables.has('힝')).toBe(true)
  expect(syllables.has('욻')).toBe(false)
})

test('제목으로 표시한 문자열만 본다', () => {
  expect(
    checkTitleGlyphs({ 'ui.a': { text: '쇳울음 1', title: true }, 'ui.b': { text: '욻' } }),
  ).toEqual([])
})

test('2,350자 밖의 음절과 풀린 자모를 잡는다', () => {
  expect(checkTitleGlyphs({ 'ui.a': { text: '쇳욻음', title: true } })).toHaveLength(1)
  expect(
    checkTitleGlyphs({ 'ui.a': { text: '종'.normalize('NFD'), title: true } }),
  ).not.toHaveLength(0)
})

test('검사할 제목이 없으면 실패한다', () => {
  expect(checkTitleGlyphs({ 'ui.a': { text: '종' } })).toHaveLength(1)
})
