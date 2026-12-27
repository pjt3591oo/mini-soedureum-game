// 부서지는 재료의 표가 그림(render)과 소리(audio)에서 같은가. 두 계층은 서로를 가져오지 못한다.
import { expect, test } from 'vitest'
import { FOE_STUFF } from '../../src/audio/breakSounds.ts'
import { DEATHS } from '../../src/render/actors/deaths.ts'

test('적마다의 재료가 그림과 소리에서 같다', () => {
  const drawn = Object.fromEntries(Object.entries(DEATHS).map(([id, { stuff }]) => [id, stuff]))
  expect(FOE_STUFF).toEqual(drawn)
})
