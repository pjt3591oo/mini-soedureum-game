// 줄인 모형을 내려받아 그릴 수 있게 편다. 하나라도 없으면 그 몸만 제 손으로 빚은 모습으로 남는다.
import {
  BufferAttribute,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  SRGBColorSpace,
  Texture,
} from 'three'
import { SKIN_IDS, type SkinHeader, type SkinId, VERTEX_BYTES } from './skinList.ts'

export interface SkinShape {
  readonly attributes: Readonly<Record<string, BufferAttribute>>
  readonly index: BufferAttribute
}
export interface SkinModel {
  readonly id: SkinId
  readonly header: SkinHeader
  readonly near: SkinShape
  /** 떼의 먼 몸, 외곽선, 부서지는 조각 */
  readonly far: SkinShape
  readonly color: Texture
  /** xy는 결, z는 거칠기와 쇠(tools/models/paint.ts) */
  readonly detail: Texture
}

function shapeOf(
  file: ArrayBuffer,
  from: number,
  { vertices, indices }: SkinHeader['lods'][number],
  { from: low, size }: SkinHeader,
): SkinShape {
  const view = new DataView(file, from, vertices * VERTEX_BYTES)
  const position = new Float32Array(vertices * 3)
  const normal = new Int8Array(vertices * 4)
  const uv = new Uint16Array(vertices * 2)
  const joints = new Uint8Array(vertices * 4)
  const weights = new Uint8Array(vertices * 4)
  for (let i = 0; i < vertices; i++) {
    const o = i * VERTEX_BYTES
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = low[k] + (size[k] * view.getUint16(o + k * 2, true)) / 65535
      normal[i * 4 + k] = view.getInt8(o + 8 + k)
    }
    for (let k = 0; k < 2; k++) uv[i * 2 + k] = view.getUint16(o + 12 + k * 2, true)
    for (let k = 0; k < 4; k++) {
      joints[i * 4 + k] = view.getUint8(o + 16 + k)
      weights[i * 4 + k] = view.getUint8(o + 20 + k)
    }
  }
  const start = from + vertices * VERTEX_BYTES
  return {
    attributes: {
      position: new BufferAttribute(position, 3),
      aNormal: new BufferAttribute(normal, 4, true),
      aUv: new BufferAttribute(uv, 2, true),
      aJoints: new BufferAttribute(joints, 4),
      aWeights: new BufferAttribute(weights, 4, true),
    },
    index: new BufferAttribute(new Uint16Array(file.slice(start, start + indices * 2)), 1),
  }
}

async function textureOf(bytes: Uint8Array<ArrayBuffer>, isColor: boolean): Promise<Texture> {
  const blob = new Blob([bytes], { type: 'image/webp' })
  const image = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const texture = new Texture(image, undefined, ClampToEdgeWrapping, ClampToEdgeWrapping)
  texture.flipY = false
  texture.colorSpace = isColor ? SRGBColorSpace : NoColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** 파일 하나를 편다: 머리글의 길이, 머리글, 두 단계의 점과 면, 그림 둘(tools/models/build.ts) */
export async function readSkin(id: SkinId, file: ArrayBuffer): Promise<SkinModel> {
  const long = new DataView(file).getUint32(0, true)
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as SkinHeader
  let at = 4 + long
  const shapes = header.lods.map((lod) => {
    const shape = shapeOf(file, at, lod, header)
    at += lod.vertices * VERTEX_BYTES + Math.ceil((lod.indices * 2) / 4) * 4
    return shape
  })
  const [first, second] = header.images
  const [color, detail] = await Promise.all([
    textureOf(new Uint8Array(file, at, first), true),
    textureOf(new Uint8Array(file, at + first, second), false),
  ])
  return { id, header, near: shapes[0], far: shapes[1], color, detail }
}

/** 받을 수 있는 것을 모두 받는다. 없는 것은 조용히 건너뛴다 */
export async function loadSkins(): Promise<SkinModel[]> {
  const found = await Promise.all(
    SKIN_IDS.map(async (id) => {
      try {
        const answer = await fetch(`${import.meta.env.BASE_URL}skins/${id}.bin`)
        // 개발 서버는 없는 파일에 첫 화면의 html을 준다
        const isPage = answer.headers.get('content-type')?.includes('html')
        if (!answer.ok || isPage) return null
        return await readSkin(id, await answer.arrayBuffer())
      } catch {
        return null
      }
    }),
  )
  return found.filter((each) => each !== null)
}
