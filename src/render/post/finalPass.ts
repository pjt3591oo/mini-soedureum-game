import {
  GLSL3,
  Matrix3,
  NoBlending,
  RawShaderMaterial,
  type Texture,
  Uniform,
  Vector2,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'
import { COLOR_AIDS } from '../../data/colorAid.ts'
import finalFragment from '../shaders/final.frag?raw'
import fullscreenVertex from '../shaders/fullscreen.vert?raw'
import type { ColorAid } from '../types.ts'
import { SATURATION } from './toneMap.ts'

export const VIGNETTE = 0.2

export const setColorAid = (into: Matrix3, aid: ColorAid): void => {
  into.set(...(COLOR_AIDS[aid] as Parameters<Matrix3['set']>))
}

/** 톤매핑, 그레이딩, 비네트, 밝기 보정, 디더(05의 14.2절) */
export class FinalPass extends Pass {
  readonly uniforms = {
    tHdr: new Uniform<Texture | null>(null),
    uSaturation: new Uniform(SATURATION),
    uVignette: new Uniform(VIGNETTE),
    uGamma: new Uniform(1),
    uColorAid: new Uniform(new Matrix3()),
    uDither: new Uniform(1),
    uFrame: new Uniform(0),
    /** 되울림의 짙기와 단계를 여는 순간(vfx/echoAir.ts) */
    uEcho: new Uniform(new Vector2()),
  }
  /** null이면 캔버스에 그린다. 룩 검사가 잠시 바꾼다 */
  output: WebGLRenderTarget | null = null
  private readonly quad: FullScreenQuad

  constructor() {
    super()
    // 버퍼를 왕복하지 않는다. 장면은 늘 같은 타깃에 있다
    this.needsSwap = false
    this.quad = new FullScreenQuad(
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: fullscreenVertex,
        fragmentShader: finalFragment,
        uniforms: this.uniforms,
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
      }),
    )
  }

  override render(gl: WebGLRenderer, _write: WebGLRenderTarget, read: WebGLRenderTarget): void {
    this.uniforms.tHdr.value = read.texture
    gl.setRenderTarget(this.output)
    this.quad.render(gl)
  }

  override dispose(): void {
    this.quad.material.dispose()
    this.quad.dispose()
  }
}
