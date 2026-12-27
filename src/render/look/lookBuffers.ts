// 멈춘 한 프레임을 여러 재질로 다시 그려 읽는다(05의 17.1절). 화면을 바꾼 값은 모두 되돌린다.
import {
  FloatType,
  GLSL3,
  type Material,
  type Mesh,
  NearestFilter,
  NoBlending,
  type PerspectiveCamera,
  RawShaderMaterial,
  type Scene,
  type ShaderMaterial,
  Uniform,
  UnsignedByteType,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createShaderMaterial } from '../materials/shaderSource.ts'
import type { Pipeline } from '../post/composer.ts'
import fullscreenVertex from '../shaders/fullscreen.vert?raw'
import type { GroundBuffers } from './lookStats.ts'

export interface BufferSource {
  gl: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  pipeline: Pipeline
  uniforms: SharedUniforms
}

export interface LookBuffers extends GroundBuffers {
  width: number
  height: number
  /** 플레이어만 그린 분류 번호 */
  playerAlone: Uint8Array
  /** 디더를 켜고 안개만 4배 밝힌 출력 */
  brightFog: Uint8Array
}

const SOLID = ['ground', 'prop', 'actor']
const STATE = [
  'transparent',
  'side',
  'depthFunc',
  'depthTest',
  'depthWrite',
  'polygonOffset',
  'polygonOffsetFactor',
  'polygonOffsetUnits',
  'stencilWrite',
  'stencilRef',
  'stencilFunc',
  'stencilFail',
  'stencilZFail',
  'stencilZPass',
] as const satisfies readonly (keyof ShaderMaterial)[]

const COPY = `precision highp float;
precision highp sampler2D;
uniform sampler2D tHdr;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() { outColor = vec4(texture(tHdr, vUv).rgb, 1.0); }`

export function readLookBuffers(source: BufferSource, width: number, height: number): LookBuffers {
  const { gl, scene, camera, pipeline, uniforms } = source
  const { final } = pipeline
  const bytes = new WebGLRenderTarget(width, height, {
    type: UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: true,
  })
  const floats = new WebGLRenderTarget(width, height, { type: FloatType, depthBuffer: true })
  for (const { texture } of [bytes, floats]) {
    texture.minFilter = NearestFilter
    texture.magFilter = NearestFilter
  }
  const copyUniforms = { tHdr: new Uniform(pipeline.hdr.texture) }
  const copy = new FullScreenQuad(
    new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: fullscreenVertex,
      fragmentShader: COPY,
      uniforms: copyUniforms,
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    }),
  )
  const made: Material[] = []

  const readBytes = () => {
    const out = new Uint8Array(width * height * 4)
    gl.readRenderTargetPixels(bytes, 0, 0, width, height, out)
    return out
  }
  const readFloats = () => {
    const out = new Float32Array(width * height * 4)
    gl.readRenderTargetPixels(floats, 0, 0, width, height, out)
    return out
  }
  const renderFinal = () => {
    pipeline.render()
    return readBytes()
  }
  /** 최종 패스가 읽는 것과 같은 쌍선형 확대로 옮긴다 */
  const readHdr = () => {
    copyUniforms.tHdr.value = pipeline.hdr.texture
    gl.setRenderTarget(floats)
    copy.render(gl)
    return readFloats()
  }

  /** 그림의 재질을 상수만 더해 다시 컴파일한다. 상태를 그대로 옮겨 가림과 스텐실도 같게 한다 */
  const maskOf = (mesh: Mesh, defines: Record<string, number>) => {
    const original = mesh.material as ShaderMaterial
    const material = createShaderMaterial(
      uniforms,
      { ...original.uniforms, uLookPart: new Uniform(mesh.userData.part ?? 0) },
      original.vertexShader,
      original.fragmentShader,
      { defines: { ...original.defines, ...defines }, blending: NoBlending },
    )
    for (const key of STATE) Object.assign(material, { [key]: original[key] })
    made.push(material)
    return material
  }
  /** `looks`에 든 것만, 조명 대신 분류 번호나 자리를 칠한다. 나머지는 숨긴다 */
  const renderMask = (
    target: WebGLRenderTarget,
    looks: readonly string[],
    defines: Record<string, number>,
  ) => {
    const restore: (() => void)[] = []
    scene.traverse((each) => {
      const mesh = each as Mesh
      if (!mesh.isMesh) return
      const { material, visible } = mesh
      restore.push(() => {
        mesh.material = material
        mesh.visible = visible
      })
      if (looks.includes(mesh.userData.look)) mesh.material = maskOf(mesh, defines)
      else mesh.visible = false
    })
    gl.setRenderTarget(target)
    gl.clear()
    gl.render(scene, camera)
    for (const each of restore) each()
  }

  const before = {
    target: gl.getRenderTarget(),
    vignette: final.uniforms.uVignette.value,
    gamma: final.uniforms.uGamma.value,
    dither: final.uniforms.uDither.value,
    frame: final.uniforms.uFrame.value,
    fogMax: uniforms.uFog.value.y,
    fogColor: uniforms.uFogColor.value.clone(),
    innerPixel: uniforms.uOutput.value.z,
  }
  try {
    final.output = bytes
    final.uniforms.uVignette.value = 0
    final.uniforms.uGamma.value = 1
    final.uniforms.uDither.value = 0
    final.uniforms.uFrame.value = 0
    const out = renderFinal()
    const hdr = readHdr()

    uniforms.uFog.value.y = 0
    const clearOut = renderFinal()
    const clearHdr = readHdr()
    uniforms.uFog.value.y = before.fogMax

    uniforms.uFogColor.value.multiplyScalar(4)
    final.uniforms.uDither.value = 1
    const brightFog = renderFinal()

    // 이 버퍼들은 출력 크기로 그린다. 화소 하나가 출력 px 하나다
    uniforms.uOutput.value.z = 1
    renderMask(bytes, [...SOLID, 'marker', 'overlay'], { LOOK_MASK: 1 })
    const ids = readBytes()
    renderMask(bytes, ['actor'], { LOOK_MASK: 1, LOOK_ALONE: 1 })
    const playerAlone = readBytes()
    renderMask(floats, SOLID, { LOOK_DATA: 1 })
    const data = readFloats()
    return { width, height, out, clearOut, hdr, clearHdr, ids, playerAlone, data, brightFog }
  } finally {
    final.output = null
    final.uniforms.uVignette.value = before.vignette
    final.uniforms.uGamma.value = before.gamma
    final.uniforms.uDither.value = before.dither
    final.uniforms.uFrame.value = before.frame
    uniforms.uFog.value.y = before.fogMax
    uniforms.uFogColor.value.copy(before.fogColor)
    uniforms.uOutput.value.z = before.innerPixel
    gl.setRenderTarget(before.target)
    for (const material of made) material.dispose()
    copy.material.dispose()
    copy.dispose()
    bytes.dispose()
    floats.dispose()
  }
}
