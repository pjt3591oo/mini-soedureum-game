import { type ShaderMaterial, Uniform, Vector3 } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { Rgb } from '../post/toneMap.ts'
import contactFragment from '../shaders/contact.frag?raw'
import contactVertex from '../shaders/contact.vert?raw'
import markerFragment from '../shaders/marker.frag?raw'
import markerVertex from '../shaders/marker.vert?raw'
import { PREMULTIPLIED } from './character.ts'
import { EMISSIVE } from './palette.ts'
import { createShaderMaterial, joinChunks } from './shaderSource.ts'

export const color = (rgb: Rgb) => new Uniform(new Vector3(...rgb))
export const colors = (list: readonly Rgb[]) => new Uniform(list.map((rgb) => new Vector3(...rgb)))
/** 지형과 겹친 판이 지형 위에 남게 한다 */
export const ABOVE_GROUND = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }

/** 지면에 그은 선은 예고색보다 조금 어둡다. 띠 여럿이 함께 켜지고 꺼져도 화면이 번쩍이지 않는다 */
const LINE_LEVEL = 0.72

/** 해로운 자리의 테두리(lines.glsl) */
export const borderColors = () => ({
  uTeleLine: new Uniform(new Vector3(...EMISSIVE.telegraph).multiplyScalar(LINE_LEVEL)),
  uTeleDark: color(EMISSIVE.telegraphDark),
})

/** 지면 표식. 안개를 받지 않는다 */
export function createMarkerMaterial(shared: SharedUniforms): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {
      ...borderColors(),
      uBand: color(EMISSIVE.darkNavy),
      uSignal: color(EMISSIVE.signal),
      uHeatColor: colors([EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow, EMISSIVE.signal]),
      uSheen: colors([EMISSIVE.waterSheen, EMISSIVE.oilSheen, EMISSIVE.ash]),
    },
    joinChunks(['common'], markerVertex),
    joinChunks(['common', 'look', 'lines'], markerFragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND },
  )
}

export function createContactMaterial(shared: SharedUniforms): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {},
    joinChunks(['common'], contactVertex),
    joinChunks(['common', 'shapes'], contactFragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND },
  )
}
