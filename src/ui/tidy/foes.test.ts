import { expect, test } from 'vitest'
import { BOSSES } from '../../data/bosses.ts'
import { ENEMIES } from '../../data/enemies.ts'
import { artOf } from '../art.tsx'
import { sayIfAny } from '../pondStrings.ko.ts'
import { FOES } from './foes.tsx'

test('작은 바퀴를 뺀 모든 적과 보스가 도감에 한 번씩 있고 이름, 싸우는 법, 그림이 있다', () => {
  const all = [...Object.keys(ENEMIES), ...Object.keys(BOSSES)].filter(
    (id) => id !== 'enemy.wheelet',
  )
  expect([...FOES].sort()).toEqual(all.sort())
  for (const id of FOES) {
    expect(sayIfAny(id), id).toBeTruthy()
    expect(sayIfAny(`${id}.about`), id).toBeTruthy()
    expect(artOf(id), id).toBeTruthy()
  }
})
