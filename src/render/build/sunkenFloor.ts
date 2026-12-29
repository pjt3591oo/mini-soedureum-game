// 가라앉은 거리의 윗동네의 바닥에 무엇이 깔렸는가. 짝은 shaders/sunkenGround.glsl이다.
import { depthIn } from '../../data/world/landStrips.ts'
import {
  riverDepth,
  SUNKEN_LOOKS,
  type SunkenLook,
} from '../../data/world/stages/sunkenStreetTerrain.ts'

const stripsOf = (...looks: readonly SunkenLook[]) =>
  SUNKEN_LOOKS.filter(([look]) => looks.includes(look)).flatMap(([, strips]) => strips)
const CANAL = stripsOf('canal')
const PLAZA = stripsOf('market', 'court', 'town')
const ROUGH = stripsOf('hill', 'dike')
/** 두 바닥이 섞이는 폭과 강의 열이 닿는 거리(m) */
const BLEND = 3
const WARMTH = 12

const share = (depth: number) => Math.min(Math.max(0.5 + depth / (2 * BLEND), 0), 1)

/** 마른 수로, 넓은 마당, 허물어진 언덕인 정도와 쇳물 강에 가까운 정도 0~1 */
export const sunkenShare = (x: number, z: number): readonly [number, number, number, number] => [
  share(depthIn(x, z, CANAL)),
  share(depthIn(x, z, PLAZA)),
  share(depthIn(x, z, ROUGH)),
  Math.min(Math.max(1 + riverDepth(x, z) / WARMTH, 0), 1),
]
