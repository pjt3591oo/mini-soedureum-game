import { afterEach, expect, test } from 'vitest'
import { bellOf } from '../data/bellNotes.ts'
import { cueVariants, variantKey } from '../data/soundCues.ts'
import { STAGES } from '../data/stages.ts'
import { regionHere } from '../data/world/stages/here.ts'
import { enterStage, findPoi, STAGE_MAPS, stageHere } from '../data/world/stages/index.ts'
import type { PoiId } from '../shared/ids.ts'
import { STAGE_IDS } from '../shared/stages.ts'
import type { SimView } from '../sim/view.ts'
import { createSoundscape, placeOf, type SoundPlaces } from './soundscape.ts'

afterEach(() => enterStage('stage.pond'))
const spotOf = (id: PoiId) => {
  const found = findPoi(id)
  if (!found) throw new Error(`${id}가 없다`)
  return found.poi.at
}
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
  for (const stage of STAGE_IDS) {
    enterStage(stage)
    for (const { at, id, kind } of stageHere().layout.pois) {
      const keys = [...hear({ player: at }).keys()]
      const places = keys.filter((key) => key.startsWith('cue.ambience/'))
      const { region } = STAGES[stage]
      if (kind === 'moldPit') expect(places, id).toEqual(['cue.ambience/pit'])
      // 거리는 제 파형이 없어 둘을 빌린다
      else if (region === 'region.sunkenStreet') expect(places, id).toHaveLength(2)
      else expect(places, id).toEqual([`cue.ambience/${region}`])
      expect(keys.filter((key) => !made.has(key))).toEqual([])
    }
  }
})

test('울리지 않은 곁종은 가까울수록 크게 웅웅거리고, 울리면 멎는다', () => {
  for (const stage of STAGE_IDS) {
    enterStage(stage)
    for (const { id, kind, at } of STAGE_MAPS[stage].layout.pois) {
      if (kind !== 'sideBell') continue
      const { x, z } = at
      const hum = (far: number, bells: string[] = []) =>
        hear({ player: { x: x - far, z }, run: { bells } }).get(`cue.sideBellHum/${bellOf(id)}`)
      expect(hum(4)?.gain, id).toBeGreaterThan(hum(20)?.gain ?? 1)
      expect(hum(20)?.pan, id).toBeGreaterThan(0.2)
      expect(hum(31), id).toBeUndefined()
      expect(hum(4, [id]), id).toBeUndefined()
    }
  }
})

test('회차가 없는 연습장은 대주조당의 안이고, 굴은 바깥의 지역을 대신한다', () => {
  expect([...hear({ run: null }).keys()]).toEqual(['cue.ambience/region.greatFoundry'])
  expect(placeOf(viewOf({ run: null }))).toBe('region.greatFoundry')
  expect(placeOf(viewOf({}))).toBe(regionHere(sluice.x, sluice.z))
  expect(placeOf(viewOf({ player: { x: 9000, z: 9000 } }))).toBeNull()
  enterStage('stage.charWood')
  expect(placeOf(viewOf({ player: { ...spotOf('poi.charPit') } }))).toBe('pit')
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
  const place = `cue.ambience/${regionHere(sluice.x, sluice.z)}`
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
