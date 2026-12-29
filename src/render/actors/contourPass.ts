// 인물의 윤곽을 찾는 밑그림(05의 11.8절). 본 장면보다 먼저 번호와 카메라에서의 거리만 그려 둔다.
// 몸의 셰이더가 둘레의 칸을 읽어, 제 몸이 끝나는 자리만 골라 테두리 빛을 세운다. 법선으로 찾으면 안쪽 주름에도 선다.
import {
  type BufferAttribute,
  BufferGeometry,
  GLSL3,
  HalfFloatType,
  InstancedMesh,
  NearestFilter,
  NoBlending,
  type PerspectiveCamera,
  RGFormat,
  Scene,
  ShaderMaterial,
  type Texture,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import character from '../shaders/character.glsl?raw'
import fragment from '../shaders/contour.frag?raw'
import vertex from '../shaders/contour.vert?raw'

export interface ContourPass {
  /** x는 개체 번호, y는 카메라에서의 거리(m). 빈 곳은 0이다 */
  readonly texture: Texture
  readonly scene: Scene
  /** 인스턴스 자료는 몸과 나눠 쓰고, 정점은 윤곽이 1 px 안에서 맞는 따로 만든 메시의 것을 쓴다 */
  add(mesh: InstancedMesh, trace: BufferAttribute): void
  /** 뼈를 따라 휘는 모형. 정점은 몸의 것을 그대로 쓴다 */
  addSkin(mesh: InstancedMesh, bones: Texture): void
  resize(width: number, height: number): void
  render(gl: WebGLRenderer, camera: PerspectiveCamera): void
  setEnabled(next: boolean): void
  dispose(): void
}

/** `first`가 거짓이면 그리지 않는다. 가독성 강화는 외곽선이 같은 일을 한다 */
export function createContourPass(first: boolean): ContourPass {
  let enabled = first
  const size = { width: 1, height: 1 }
  const target = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    format: RGFormat,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: true,
  })
  const scene = new Scene()
  scene.matrixWorldAutoUpdate = false
  const make = (bones: Texture | null) =>
    new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: `${character}\n${vertex}`,
      fragmentShader: fragment,
      blending: NoBlending,
      ...(bones && { defines: { SKIN: 1 }, uniforms: { tBones: { value: bones } } }),
    })
  const material = make(null)
  let skinned: ShaderMaterial | null = null
  const twins: [body: InstancedMesh, twin: InstancedMesh][] = []
  const pair = (body: InstancedMesh, geometry: BufferGeometry, own: ShaderMaterial) => {
    geometry.setAttribute('iState', body.geometry.getAttribute('iState'))
    const twin = new InstancedMesh(geometry, own, 0)
    twin.instanceMatrix = body.instanceMatrix
    twin.frustumCulled = false
    scene.add(twin)
    twins.push([body, twin])
  }
  return {
    texture: target.texture,
    scene,
    add(body, trace) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', trace)
      pair(body, geometry, material)
    },
    addSkin(body, bones) {
      skinned ??= make(bones)
      const geometry = new BufferGeometry()
      for (const name of ['position', 'aJoints', 'aWeights']) {
        geometry.setAttribute(name, body.geometry.getAttribute(name))
      }
      geometry.setIndex(body.geometry.getIndex())
      pair(body, geometry, skinned)
    },
    resize(width, height) {
      size.width = width
      size.height = height
      if (enabled) target.setSize(width, height)
    },
    setEnabled(next) {
      if (next && !enabled) target.setSize(size.width, size.height)
      enabled = next
    },
    render(gl, camera) {
      if (!enabled) return
      for (const [body, twin] of twins) {
        twin.count = body.count
        twin.visible = body.visible
      }
      const before = gl.getRenderTarget()
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, camera)
      gl.setRenderTarget(before)
    },
    dispose() {
      target.dispose()
      material.dispose()
      skinned?.dispose()
      for (const [, twin] of twins) {
        twin.geometry.dispose()
        scene.remove(twin)
      }
    },
  }
}
