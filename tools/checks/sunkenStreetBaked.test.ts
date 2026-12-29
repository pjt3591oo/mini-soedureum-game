import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { bakeSunkenStreet } from '../bakeSunkenStreet.ts'

it('가라앉은 거리의 적어 둔 자리가 지금의 지형과 맞는다', () => {
  const file = new URL('../../src/data/world/stages/sunkenStreetBaked.ts', import.meta.url)
  // 다르면 `node tools/bakeSunkenStreet.ts`를 다시 돌린다
  expect(readFileSync(file, 'utf8') === bakeSunkenStreet()).toBe(true)
})
