// 고인 물과 기름(05의 12.2절). 청크마다 한 메시이고 재질은 하나를 함께 쓴다.
import { type ShaderMaterial, Uniform, Vector3 } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import fragment from '../shaders/water.frag?raw'
import vertex from '../shaders/water.vert?raw'
import { MEDIUM_BODY } from './palette.ts'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from './shaderSource.ts'

export function createWaterMaterial(shared: SharedUniforms): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {
      uWater: new Uniform(new Vector3(...MEDIUM_BODY.water.color)),
      uOil: new Uniform(new Vector3(...MEDIUM_BODY.oil.color)),
    },
    vertex,
    joinChunks(['common', 'lighting', 'shapes', 'fog', 'grain'], fragment),
    // 바닥에 붙은 표식이 수면에 가리지 않게 깊이는 쓰지 않는다
    { defines: { ...LIT_BY_POINTS }, transparent: true, depthWrite: false },
  )
}
