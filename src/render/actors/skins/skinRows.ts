// 개체마다의 뼈 행렬을 담는 그림. 한 줄이 한 개체이고, 정점 셰이더가 줄 번호로 읽는다(character.glsl의 SKIN).
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'
import { ROW_FLOATS } from './fit.ts'

export interface SkinRows {
  readonly texture: DataTexture
  readonly data: Float32Array
  readonly count: number
}
export function createSkinRows(count: number): SkinRows {
  const data = new Float32Array(ROW_FLOATS * count)
  const texture = new DataTexture(data, ROW_FLOATS / 4, count, RGBAFormat, FloatType)
  texture.minFilter = NearestFilter
  texture.magFilter = NearestFilter
  texture.needsUpdate = true
  return { texture, data, count }
}
