import { expect, test } from 'vitest'
import { SIDE_BELLS } from '../data/bellNotes.ts'
import { cueVariants, variantKey } from '../data/soundCues.ts'
import { PITS } from '../data/world/outerTerrain.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { SimView } from '../sim/view.ts'
import { createSoundscape, placeOf, regionAt, type SoundPlaces } from './soundscape.ts'

const spotOf = (id: string) => {
  const found = VALLEY_LAYOUT.pois.find((each) => each.id === id)
  if (!found) throw new Error(`${id}가 없다`)
  return found.at
}
const PIT_IDS: readonly string[] = Object.keys(PITS).map((name) => `poi.${name}`)
const sluice = spotOf('poi.sluiceBell')

interface Scene {
  player?: object
  run?: object | null
  world?: object
  [part: string]: unknown
}
const viewOf = ({ player, run, world, ...more }: Scene): SimView => {
  const body = { health: 100, healthMax: 100, boil: { state: 'none', left01: 0 } }
  return {
    player: { ...sluice, ...body, ...player },
    run: run === null ? null : { bells: [], wedgesDriven: 0, ...run },
    world: { sootStage: 3, windZones: [], ...world },
    ...{ moths: [], fields: [], boss: null, ending: null },
    ...more,
  } as unknown as SimView
}
const hear = (scene: Scene = {}, places?: SoundPlaces) => {
  const calls = createSoundscape(places).read(viewOf(scene))
  return new Map(calls.map(({ variant, ...rest }) => [variantKey(variant), rest]))
}

test('지점마다 그 지역의 환경음이 하나 깔리고, 모두 미리 만든 파형이다', () => {
  const made = new Set(cueVariants('head.broad').map(variantKey))
  for (const { at, id, region } of VALLEY_LAYOUT.pois) {
    const keys = [...hear({ player: at }).keys()]
    const places = keys.filter((key) => key.startsWith('cue.ambience/'))
    const place = PIT_IDS.includes(id) ? 'pit' : regionAt(at)
    expect(places, id).toEqual([`cue.ambience/${place}`])
    if (id.endsWith('Yard')) expect(regionAt(at)).toBe(region)
    expect(keys.filter((key) => !made.has(key))).toEqual([])
  }
})

test('울리지 않은 곁종은 가까울수록 크게 웅웅거리고, 울리면 멎는다', () => {
  for (const [bell, { poi: id }] of SIDE_BELLS.entries()) {
    const { x, z } = spotOf(id)
    const hum = (far: number, bells: string[] = []) =>
      hear({ player: { x: x - far, z }, run: { bells } }).get(`cue.sideBellHum/${bell}`)
    expect(hum(4)?.gain, id).toBeGreaterThan(hum(20)?.gain ?? 1)
    expect(hum(20)?.pan, id).toBeGreaterThan(0.2)
    expect(hum(31), id).toBeUndefined()
    expect(hum(4, [id]), id).toBeUndefined()
  }
})

test('회차가 없는 연습장은 대주조당의 안이고, 굴은 바깥의 지역을 대신한다', () => {
  expect([...hear({ run: null }).keys()]).toEqual(['cue.ambience/region.greatFoundry'])
  expect(placeOf(viewOf({ run: null }))).toBe('region.greatFoundry')
  expect(placeOf(viewOf({}))).toBe(regionAt(sluice))
  const [{ center }] = Object.values(PITS)
  expect(placeOf(viewOf({ player: { ...center } }))).toBe('pit')
  expect(placeOf(viewOf({ player: { x: 9000, z: 9000 } }))).toBeNull()
})

test('나방, 불, 바람은 가까이에서만 들린다', () => {
  const moth = (far: number) => ({ alive: true, x: sluice.x + far, z: sluice.z })
  const wings = (...fars: number[]) => hear({ moths: fars.map(moth) }).get('cue.mothWings')?.gain
  expect(wings(13)).toBeUndefined()
  expect(wings(3, 3, 3, 3)).toBeGreaterThan(wings(3) ?? 1)

  const pool = { alive: true, kind: 'firePool', x: sluice.x + 3, z: sluice.z }
  const fires = [{ x: sluice.x - 5, z: sluice.z }]
  const both = hear({ fields: [pool] }, { fires, lamps: [] })
  expect(both.get('cue.fireBurn/oil')?.pan).toBeGreaterThan(0)
  expect(both.get('cue.fireBurn/coal')?.pan).toBeLessThan(0)

  const zone = (from: number) => [
    { x: sluice.x + from, z: sluice.z - 50 },
    { x: sluice.x + from + 40, z: sluice.z - 50 },
    { x: sluice.x + from + 40, z: sluice.z + 50 },
    { x: sluice.x + from, z: sluice.z + 50 },
  ]
  const wind = (from: number) =>
    hear({ world: { windZones: [zone(from)] } }).get('cue.ambience/windZone')?.gain
  expect(wind(-10)).toBeCloseTo(1)
  expect(wind(6)).toBeCloseTo(0.5)
  expect(wind(13)).toBeUndefined()
})

test('도편수와 싸우면 환경음이 물러나고, 큰풀무가 멎으면 더 고요하다', () => {
  const place = `cue.ambience/${regionAt(sluice)}`
  const gain = (boss: object | null) => hear({ boss }).get(place)?.gain ?? 0
  const fight = gain({ bellows: { stage: 'blow' } })
  expect(fight).toBeLessThan(gain(null))
  expect(gain({ bellows: { stage: 'still' } })).toBeLessThan(fight * 0.5)
})

test('엔딩에서는 시간과 함께 모든 고리가 그친다', () => {
  for (const step of ['quench', 'strike', 'done']) {
    expect(hear({ ending: { step } }).size, step).toBe(0)
  }
})
