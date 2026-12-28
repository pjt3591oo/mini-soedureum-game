// 굴 "깊은 거푸집"의 빛과 공기(04의 9.5절). 하늘이 없다. 빛 밖은 차가운 쇳빛 어둠이고, 쇳물이 있는 데만 덥다.
// 밝기(휘도)는 골짜기의 것을 지키므로 발밑의 지면과 예고는 굴에서도 같은 밝기로 읽힌다.

import { I0, LAMP_COLOR } from '../frame/smooth.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { hexToLinear, luminance, normalizeLuminance, type Rgb } from '../post/toneMap.ts'

/** 벽 너머는 검댕이 낀 어둠이다 */
const FOG: Rgb = [0.0125, 0.0071, 0.0062]
const FOG_START = 13
const FOG_MOST = 0.8
/** 휘도가 1인 색: 쇠에 되비친 어스름과, 천장의 틈으로 새는 쇳물 빛 */
const GLOOM = normalizeLuminance(hexToLinear('#7E6F6B'))
const GLARE = normalizeLuminance(hexToLinear('#AC8C7A'))

/** 쇳물이 되비치는 빛은 등보다 붉고 세다. 밝기의 상한은 셰이더의 groundExposure가 지킨다 */
const MELT = normalizeLuminance(hexToLinear('#DA9E72')).map((c) => 1.4 * I0 * c)

const ambient = new Float32Array(3)
const moon = new Float32Array(3)

/** 프레임의 빛과 안개(frame.ts, echoAir.ts)를 정한 뒤에 부른다 */
export function applyDelveAir(
  { uFog, uFogColor, uAmbient, uMoon, uLand, uYard, uBank, uLampColor }: SharedUniforms,
  readable: boolean,
): void {
  const tint = (from: ArrayLike<number>, to: Rgb, out: Float32Array) => {
    const y = luminance([from[0], from[1], from[2]])
    for (let c = 0; c < 3; c++) out[c] = to[c] * y
    return out
  }
  uAmbient.value = tint(uAmbient.value, GLOOM, ambient) as Float32Array<ArrayBuffer>
  uMoon.value = tint(uMoon.value, GLARE, moon) as Float32Array<ArrayBuffer>
  uLampColor.value.set(MELT[0], MELT[1], MELT[2])
  uFogColor.value.set(...FOG)
  uFog.value.x = Math.max(uFog.value.x, FOG_START)
  uFog.value.y = readable ? Math.min(uFog.value.y, 0.5) : FOG_MOST
  // 골짜기의 지역 공기와 그을음 둑은 좌표가 겹치므로 끈다
  uLand.value.set(0, 0)
  uYard.value = 0
  for (const bank of uBank.value) bank.set(0, 0, 0, 0)
}

/** 골짜기로 나올 때 한 번. 나머지는 골짜기의 공기가 프레임마다 다시 쓴다 */
export function clearDelveAir({ uLampColor }: SharedUniforms): void {
  uLampColor.value.set(...LAMP_COLOR)
}
