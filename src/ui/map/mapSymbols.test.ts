import { afterEach, expect, test } from 'vitest'
import { enterStage } from '../../data/world/stages/index.ts'
import { STAGE_IDS } from '../../shared/stages.ts'
import { isOnMap, mapPois } from './mapSymbols.ts'

afterEach(() => enterStage('stage.pond'))

test('새 보스의 터는 되울림 2단계부터 보이고, 나머지는 찾은 것만 보인다', () => {
  enterStage('stage.slagFlat')
  const deep = { id: 'poi.anvilYard', boss: 'boss.anvilBack' } as const
  const found = ['poi.anvilYard', 'poi.keeperYard'] as const
  expect(isOnMap(deep, { found, echo: null })).toBe(false)
  expect(isOnMap(deep, { found: [], echo: { tier: 1 } })).toBe(false)
  expect(isOnMap(deep, { found: [], echo: { tier: 2 } })).toBe(true)
  const yard = { id: 'poi.keeperYard', boss: 'boss.cauldronKeeper' } as const
  expect(isOnMap(yard, { found })).toBe(true)
  expect(isOnMap(yard, { found: [], echo: { tier: 5 } })).toBe(false)
})

test('못골의 굴림바퀴는 이야기의 끝 보스라 찾으면 보이고, 되울림 2단계부터는 늘 보인다', () => {
  const wheel = { id: 'poi.wheelYard', boss: 'boss.millWheel' } as const
  expect(isOnMap(wheel, { found: [], echo: null })).toBe(false)
  expect(isOnMap(wheel, { found: ['poi.wheelYard'], echo: null })).toBe(true)
  expect(isOnMap(wheel, { found: [], echo: { tier: 2 } })).toBe(true)
})

test('새 보스의 터 둘은 저마다 제 스테이지의 지도에만 있다', () => {
  const at = { found: [], echo: { tier: 2 } }
  const shown = STAGE_IDS.flatMap((id) => {
    enterStage(id)
    return mapPois()
      .filter((poi) => isOnMap(poi, at))
      .map((poi) => `${id} ${poi.id}`)
  })
  expect(shown).toEqual(['stage.pond poi.wheelYard', 'stage.slagFlat poi.anvilYard'])
})
