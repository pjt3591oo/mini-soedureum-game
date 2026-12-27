import type { ArenaDef } from '../../data/world/arena.ts'
import type { WorldDef } from '../../data/world/worldDef.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { Land } from './land.ts'
import { buildColliderIndex } from './spatialHash.ts'
import { buildWalkGrid, type WalkGrid } from './walkGrid.ts'

/** sim이 읽는 월드. 만든 뒤 바뀌지 않으므로 여러 sim이 함께 쓸 수 있다 */
export interface SimWorld {
  readonly def: Readonly<WorldDef>
  readonly colliders: readonly Readonly<Collider>[]
  /** (x, z)에서 r 안에 걸치는 충돌체의 번호를 작은 것부터 `out`에 담고 개수를 돌려준다 */
  queryColliders(x: number, z: number, r: number, out: number[]): number
  /** 1 m 칸마다의 막힘. 흐름장과 적이 나올 자리가 읽는다 */
  readonly walk: WalkGrid
  /** 전투 방이면 그 정의. 있으면 sim이 파도를 진행하고 곁종을 울린 상태로 시작한다 */
  readonly arena: DeepReadonly<ArenaDef> | null
  /** 생성한 월드의 높이, 땅의 막힘, 문, 둑. null이면 땅은 높이 0의 평면이고 막는 것은 충돌체뿐이다 */
  readonly land: Land | null
}

export interface SimWorldOptions {
  def: Readonly<WorldDef>
  colliders?: readonly Collider[]
  arena?: DeepReadonly<ArenaDef>
  /** 보행 격자를 만들 정사각형. 빼면 월드 전체다. 바깥은 막힌 것으로 본다 */
  area?: { x: number; z: number; size: number }
}

export function createSimWorld({ def, colliders = [], arena, area }: SimWorldOptions): SimWorld {
  return {
    def,
    colliders,
    queryColliders: buildColliderIndex(colliders),
    walk: buildWalkGrid(def, colliders, area ?? { x: 0, z: 0, size: def.size }),
    arena: arena ?? null,
    land: null,
  }
}

/** 정적 충돌체(06의 8.3절). 종메 빛의 그림자도 이것으로 만든다 */
export interface Collider {
  kind: 'circle' | 'box'
  x: number
  z: number
  /** 원은 `halfX`가 반경이다 */
  halfX: number
  halfZ: number
  /** 라디안. 박스의 긴 쪽(halfX)이 향하는 방향 */
  facing: number
  /** 월드 높이 y */
  bottom: number
  top: number
  /** 문의 충돌체면 그 문의 id */
  gate: string | null
}

/** render가 받는 모양 */
export type SimWorldView = DeepReadonly<SimWorld>
export type ColliderView = DeepReadonly<Collider>
