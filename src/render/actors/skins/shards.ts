// 모형이 부서질 때의 조각. 성긴 단계의 면을 낱낱이 풀고 가까운 면끼리 한 덩이로 묶는다.
import { BufferAttribute } from 'three'
import { buildChunks } from '../../build/chunks.ts'
import type { SkinShape } from './skinStore.ts'

/** 풀어 놓은 정점과 덩이. 덩이의 난수에 그 덩이가 따르는 뼈 번호를 더해 둔다(character.glsl의 chunkCenter) */
export function shardsOf({ attributes, index }: SkinShape): Record<string, BufferAttribute> {
  const order = index.array
  const out: Record<string, BufferAttribute> = {}
  for (const [name, { array, itemSize, normalized }] of Object.entries(attributes)) {
    const Kind = array.constructor as new (size: number) => typeof array
    const loose = new Kind(order.length * itemSize)
    for (let i = 0; i < order.length; i++) {
      for (let k = 0; k < itemSize; k++) {
        loose[i * itemSize + k] = array[order[i] * itemSize + k]
      }
    }
    out[name] = new BufferAttribute(loose, itemSize, normalized)
  }
  const chunks = buildChunks(out.position.array as Float32Array)
  const boneOf = new Map<string, number>()
  for (let i = 0; i < chunks.length; i += 4) {
    const key = chunks.subarray(i, i + 4).join()
    const bone = boneOf.get(key) ?? out.aJoints.array[i]
    boneOf.set(key, bone)
    chunks[i + 3] = bone + Math.min(chunks[i + 3], 0.99)
  }
  const joints = out.aJoints.array
  const weights = out.aWeights.array
  for (let i = 0; i < joints.length; i += 4) {
    const both = weights[i] + weights[i + 1]
    joints[i + 2] = Math.round((255 * weights[i]) / Math.max(both, 1))
  }
  delete out.aWeights
  out.aChunk = new BufferAttribute(chunks, 4)
  return out
}
