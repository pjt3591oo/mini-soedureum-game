import { DoubleSide, NoBlending, type ShaderMaterial } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import fragment from '../shaders/flora.frag?raw'
import vertex from '../shaders/flora.vert?raw'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from './shaderSource.ts'

/**
 * 풀과 나무(05의 12.6절). `isTall`은 몸을 가리는 것이라 가림 구멍이 뚫린다. 무릎 아래의 것은 가려진 몸의 윤곽
 * (character.ts의 silhouette)을 그린 다음에 그린다. 풀잎에 가린 다리가 벽 뒤의 몸처럼 비치지 않는다
 */
export function createFloraMaterial(shared: SharedUniforms, isTall: boolean): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {},
    joinChunks(['common', 'lighting', 'shapes', 'smoke', 'fog', 'bank'], vertex),
    joinChunks(['common', 'cutout'], fragment),
    {
      defines: { ...LIT_BY_POINTS, ...(isTall && { TALL: 1 }) },
      side: DoubleSide,
      ...(!isTall && { transparent: true, blending: NoBlending }),
    },
  )
}
