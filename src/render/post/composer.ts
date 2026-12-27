import {
  type Camera,
  HalfFloatType,
  type Scene,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FinalPass } from './finalPass.ts'

const BLOOM = { strength: 0.3, radius: 0.5, threshold: 1 }

/** 패스는 받은 크기의 1/2에서 시작한다. `divide`가 2면 1/4에서 시작한다(05의 14.1절) */
class Bloom extends UnrealBloomPass {
  divide = 1

  override setSize(width: number, height: number): void {
    super.setSize(width / this.divide, height / this.divide)
  }
}

export interface Pipeline {
  readonly composer: EffectComposer
  readonly final: FinalPass
  /** 장면 선형 HDR. 그린 뒤에 읽는다 */
  readonly hdr: WebGLRenderTarget
  resize(width: number, height: number, bloomDivide: number): void
  render(): void
  dispose(): void
}

/** HalfFloat 장면(MSAA 4배) → 블룸 → 최종 패스(05의 3.1절) */
export function createPipeline(
  gl: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  /** 장면보다 먼저 그려 둘 밑그림 */
  before: { resize(width: number, height: number): void; render(): void },
): Pipeline {
  const target = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 4,
    depthBuffer: true,
    stencilBuffer: true,
  })
  const composer = new EffectComposer(gl, target)
  // RenderPass와 블룸은 readBuffer(둘째 벌)에 그린다. 첫째 벌은 쓰지 않으므로 표본을 두지 않는다
  composer.renderTarget1.samples = 0
  const bloom = new Bloom(new Vector2(2, 2), BLOOM.strength, BLOOM.radius, BLOOM.threshold)
  const final = new FinalPass()
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(final)
  return {
    composer,
    final,
    get hdr() {
      return composer.readBuffer
    },
    resize(width, height, bloomDivide) {
      bloom.divide = bloomDivide
      composer.setSize(width, height)
      before.resize(width, height)
    },
    render() {
      before.render()
      composer.render(0)
    },
    dispose() {
      for (const pass of composer.passes) pass.dispose()
      composer.dispose()
    },
  }
}
