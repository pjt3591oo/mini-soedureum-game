// 숯막 숲의 공기 재질: 그을음 둑의 연기와 숯가마의 불티
import type { ShaderMaterial } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import bankFragment from '../shaders/bankSmoke.frag?raw'
import mistVertex from '../shaders/mist.vert?raw'
import sparkFragment from '../shaders/spark.frag?raw'
import sparkVertex from '../shaders/spark.vert?raw'
import { PREMULTIPLIED } from './character.ts'
import { color } from './marker.ts'
import { POND_PAINTS } from './palette.ts'
import { createShaderMaterial, joinChunks } from './shaderSource.ts'

export const createBankMaterial = (shared: SharedUniforms): ShaderMaterial =>
  createShaderMaterial(
    shared,
    {},
    joinChunks(['common', 'lighting'], mistVertex),
    joinChunks(
      ['common', 'lighting', 'fog', 'shapes', 'smoke', 'grain', 'contour', 'bank'],
      bankFragment,
    ),
    PREMULTIPLIED,
  )

export const createSparkMaterial = (shared: SharedUniforms): ShaderMaterial =>
  createShaderMaterial(
    shared,
    { uSpark: color(POND_PAINTS.ember) },
    joinChunks(['common', 'lighting', 'fog'], sparkVertex),
    sparkFragment,
    PREMULTIPLIED,
  )
