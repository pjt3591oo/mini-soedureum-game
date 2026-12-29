// 조각을 붙여 재질을 만든다. 재질의 차이는 전처리 상수와 붙이는 조각으로만 가른다(05의 5.2절).
import { GLSL3, type IUniform, ShaderMaterial, type ShaderMaterialParameters } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import ash from '../shaders/ash.glsl?raw'
import bank from '../shaders/bank.glsl?raw'
import bellPattern from '../shaders/bellPattern.glsl?raw'
import character from '../shaders/character.glsl?raw'
import common from '../shaders/common.glsl?raw'
import contour from '../shaders/contour.glsl?raw'
import cutout from '../shaders/cutout.glsl?raw'
import deepYard from '../shaders/deepYard.glsl?raw'
import delveGround from '../shaders/delveGround.glsl?raw'
import farGround from '../shaders/farGround.glsl?raw'
import fog from '../shaders/fog.glsl?raw'
import foundryGround from '../shaders/foundryGround.glsl?raw'
import grain from '../shaders/grain.glsl?raw'
import lighting from '../shaders/lighting.glsl?raw'
import lines from '../shaders/lines.glsl?raw'
import look from '../shaders/look.glsl?raw'
import shapes from '../shaders/shapes.glsl?raw'
import slabs from '../shaders/slabs.glsl?raw'
import smoke from '../shaders/smoke.glsl?raw'
import streetGround from '../shaders/streetGround.glsl?raw'
import sunkenGround from '../shaders/sunkenGround.glsl?raw'

const CHUNKS = {
  ash,
  bank,
  bellPattern,
  character,
  common,
  contour,
  cutout,
  deepYard,
  delveGround,
  streetGround,
  sunkenGround,
  farGround,
  fog,
  foundryGround,
  grain,
  lighting,
  lines,
  look,
  shapes,
  slabs,
  smoke,
}
export type ShaderChunkName = keyof typeof CHUNKS

/** 점광을 받는 재질의 상수. 렌더러가 프리셋의 칸 수로 바꾼다 */
export const LIT_BY_POINTS = { POINTS: 8 } as const

export const joinChunks = (names: readonly ShaderChunkName[], main: string) =>
  [...names.map((name) => CHUNKS[name]), main].join('\n')

export function createShaderMaterial(
  shared: SharedUniforms,
  own: Record<string, IUniform>,
  vertexShader: string,
  fragmentShader: string,
  parameters: ShaderMaterialParameters = {},
): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    // 유니폼 객체를 복사하지 않고 참조로 나눠 쓴다
    uniforms: { ...shared, ...own },
    vertexShader,
    fragmentShader,
    ...parameters,
  })
}
