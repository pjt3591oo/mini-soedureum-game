import { describe, expect, test } from 'vitest'
import { ALBEDO, BELL_LIGHT, EMISSIVE, FOG_COLOR } from '../materials/palette.ts'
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
    ['안개', FOG_COLOR, '#0E131C'],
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
  [0, [1.943, 0.784, 0.361]],
  [1, [2.218, 0.717, 0.216]],
  [2, [1.633, 0.881, 0.318]],
  [3, [1.372, 0.942, 0.482]],
])('종메 빛색 %i의 norm이 05의 6.1절 표와 같다', (index, want) => {
  const got = normalizeLuminance(BELL_LIGHT[index].color)
  want.forEach((value, i) => {
    expect(got[i]).toBeCloseTo(value, 2)
  })
})
