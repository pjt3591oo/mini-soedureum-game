// 적마다의 죽는 모습(04의 12.3절). 표가 리그의 파트를 바르게 가리키는지와, 셰이더와 같은 값인지를 본다.
import { expect, test } from 'vitest'
import glsl from '../shaders/character.glsl?raw'
import { crowdWeight, DEATHS, WAY, WAY_SECONDS } from './deaths.ts'
import { visualsOf } from './rigs.ts'

const NEW = [
  ...['mudHopper', 'gaffer', 'charHound', 'logThrower', 'slagCrab'],
  ...['spewer', 'frostBell', 'galeKite', 'castGuard', 'sledger'],
].map((name) => `enemy.${name}` as keyof typeof DEATHS)

test('따로 무너지는 파트는 그 몸에 있다', () => {
  for (const [id, { parts = {} }] of Object.entries(DEATHS)) {
    const own = visualsOf(id).flatMap((visual) => visual.parts.map(({ shape }) => shape))
    for (const shape of Object.keys(parts)) expect(own, id).toContain(shape)
  }
})

test('지역의 열 종은 비틀쇠와 다르게 죽고, 그 가운데 여섯 가지가 넘게 갈린다', () => {
  const looks = NEW.map((id) => {
    const { stuff, way } = DEATHS[id]
    expect(way, id).not.toBe(WAY.scrap)
    return `${stuff}/${way}`
  })
  expect(new Set(looks).size).toBeGreaterThanOrEqual(6)
})

test('셰이더가 같은 번호와 같은 수명을 쓴다', () => {
  for (const [name, way] of Object.entries(WAY)) {
    if (name === 'scrap') continue
    const label = name.toUpperCase()
    expect(glsl).toContain(`const float ${label} = ${way}.0;`)
    // 끝에서 셋째 값이 수명이다
    const row = glsl.match(new RegExp(`isWay\\(${label}\\)\\) return Way\\((.*)\\);`))?.[1]
    expect(Number(row?.split(',').at(-3)), name).toBe(WAY_SECONDS[way])
  }
})

test('맞은 수의 무게는 하나에서 0이고 열여섯에서 그친다', () => {
  expect(crowdWeight(1)).toBe(0)
  expect(crowdWeight(4)).toBeCloseTo(0.5)
  expect(crowdWeight(16)).toBe(1)
  expect(crowdWeight(90)).toBe(1)
})
