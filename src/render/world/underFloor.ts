// 하늘이 없는 장소의 바닥 메시와 구운 빛 텍스처. 굴(delveStage.ts)과 가라앉은 거리(streetStage.ts)가 함께 쓴다.
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  Mesh,
  RGBAFormat,
  type Scene,
  type ShaderMaterial,
  type Texture,
  Uniform,
  UnsignedByteType,
  Vector4,
} from 'three'
import { DELVE_TEXEL, type DelveBake, type DelveFloorMesh } from '../build/delveFloor.ts'
import { HEIGHT_TEXTURE_SIZE, type SharedUniforms } from '../frame/uniforms.ts'

export interface UnderFloor {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  show(
    data: DelveFloorMesh,
    bake: DelveBake,
    center: { readonly x: number; readonly z: number },
  ): void
  hide(): void
  dispose(): void
}

export function createUnderFloor(
  scene: Scene,
  shared: SharedUniforms,
  createMaterial: (light: Uniform<Texture>, area: Uniform<Vector4>) => ShaderMaterial,
): UnderFloor {
  const light = new Uniform<Texture>(lightTexture(new Uint8Array(4), 1, 1))
  const area = new Uniform(new Vector4(0, 0, 1, 1))
  // 들어서는 순간에 셰이더를 만들지 않게 넓이 없는 바닥을 첫 화면에서 한 번 그려 둔다
  const mesh = new Mesh(emptyFloor(), createMaterial(light, area))
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.visible = false
  mesh.userData.look = 'ground'
  mesh.userData.warm = true
  scene.add(mesh)
  return {
    mesh,
    show(data, { x, z, width, height, data: texels }, center) {
      light.value.dispose()
      light.value = lightTexture(texels, width, height)
      // 첫 칸의 가운데가 서북 모서리에 놓인다
      const half = DELVE_TEXEL / 2
      const scale = 1 / DELVE_TEXEL
      area.value.set(x - half, z - half, scale / width, scale / height)
      mesh.geometry.dispose()
      mesh.geometry = toFloor(data)
      mesh.visible = true
      // 바닥은 높이 0이다
      ;(shared.tHeight.value.image.data as Float32Array).fill(0)
      shared.tHeight.value.needsUpdate = true
      const side = HEIGHT_TEXTURE_SIZE - 1
      shared.uHeightOrigin.value.set(center.x - side / 2, center.z - side / 2)
    },
    hide() {
      mesh.visible = false
      mesh.geometry.dispose()
      mesh.geometry = emptyFloor()
    },
    dispose() {
      scene.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.dispose()
      light.value.dispose()
    },
  }
}

/** 점광의 칸 수는 셰이더 상수라 프리셋이 바뀌었으면 다시 만든다 */
export function setPoints(material: ShaderMaterial, points: number): void {
  if (material.defines.POINTS === points) return
  material.defines.POINTS = points
  material.needsUpdate = true
}

function lightTexture(data: Uint8Array, width: number, height: number): DataTexture {
  const texture = new DataTexture(
    data as Uint8Array<ArrayBuffer>,
    width,
    height,
    RGBAFormat,
    UnsignedByteType,
  )
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

const toFloor = ({ position, normal, land, spot, index }: DelveFloorMesh): BufferGeometry => {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aNormal', new BufferAttribute(normal, 4, true))
  geometry.setAttribute('aDelve', new BufferAttribute(land, 4, true))
  geometry.setAttribute('aSpot', new BufferAttribute(spot, 2))
  geometry.setIndex(new BufferAttribute(index, 1))
  return geometry
}
const emptyFloor = () =>
  toFloor({
    position: new Float32Array(9),
    normal: new Int8Array(12),
    land: new Uint8Array(12),
    spot: new Float32Array(6),
    index: new Uint32Array([0, 1, 2]),
  })
