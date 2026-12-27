// 묶음의 glTF와 trim 질감을 읽는다. 소품 묶음이 쓰는 만큼만 안다: 노드의 이동·회전·크기, 삼각형, 8비트 PNG.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { inflateSync } from 'node:zlib'

type Vec = readonly [x: number, y: number, z: number]
export type Color = readonly [r: number, g: number, b: number]

export interface SourceFace {
  points: readonly [Vec, Vec, Vec]
  /** glTF 재질의 이름 */
  material: string
  /** 질감과 꼭짓점 색을 곱한 평균. 선형이다 */
  color: Color
}

interface Accessor {
  bufferView: number
  byteOffset?: number
  componentType: number
  count: number
  type: string
  normalized?: boolean
}
interface Gltf {
  nodes: {
    mesh?: number
    children?: number[]
    translation?: number[]
    rotation?: number[]
    scale?: number[]
  }[]
  scenes: { nodes: number[] }[]
  meshes: {
    primitives: { attributes: Record<string, number>; indices: number; material: number }[]
  }[]
  accessors: Accessor[]
  bufferViews: { byteOffset?: number; byteStride?: number }[]
  buffers: { uri: string }[]
  materials: {
    name: string
    pbrMetallicRoughness?: { baseColorTexture?: { index: number }; baseColorFactor?: number[] }
  }[]
  textures?: { source: number }[]
  images?: { uri: string }[]
}

const LANES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
const READERS: Record<number, [bytes: number, read: (view: DataView, at: number) => number]> = {
  5121: [1, (view, at) => view.getUint8(at)],
  5123: [2, (view, at) => view.getUint16(at, true)],
  5125: [4, (view, at) => view.getUint32(at, true)],
  5126: [4, (view, at) => view.getFloat32(at, true)],
}
const FULL: Record<number, number> = { 5121: 255, 5123: 65535 }

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

interface Picture {
  width: number
  height: number
  /** 선형 RGB */
  pixels: Float32Array
}
const pictures = new Map<string, Picture>()

/** 줄을 섞지 않은 8비트 RGB(A) PNG */
function readPng(path: string): Picture {
  const found = pictures.get(path)
  if (found) return found
  const file = readFileSync(path)
  const packed: Buffer[] = []
  let [width, height, lanes] = [0, 0, 0]
  for (let at = 8; at < file.length; ) {
    const size = file.readUInt32BE(at)
    const name = file.toString('latin1', at + 4, at + 8)
    const body = file.subarray(at + 8, at + 8 + size)
    if (name === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      const [bits, kind, , , interlace] = body.subarray(8)
      if (bits !== 8 || (kind !== 2 && kind !== 6) || interlace)
        throw new Error(`못 읽는 PNG: ${path}`)
      lanes = kind === 6 ? 4 : 3
    } else if (name === 'IDAT') packed.push(body)
    at += size + 12
  }
  const raw = inflateSync(Buffer.concat(packed))
  const row = width * lanes
  const bytes = new Uint8Array(row * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]
    for (let i = 0; i < row; i++) {
      const left = i >= lanes ? bytes[y * row + i - lanes] : 0
      const up = y > 0 ? bytes[(y - 1) * row + i] : 0
      const corner = y > 0 && i >= lanes ? bytes[(y - 1) * row + i - lanes] : 0
      const guess = left + up - corner
      const [a, b, c] = [left, up, corner].map((each) => Math.abs(guess - each))
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner
      const add = [0, left, up, (left + up) >> 1, paeth][filter]
      bytes[y * row + i] = raw[y * (row + 1) + 1 + i] + add
    }
  }
  const pixels = new Float32Array(width * height * 3)
  for (let i = 0; i < width * height; i++)
    for (let c = 0; c < 3; c++) pixels[i * 3 + c] = toLinear(bytes[i * lanes + c] / 255)
  const picture = { width, height, pixels }
  pictures.set(path, picture)
  return picture
}

/** 삼각형이 덮는 자리에 고르게 놓은 표본의 무게중심 좌표 */
const SPOTS = [0, 1, 2, 3, 4, 5].flatMap((i) =>
  Array.from(
    { length: 6 - i },
    (_, j): Vec => [(i + 1 / 3) / 6, (j + 1 / 3) / 6, 1 - (i + j + 2 / 3) / 6],
  ),
)

