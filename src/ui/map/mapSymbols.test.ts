import { expect, test } from 'vitest'
import { isOnMap, MAP_POIS } from './mapSymbols.ts'

test('새 보스의 터는 되울림 2단계부터 보이고, 나머지는 찾은 것만 보인다', () => {
  const deep = { id: 'poi.wheelYard', boss: 'boss.millWheel' } as const
  const found = ['poi.wheelYard', 'poi.keeperYard'] as const
  expect(isOnMap(deep, { found, echo: null })).toBe(false)
  expect(isOnMap(deep, { found: [], echo: { tier: 1 } })).toBe(false)
  expect(isOnMap(deep, { found: [], echo: { tier: 2 } })).toBe(true)
  const yard = { id: 'poi.keeperYard', boss: 'boss.cauldronKeeper' } as const
  expect(isOnMap(yard, { found })).toBe(true)
  expect(isOnMap(yard, { found: [], echo: { tier: 5 } })).toBe(false)
})

test('지도의 지점에 새 보스의 터 둘이 든다', () => {
  const at = { found: [], echo: { tier: 2 } }
  expect(MAP_POIS.filter((poi) => isOnMap(poi, at)).map(({ id }) => id)).toEqual([
    'poi.anvilYard',
    'poi.wheelYard',
  ])
})
