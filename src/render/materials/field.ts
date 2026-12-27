// 장판의 바닥과, 그 위에 선 낮은 불꽃·연기(05의 10.3절)
import type { ShaderMaterial } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { luminance, type Rgb } from '../post/toneMap.ts'
import fieldFragment from '../shaders/field.frag?raw'
import spriteFragment from '../shaders/fieldSprite.frag?raw'
import spriteVertex from '../shaders/fieldSprite.vert?raw'
import markerVertex from '../shaders/marker.vert?raw'
import { PREMULTIPLIED } from './character.ts'
import { ABOVE_GROUND, borderColors, color, colors } from './marker.ts'
import { EMISSIVE, MEDIUM_BODY } from './palette.ts'
import { createShaderMaterial, joinChunks } from './shaderSource.ts'

/** 불의 핵. 장면 선형 휘도 3 */
const CORE_LUMINANCE = 3
const HOT = [EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow] as const

export function createFieldMaterial(shared: SharedUniforms): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {
      ...borderColors(),
      uHot: colors(HOT),
      uOil: color(MEDIUM_BODY.oil.color),
      uWater: color(MEDIUM_BODY.water.color),
      uAsh: color(MEDIUM_BODY.ash.color),
      uSheen: color(EMISSIVE.waterSheen),
    },
    joinChunks(['common'], markerVertex),
    joinChunks(['common', 'lighting', 'look', 'lines'], fieldFragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND, defines: { FIELD: 1 } },
  )
}

export function createFieldSpriteMaterial(shared: SharedUniforms): ShaderMaterial {
  const scale = CORE_LUMINANCE / luminance(EMISSIVE.signal)
  const core = EMISSIVE.signal.map((c) => c * scale) as unknown as Rgb
  const smoke = ['common', 'lighting', 'shapes', 'smoke'] as const
  return createShaderMaterial(
    shared,
    { uHot: colors(HOT), uCore: color(core), uAsh: color(MEDIUM_BODY.ash.color) },
    joinChunks(['common', 'lighting', 'fog', 'shapes', 'smoke'], spriteVertex),
    joinChunks([...smoke, 'contour', 'look'], spriteFragment),
    PREMULTIPLIED,
  )
}
