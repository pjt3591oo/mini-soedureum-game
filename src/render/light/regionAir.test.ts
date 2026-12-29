import { Vector3 } from 'three'
import { afterEach, expect, test } from 'vitest'
import { STAGES } from '../../data/stages.ts'
import { villageShare } from '../../data/world/stages/here.ts'
import { enterStage, stageHere } from '../../data/world/stages/index.ts'
import { STAGE_IDS } from '../../shared/stages.ts'
import { REGION_AIR, VILLAGE_AIR } from '../materials/palette.ts'
import { luminance } from '../post/toneMap.ts'
import type { RenderView, RenderWorld } from '../types.ts'
import { createRegionAir } from './regionAir.ts'

afterEach(() => enterStage('stage.pond'))

const terrain = {} as RenderWorld['terrain']
const openAir = (land: RenderWorld['terrain']) => {
  const shared = {
    uAmbient: { value: new Float32Array(3) },
    uMoon: { value: new Float32Array(3) },
    uFogColor: { value: new Vector3() },
  }
  const air = createRegionAir(shared as never, { terrain: land })
  const draw = (x: number, z: number, tick: number) => {
    shared.uAmbient.value = Float32Array.from([0.2, 0.22, 0.25])
    shared.uMoon.value = Float32Array.from([0.1, 0.1, 0.1])
    air.update({ player: { x, z }, time: { tick } } as unknown as RenderView, 0)
    return [...shared.uAmbient.value]
  }
  return { shared, draw }
}

test('스테이지마다 땅과 마을이 제 공기를 받는다', () => {
  for (const id of STAGE_IDS) {
    enterStage(id)
    const { at, far } = stageHere().village
    expect(villageShare(at.x, at.z)).toBe(1)
    expect(villageShare(at.x + far, at.z)).toBe(0)
    const { shared, draw } = openAir(terrain)
    draw(at.x, at.z, 0)
    expect(shared.uFogColor.value.x).toBeCloseTo(VILLAGE_AIR[id].fog[0], 6)
    // 시계가 되돌아가면 곧바로 맞춘다
    draw(at.x + far, at.z, -1)
    expect(shared.uFogColor.value.x).toBeCloseTo(REGION_AIR[STAGES[id].region].fog[0], 6)
  }
})

test('땅이 없는 방은 어느 스테이지에서나 못골의 공기다', () => {
  enterStage('stage.slagFlat')
  const { shared, draw } = openAir(undefined)
  const { at } = stageHere().village
  draw(at.x, at.z, 0)
  expect(shared.uFogColor.value.x).toBeCloseTo(REGION_AIR['region.pondVillage'].fog[0], 6)
})

test('밝기는 그대로 두고 색만 옮기며, 마을을 나서면 몇 초에 걸쳐 따라간다', () => {
  enterStage('stage.coldRidge')
  const { at, far } = stageHere().village
  const { shared, draw } = openAir(terrain)
  const inside = draw(at.x, at.z, 0)
  expect(luminance(inside as never)).toBeCloseTo(luminance([0.2, 0.22, 0.25]), 6)
  expect(luminance([...shared.uMoon.value] as never)).toBeCloseTo(0.1, 6)
  // 한 프레임에는 거의 바뀌지 않는다
  const first = draw(at.x + far, at.z, 1)
  first.forEach((value, c) => {
    expect(Math.abs(value - inside[c])).toBeLessThan(0.02 * inside[c])
  })
  const later = draw(at.x + far, at.z, 1200)
  expect(later[2] / later[0]).toBeGreaterThan(inside[2] / inside[0])
  expect(shared.uFogColor.value.x).toBeCloseTo(REGION_AIR['region.coldRidge'].fog[0], 4)
})
