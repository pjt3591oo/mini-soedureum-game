// 입자의 두 재질(05의 13.5절): 더하는 빛과, 뒤를 가리는 미리 곱한 알파
import { AddEquation, CustomBlending, OneFactor, type ShaderMaterial } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { normalizeLuminance, type Rgb } from '../post/toneMap.ts'
import fragment from '../shaders/particle.frag?raw'
import vertex from '../shaders/particle.vert?raw'
import { PREMULTIPLIED } from './character.ts'
import { color, colors } from './marker.ts'
import { ALBEDO, EMISSIVE, MATTER, MEDIUM_BODY } from './palette.ts'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from './shaderSource.ts'

const NONE: Rgb = [0, 0, 0]
/** 색 번호의 차례. 셰이더의 `uTint`는 열한 칸이다 */
export const GLOW = { white: 0, yellow: 1, red: 2 } as const
export const TINT = {
  ...{ steam: 0, smoke: 1, shell: 2, rust: 3, dust: 4, ash: 5 },
  ...{ mud: 6, char: 7, ice: 8, wood: 9, cloth: 10 },
} as const

const chunks = ['common', 'lighting', 'fog', 'shapes', 'smoke'] as const

export function createGlowMaterial(shared: SharedUniforms): ShaderMaterial {
  const tints = [EMISSIVE.signal, EMISSIVE.yellow, EMISSIVE.red].map(normalizeLuminance)
  const edge = EMISSIVE.yellow.map((c) => c * 5) as unknown as Rgb
  return createShaderMaterial(
    shared,
    { uTint: colors([...tints, ...Array<Rgb>(8).fill(NONE)]), uEdge: color(edge) },
    joinChunks(chunks, vertex),
    joinChunks(['common', 'look'], fragment),
    {
      defines: { ADDITIVE: 1 },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    },
  )
}

export function createMatterMaterial(shared: SharedUniforms): ShaderMaterial {
  const { steam, smoke, rust, dust, mud, char, ice, wood, cloth } = MATTER
  return createShaderMaterial(
    shared,
    {
      uTint: colors([
        ...[steam, smoke, ALBEDO.shellUpper, rust, dust, MEDIUM_BODY.ash.color],
        ...[mud, char, ice, wood, cloth],
      ]),
    },
    joinChunks(chunks, vertex),
    joinChunks(['common', 'lighting', 'shapes', 'smoke', 'contour'], fragment),
    // 증기는 담금과 타격의 점광을 머금는다
    { ...PREMULTIPLIED, defines: { ...LIT_BY_POINTS } },
  )
}
