// 최종 패스의 식(05의 14.2절)을 CPU에서 그대로 계산한다. 셰이더의 짝은 shaders/final.frag이다.
// 식의 출처: three.js r188의 ACESFilmicToneMapping(MIT). 원식은 Stephen Hill의 ACES 맞춤(MIT)이다.

export type Rgb = readonly [r: number, g: number, b: number]

export const SATURATION = 0.95

/** 행 순서 */
const M1 = [
  [0.59719, 0.35458, 0.04823],
  [0.076, 0.90834, 0.01566],
  [0.0284, 0.13383, 0.83777],
] as const
const M2 = [
  [1.60475, -0.53108, -0.07367],
  [-0.10208, 1.10813, -0.00605],
  [-0.00327, -0.07276, 1.07602],
] as const

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1)

/** 선형 RGB의 휘도 */
export const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b

export const linearToSrgb = (x: number) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055
export const srgbToLinear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)

const multiply = (m: typeof M1 | typeof M2, [r, g, b]: Rgb): Rgb => [
  m[0][0] * r + m[0][1] * g + m[0][2] * b,
  m[1][0] * r + m[1][1] * g + m[1][2] * b,
  m[2][0] * r + m[2][1] * g + m[2][2] * b,
]
const map = ([r, g, b]: Rgb, f: (x: number) => number): Rgb => [f(r), f(g), f(b)]

/** 장면 선형 → 화면 선형 0~1 */
export function toneMap(color: Rgb): Rgb {
  const v = multiply(
    M1,
    map(color, (x) => x / 0.6),
  )
  const w = map(
    v,
    (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081),
  )
  return map(multiply(M2, w), clamp01)
}

/** 장면 선형 → 출력 sRGB 0~255(반올림 전). 비네트, 밝기 보정, 디더는 뺀다 */
export function displayColor(color: Rgb, saturation = SATURATION): Rgb {
  const c = toneMap(color)
  const y = luminance(c)
  return map(c, (x) => 255 * linearToSrgb(clamp01(y + (x - y) * saturation)))
}

/** 출력 sRGB 0~255의 명도(04의 5.1절). 단위 테스트만 쓴다. 룩 통계는 look/lookStats.ts가 잰다 */
export const displayValue = (srgb: Rgb) =>
  255 * linearToSrgb(luminance(map(srgb, (x) => srgbToLinear(x / 255))))

/** `#RRGGBB`를 선형으로 */
export function hexToLinear(hex: string): Rgb {
  const channel = (at: number) => srgbToLinear(Number.parseInt(hex.slice(at, at + 2), 16) / 255)
  return [channel(1), channel(3), channel(5)]
}

/** 휘도가 1이 되게 나눈다. 색을 바꿔도 밝기가 변하지 않는다(05의 5.1절) */
export function normalizeLuminance(color: Rgb): Rgb {
  const y = luminance(color)
  return map(color, (x) => x / y)
}
