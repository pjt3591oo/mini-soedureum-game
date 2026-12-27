import type { ShaderMaterial } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import fragment from '../shaders/surface.frag?raw'
import vertex from '../shaders/surface.vert?raw'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from './shaderSource.ts'

/** 정적 소품. 플레이어와 예고를 가리는 조각은 스스로 버린다 */
export function createPropMaterial(shared: SharedUniforms): ShaderMaterial {
  const chunks = [
    'common',
    'lighting',
    'look',
    'shapes',
    'bellPattern',
    'fog',
    'grain',
    'cutout',
    'ash',
    'farGround',
    'foundryGround',
    'bank',
  ] as const
  return createShaderMaterial(
    shared,
    {},
    joinChunks(['common', 'cutout'], vertex),
    joinChunks(chunks, fragment),
    {
      defines: { ...LIT_BY_POINTS },
    },
  )
}
