import { describe, expect, test } from 'vitest'
import { STREET_MAP } from '../../data/world/streetMap.ts'
import { bellLook, dressStreet, liveStreet } from '../world/streetStage.ts'
import { decodeFixedLight } from './bake.ts'
import { bakeUnder, DELVE_TEXEL } from './delveFloor.ts'
import {
  buildStreetFloor,
  buildStreetShafts,
  floorAt,
  isStreet,
  LOOKS,
  QUARTERS,
  streetCracks,
  streetEdge,
  streetFires,
  streetShades,
  streetSky,
} from './streetFloor.ts'

const map = STREET_MAP
const spots = Array.from({ length: 4000 }, (_, i) => ({
  x: map.area.x + (((i * 0.6180339887) % 1) * 2 - 1) * map.area.halfX,
  z: map.area.z + (((i * 0.7548776662) % 1) * 2 - 1) * map.area.halfZ,
}))

describe('가라앉은 거리의 바닥', () => {
  test('보행 경계의 부호가 규칙의 바닥과 같고 겹친 이음매는 끝으로 세지 않는다', () => {
    for (const { x, z } of spots) expect(streetEdge(map, x, z) <= 0).toBe(isStreet(map, x, z))
    const { x, z } = map.yard
    expect(streetEdge(map, x, z)).toBeLessThan(-10)
  })

  test('메시의 걷는 자리는 높이 0이고 칸마다 길 하나에 든다', () => {
    const { position, normal, land, spot, index } = buildStreetFloor(map)
    expect(index.length / 3).toBeLessThan(80_000)
    expect(spot.length / 2).toBe(position.length / 3)
    for (let i = 0; i < position.length / 3; i++) {
      if (normal[i * 4 + 3] <= 63) expect(position[i * 3 + 1]).toBe(0)
      expect(land[i * 4]).toBeLessThan(LOOKS.length)
      expect(land[i * 4 + 1]).toBeLessThan(QUARTERS.length)
    }
    for (let t = 0; t < index.length; t += 3) {
      const kinds = new Set(
        [0, 1, 2].map((k) => land.slice(index[t + k] * 4, index[t + k] * 4 + 3).join()),
      )
      expect(kinds.size).toBe(1)
    }
  })

  test('겹친 데서는 나중에 적힌 바닥이 위에 깔린다', () => {
    for (const { x, z } of spots.filter((at) => isStreet(map, at.x, at.z)).slice(0, 300)) {
      const over = map.floors.filter(
        (f) => Math.abs(x - f.x) <= f.halfX && Math.abs(z - f.z) <= f.halfZ,
      )
      expect(floorAt(map, x, z)).toBe(over.at(-1))
    }
  })

  test('종루 마당의 가운데에는 바깥빛이 들고 골목은 어둡다', () => {
    const cracks = streetCracks(map)
    const sky = streetSky(cracks)
    expect(sky(map.yard.x, map.yard.z)).toBeGreaterThan(0.95)
    const lit = spots.filter(({ x, z }) => isStreet(map, x, z) && sky(x, z) > 0.6).length
    const all = spots.filter(({ x, z }) => isStreet(map, x, z)).length
    // 틈은 드물어야 틈으로 보인다
    expect(lit / all).toBeGreaterThan(0.01)
    expect(lit / all).toBeLessThan(0.2)
    const { position, index } = buildStreetShafts(cracks)
    expect(position.every(Number.isFinite)).toBe(true)
    expect(index.length / 3).toBeLessThan(1000)
  })

  test('켜진 등의 밑은 밝고, 종지기의 종 셋과 상자는 뷰를 따라 바뀐다', () => {
    const structures = dressStreet(map)
    const lamp = structures.find(({ kind, state }) => kind === 'streetLamp' && state === 'lit')
    if (!lamp) throw new Error('켜진 등이 없다')
    const area = { x: lamp.x, z: lamp.z, halfX: 4, halfZ: 4 }
    const bake = bakeUnder(
      { area, edge: (x, z) => streetEdge(map, x, z) },
      map.solids.map((each) => ({
        ...{ ...each, kind: 'box' as const, facing: 0, bottom: 0, top: 5, gate: null },
      })),
      streetFires(structures),
    )
    const at = Math.round((lamp.z - bake.z) / DELVE_TEXEL) * bake.width
    const under = at + Math.round((lamp.x - bake.x) / DELVE_TEXEL)
    expect(decodeFixedLight(bake.data[under * 4 + 2])).toBeGreaterThan(0.2)

    expect(structures.some(({ kind }) => kind === 'hangingBell' || kind === 'chest')).toBe(false)
    const calm = liveStreet({ map, chests: map.chests.map(() => false) }, null)
    expect(calm.filter(({ kind }) => kind === 'hangingBell').map(({ state }) => state)).toEqual([
      ...['cold', 'cold', 'cold'],
    ])
    expect(calm.filter(({ kind }) => kind === 'chest')).toHaveLength(8)
    const bell = { x: 0, z: 0, wave01: 0 }
    expect(bellLook({ ...bell, ready01: 0.5, fallen: false })).toBe('hot')
    expect(bellLook({ ...bell, ready01: 0.5, fallen: true })).toBe('fallen')
  })

  test('집의 앞면은 제 덩이의 그림자 밖에 선다', () => {
    const shades = streetShades(map)
    for (const { kind, x, z } of map.facades.filter(({ kind }) => kind === 'houseFront')) {
      const inside = shades.some(
        (box) => Math.abs(x - box.x) < box.halfX - 0.4 && Math.abs(z - box.z) < box.halfZ - 0.4,
      )
      expect(inside, `${kind} ${x},${z}`).toBe(false)
    }
  })
})
