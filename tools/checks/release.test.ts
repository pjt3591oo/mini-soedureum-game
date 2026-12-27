import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'
import { checkRelease, DEBUG_MARKERS } from './release.ts'

const root = resolve(import.meta.dirname, '../..')

test('디버그 코드가 없으면 통과한다', () => {
  expect(checkRelease({ 'index.html': '<p>', 'assets/index-a.js': 'render()' })).toEqual([])
})

test('압축된 코드 안의 표지와 디버그 청크를 찾는다', () => {
  expect(checkRelease({ 'assets/index-a.js': 'window.__game=a(o,r)' })).toHaveLength(1)
  expect(checkRelease({ 'assets/debugApi-a.js': 'x' })).toHaveLength(1)
  const all = Object.values(DEBUG_MARKERS).join(' ')
  expect(checkRelease({ 'assets/index-a.js': all })).toHaveLength(Object.keys(DEBUG_MARKERS).length)
})

test('빌드하지 않았으면 통과로 치지 않는다', () => {
  expect(checkRelease({})).toHaveLength(1)
})

test.each(Object.entries(DEBUG_MARKERS))('%s에 표지 "%s"가 아직 있다', (path, marker) => {
  // 글을 고쳐 표지가 낡으면 검사가 아무것도 찾지 못한다
  expect(readFileSync(resolve(root, path), 'utf8')).toContain(marker)
})
