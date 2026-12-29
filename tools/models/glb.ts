// 받은 glb에서 쓸 것만 읽는다: 메시 하나, 뼈 52개, 그림 셋.

export type Mat = Float64Array
export interface Source {
  position: Float32Array
  normal: Float32Array
  uv: Float32Array
  joints: Uint8Array
  weights: Float32Array
  index: Uint32Array
  /** 뼈의 이름(`mixamorig:` 없이)과, 묶을 때의 자리에서 점을 옮기는 행렬, 관절의 월드 행렬 */
  names: string[]
  skinning: Mat[]
  world: Mat[]
  color: Uint8Array
  normalMap: Uint8Array
  orm: Uint8Array | null
}

interface Node {
  name?: string
  children?: number[]
  rotation?: number[]
  scale?: number[]
  translation?: number[]
  matrix?: number[]
}

export function multiply(a: Mat, b: Mat): Mat {
  const out = new Float64Array(16)
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
    }
  }
  return out
}
function local({ matrix, rotation, scale = [1, 1, 1], translation = [0, 0, 0] }: Node): Mat {
  if (matrix) return Float64Array.from(matrix)
  const [x, y, z, w] = rotation ?? [0, 0, 0, 1]
  const turn = [
    ...[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    ...[2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    ...[2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ]
  const out = new Float64Array(16)
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++) out[c * 4 + r] = turn[c * 3 + r] * scale[c]
  out.set(translation, 12)
  out[15] = 1
  return out
}

const READERS = {
  5120: [1, (v: DataView, o: number) => v.getInt8(o), 127],
  5121: [1, (v: DataView, o: number) => v.getUint8(o), 255],
  5122: [2, (v: DataView, o: number) => v.getInt16(o, true), 32767],
  5123: [2, (v: DataView, o: number) => v.getUint16(o, true), 65535],
  5125: [4, (v: DataView, o: number) => v.getUint32(o, true), 1],
  5126: [4, (v: DataView, o: number) => v.getFloat32(o, true), 1],
} as const
const WIDTH: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

export function readGlb(file: Uint8Array): Source {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('glb가 아니다')
  const long = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + long)))
  const start = 20 + long + 8
  const bytesOf = (at: number) => {
    const { byteOffset = 0, byteLength } = json.bufferViews[at]
    return file.subarray(start + byteOffset, start + byteOffset + byteLength)
  }
  const read = (at: number): Float64Array => {
    const {
      componentType,
      type,
      count,
      normalized,
      bufferView,
      byteOffset = 0,
    } = json.accessors[at]
    const [size, get, most] = READERS[componentType as keyof typeof READERS]
    const { byteStride, byteOffset: from = 0 } = json.bufferViews[bufferView]
    const width = WIDTH[type]
    const step = byteStride ?? width * size
    const out = new Float64Array(count * width)
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < width; k++) {
        const value = get(view, start + from + byteOffset + i * step + k * size)
        out[i * width + k] = normalized ? value / most : value
      }
    }
    return out
  }

  const nodes: Node[] = json.nodes
  const world: Mat[] = []
  const walk = (at: number, parent: Mat | null) => {
    const own = local(nodes[at])
    world[at] = parent ? multiply(parent, own) : own
    for (const child of nodes[at].children ?? []) walk(child, world[at])
  }
  for (const root of json.scenes[json.scene ?? 0].nodes) walk(root, null)

  const [{ primitives }] = json.meshes
  const { attributes, indices, material } = primitives[0]
  const [skin] = json.skins
  const inverse = read(skin.inverseBindMatrices)
  const joints: number[] = skin.joints
  const imageOf = (slot?: { index: number }) =>
    slot ? bytesOf(json.images[json.textures[slot.index].source].bufferView) : null
  const { pbrMetallicRoughness: pbr, normalTexture } = json.materials[material]
  const color = imageOf(pbr.baseColorTexture)
  const normalMap = imageOf(normalTexture)
  if (!color || !normalMap) throw new Error('색이나 결의 그림이 없다')
  return {
    position: Float32Array.from(read(attributes.POSITION)),
    normal: Float32Array.from(read(attributes.NORMAL)),
    uv: Float32Array.from(read(attributes.TEXCOORD_0)),
    joints: Uint8Array.from(read(attributes.JOINTS_0)),
    weights: Float32Array.from(read(attributes.WEIGHTS_0)),
    index: Uint32Array.from(read(indices)),
    names: joints.map((at) => (nodes[at].name ?? '').replace('mixamorig:', '')),
    skinning: joints.map((at, i) => multiply(world[at], inverse.slice(i * 16, i * 16 + 16) as Mat)),
    world: joints.map((at) => world[at]),
    color,
    normalMap,
    orm: imageOf(pbr.metallicRoughnessTexture),
  }
}