/** 장면의 삼각형 모두. 원본의 좌표 그대로다(위가 y, 앞이 +z) */
export function readGltf(path: string): SourceFace[] {
  const root = dirname(path)
  const gltf = JSON.parse(readFileSync(path, 'utf8')) as Gltf
  const file = readFileSync(join(root, gltf.buffers[0].uri))
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  const read = (index: number): number[][] => {
    const {
      bufferView,
      byteOffset = 0,
      componentType,
      count,
      type,
      normalized,
    } = gltf.accessors[index]
    const [bytes, get] = READERS[componentType]
    const lanes = LANES[type]
    const { byteOffset: base = 0, byteStride = bytes * lanes } = gltf.bufferViews[bufferView]
    const full = normalized ? FULL[componentType] : 1
    return Array.from({ length: count }, (_, i) =>
      Array.from(
        { length: lanes },
        (_, k) => get(view, base + byteOffset + i * byteStride + k * bytes) / full,
      ),
    )
  }
  const faces: SourceFace[] = []
  const walk = (index: number, outer: (at: Vec) => Vec) => {
    const {
      mesh,
      children = [],
      translation: t = [0, 0, 0],
      rotation,
      scale: s = [1, 1, 1],
    } = gltf.nodes[index]
    const [qx, qy, qz, qw] = rotation ?? [0, 0, 0, 1]
    const place = ([x, y, z]: Vec): Vec => {
      const v = [x * s[0], y * s[1], z * s[2]]
      const u = [
        2 * (qy * v[2] - qz * v[1]),
        2 * (qz * v[0] - qx * v[2]),
        2 * (qx * v[1] - qy * v[0]),
      ]
      return outer([
        v[0] + qw * u[0] + qy * u[2] - qz * u[1] + t[0],
        v[1] + qw * u[1] + qz * u[0] - qx * u[2] + t[1],
        v[2] + qw * u[2] + qx * u[1] - qy * u[0] + t[2],
      ])
    }
    for (const { attributes, indices, material } of mesh === undefined
      ? []
      : gltf.meshes[mesh].primitives) {
      const points = read(attributes.POSITION).map((at) => place(at as unknown as Vec))
      const uvs = attributes.TEXCOORD_0 === undefined ? null : read(attributes.TEXCOORD_0)
      const tints = attributes.COLOR_0 === undefined ? null : read(attributes.COLOR_0)
      const order = read(indices).map(([i]) => i)
      const { name, pbrMetallicRoughness: look } = gltf.materials[material]
      const texture = look?.baseColorTexture?.index
      const uri =
        texture === undefined ? null : gltf.images?.[gltf.textures?.[texture].source ?? 0].uri
      const picture = uri ? readPng(join(root, decodeURIComponent(uri))) : null
      const factor = look?.baseColorFactor ?? [1, 1, 1]
      for (let i = 0; i < order.length; i += 3) {
        const three = [order[i], order[i + 1], order[i + 2]]
        const color = [0, 0, 0]
        for (const spot of SPOTS) {
          const blend = (list: number[][], k: number) =>
            three.reduce((sum, at, corner) => sum + list[at][k] * spot[corner], 0)
          let texel = [1, 1, 1]
          if (picture && uvs) {
            const { width, height, pixels } = picture
            const [u, v] = [blend(uvs, 0), blend(uvs, 1)]
            const px = Math.min(Math.floor((u - Math.floor(u)) * width), width - 1)
            const py = Math.min(Math.floor((v - Math.floor(v)) * height), height - 1)
            const from = (py * width + px) * 3
            texel = [pixels[from], pixels[from + 1], pixels[from + 2]]
          }
          for (let c = 0; c < 3; c++)
            color[c] += (texel[c] * factor[c] * (tints ? blend(tints, c) : 1)) / SPOTS.length
        }
        faces.push({
          points: three.map((at) => points[at]) as unknown as SourceFace['points'],
          material: name,
          color: color as unknown as Color,
        })
      }
    }
    for (const child of children) walk(child, place)
  }
  for (const node of gltf.scenes[0].nodes) walk(node, (at) => at)
  return faces
}
