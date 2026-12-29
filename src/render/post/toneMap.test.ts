import { describe, expect, test } from 'vitest'
import { ALBEDO, BELL_LIGHT, EMISSIVE, REGION_AIR, VILLAGE_AIR } from '../materials/palette.ts'
import {
  displayColor,
  displayValue,
  linearToSrgb,
  normalizeLuminance,
  type Rgb,
} from './toneMap.ts'

const E0 = 0.025
const hexOf = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))

describe('톤매핑', () => {
  test.each([
    [E0, 26],
    [2.6 * E0, 62],
    [3 * E0, 70],
    [5 * E0, 101],
    [0.18, 127],
    [1, 226],
  ])('회색 %f의 출력 명도는 %i이다(05의 14.2절)', (input, want) => {
    expect(Math.round(displayValue(displayColor([input, input, input])))).toBe(want)
  })
})

describe('발광과 표식의 입력', () => {
  test.each([
    ['흑열', EMISSIVE.black, '#7A1C12'],
    ['적열', EMISSIVE.red, '#E2571E'],
    ['황열', EMISSIVE.yellow, '#F6B23C'],
    ['달빛', EMISSIVE.moon, '#8FA8D8'],
    ['물 광택', EMISSIVE.waterSheen, '#A9BCD6'],
    ['기름 광택', EMISSIVE.oilSheen, '#9A7B52'],
    ['재', EMISSIVE.ash, '#9A9894'],
    ['강조선', EMISSIVE.accent, '#DCE4F0'],
    ['남흑', EMISSIVE.darkNavy, '#0D1017'],
    ['예고 어둠띠', EMISSIVE.telegraphDark, '#04211D'],
    ['예고', EMISSIVE.telegraph, '#62E8CE'],
    ['못골의 안개', REGION_AIR['region.pondVillage'].fog, '#3C4542'],
    ['물목 마을의 안개', VILLAGE_AIR['stage.pond'].fog, '#44463F'],
    ['숯막 숲의 안개', REGION_AIR['region.charWood'].fog, '#4C4B49'],
    ['찌끼벌의 안개', REGION_AIR['region.slagFlat'].fog, '#443C31'],
    ['식은 능선의 안개', REGION_AIR['region.coldRidge'].fog, '#5A636B'],
    ['대주조당의 안개', REGION_AIR['region.greatFoundry'].fog, '#302725'],
    ['가라앉은 거리의 안개', REGION_AIR['region.sunkenStreet'].fog, '#31373D'],
    ['숯막 마을의 안개', VILLAGE_AIR['stage.charWood'].fog, '#504A44'],
    ['찌끼벌 마을의 안개', VILLAGE_AIR['stage.slagFlat'].fog, '#4B402F'],
    ['능선 마을의 안개', VILLAGE_AIR['stage.coldRidge'].fog, '#555B5D'],
    ['거리 마을의 안개', VILLAGE_AIR['stage.sunkenStreet'].fog, '#393633'],
    ['주조당 마을의 안개', VILLAGE_AIR['stage.greatFoundry'].fog, '#3B2F28'],
  ] as [string, Rgb, string][])('%s이 04의 hex로 나온다', (_, input, hex) => {
    const out = displayColor(input)
    hexOf(hex).forEach((want, i) => {
      expect(Math.abs(Math.round(out[i]) - want)).toBeLessThanOrEqual(1)
    })
  })

  test('신호 선의 명도는 224다', () => {
    expect(Math.abs(displayValue(displayColor(EMISSIVE.signal)) - 224)).toBeLessThanOrEqual(1)
  })
})

test('알베도 상수가 04의 hex와 같다', () => {
  const round = (color: Rgb) => color.map((x) => Math.round(255 * linearToSrgb(x)))
  expect(round(ALBEDO.stone)).toEqual(hexOf('#605C57'))
  expect(round(ALBEDO.shellUpper)).toEqual(hexOf('#8C8D84'))
  expect(round(ALBEDO.playerCloth)).toEqual(hexOf('#CDBBA4'))
})

test.each([
  [0, [1.354, 0.936, 0.595]],
  [1, [1.403, 0.927, 0.53]],
  [2, [1.285, 0.955, 0.601]],
  [3, [1.195, 0.973, 0.69]],
])('종메 빛색 %i의 norm이 05의 6.1절 표와 같다', (index, want) => {
  const got = normalizeLuminance(BELL_LIGHT[index].color)
  want.forEach((value, i) => {
    expect(got[i]).toBeCloseTo(value, 2)
  })
})
