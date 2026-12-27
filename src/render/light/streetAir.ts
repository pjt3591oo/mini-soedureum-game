// 가라앉은 거리의 빛과 공기(04의 9.6절). 하늘 대신 굳은 쇳물이 덮여 있다. 틈으로 드는 바깥빛은 차고 옅으며,
// 등과 창만 따뜻하다. 밝기(휘도)는 골짜기의 것을 지키므로 발밑의 지면과 예고는 여기서도 같은 밝기로 읽힌다.

import { I0 } from '../frame/smooth.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { hexToLinear, luminance, normalizeLuminance, type Rgb } from '../post/toneMap.ts'

/** 멀리는 재가 뜬 잿빛 어둠이다 */
const FOG: Rgb = [0.0086, 0.0084, 0.0098]
const FOG_START = 14
const FOG_MOST = 0.82
/** 휘도가 1인 색: 쇠에 되비친 어스름과, 천장의 틈으로 드는 바깥빛 */
const GLOOM = normalizeLuminance(hexToLinear('#74737A'))
const SKY = normalizeLuminance(hexToLinear('#97A6BA'))
/** 틈은 드물고 둘레가 어두워 들판의 달빛보다 세게 든다. 지면의 상한은 셰이더의 groundExposure가 지킨다 */
const BEAM = 2.6
const LAMP = normalizeLuminance(hexToLinear('#E5A862')).map((c) => 1.1 * I0 * c)

const ambient = new Float32Array(3)
const moon = new Float32Array(3)

/** 프레임의 빛과 안개를 정한 뒤에 부른다. 나올 때는 delveAir.ts의 `clearDelveAir`가 되돌린다 */
export function applyStreetAir(
  { uFog, uFogColor, uAmbient, uMoon, uLand, uYard, uBank, uLampColor }: SharedUniforms,
  readable: boolean,
): void {
  const tint = (from: ArrayLike<number>, to: Rgb, out: Float32Array) => {
    const y = luminance([from[0], from[1], from[2]])
    for (let c = 0; c < 3; c++) out[c] = to[c] * y
    return out as Float32Array<ArrayBuffer>
  }
  uAmbient.value = tint(uAmbient.value, GLOOM, ambient)
  uMoon.value = tint(uMoon.value, SKY, moon).map((c) => c * BEAM)
  uLampColor.value.set(LAMP[0], LAMP[1], LAMP[2])
  uFogColor.value.set(...FOG)
  uFog.value.x = Math.max(uFog.value.x, FOG_START)
  uFog.value.y = readable ? Math.min(uFog.value.y, 0.5) : FOG_MOST
  uLand.value.set(0, 0)
  uYard.value = 0
  for (const bank of uBank.value) bank.set(0, 0, 0, 0)
}
