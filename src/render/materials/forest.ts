// 숯막 숲의 공기 재질: 그을음 둑의 연기, 숯가마의 불티와 낮게 깔린 연기
import type { ShaderMaterial } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import bankFragment from '../shaders/bankSmoke.frag?raw'
import kilnSmokeFragment from '../shaders/kilnSmoke.frag?raw'
import kilnSmokeVertex from '../shaders/kilnSmoke.vert?raw'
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

export const createKilnSmokeMaterial = (shared: SharedUniforms): ShaderMaterial =>
  createShaderMaterial(
    shared,
    {},
    joinChunks(['common', 'lighting'], kilnSmokeVertex),
    joinChunks(
      ['common', 'lighting', 'fog', 'shapes', 'smoke', 'grain', 'contour', 'bank'],
      kilnSmokeFragment,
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
