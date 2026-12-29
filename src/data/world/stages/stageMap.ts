// 스테이지 하나의 지도(02의 2절). 저마다 1,024 m의 따로 된 땅이고 좌표도 저마다다.
import type { NpcId, PoiId } from '../../../shared/ids.ts'
import type { StageId } from '../../../shared/stages.ts'
import type { Vec2 } from '../../../shared/types.ts'
import type { GroundNoise } from '../pondTerrain.ts'
import type { UsableDef, WorldLayout } from '../worldDef.ts'

export interface FolkSpot extends Vec2 {
  id: NpcId
  /** 서서 보는 쪽(라디안). 135도가 카메라 쪽이다 */
  facing: number
}

export interface StageVillage {
  bell: PoiId
  /** 빈터의 가운데. `near`까지는 온전히 마을의 공기이고 `far`에서 지역의 공기로 풀린다(m) */
  at: Readonly<Vec2>
  near: number
  far: number
  folk: readonly FolkSpot[]
  board: Readonly<Vec2 & { facing: number; radius: number }>
  /** 돌을 깐 길. 그림뿐이다 */
  paths: readonly { points: readonly Vec2[]; width: number }[]
}

/** 스테이지의 땅 전체. 지역은 하나뿐이라 `RegionDef.area`에 이것을 준다 */
export const WHOLE = {
  polygon: [
    { x: 0, z: 0 },
    { x: 1024, z: 0 },
    { x: 1024, z: 1024 },
    { x: 0, z: 1024 },
  ],
} as const

export interface StageTerrain {
  height(x: number, z: number, noise: GroundNoise): number
  blocks?(x: number, z: number, noise: GroundNoise): boolean
}

export interface StageMap {
  id: StageId
  /** `start`는 처음 들어설 때 서는 자리다. 지점의 ID는 여섯 스테이지를 통틀어 하나뿐이다 */
  layout: WorldLayout
  terrains: Readonly<Record<string, StageTerrain>>
  village: StageVillage
  /** 다음 스테이지로 나가는 자리. 깬 뒤에 F로 쓴다. 마지막 스테이지에는 없다 */
  exit: Readonly<Vec2 & { facing: number; radius: number }> | null
  /** 길에서 할 일까지 곧장 가면 벽에 막히는 곳의 오솔길. 첫 점이 길에 이어진다. 화살표만 읽는다 */
  ways?: readonly (readonly Vec2[])[]
}

/** 마을과 출구가 F에 내놓는 것. 배치의 `usables`에 펼쳐 넣는다 */
export const villageUses = ({ bell, folk, board }: StageVillage): UsableDef[] => [
  ...folk.map(({ id, x, z }) => ({
    ...{ kind: 'npc' as const, npc: id, poi: bell },
    ...{ x, z, radius: 0.5 },
  })),
  { kind: 'board', poi: bell, x: board.x, z: board.z, radius: board.radius },
]
export const exitUse = (
  bell: PoiId,
  { x, z, radius }: NonNullable<StageMap['exit']>,
): UsableDef => ({
  ...{ kind: 'stageExit', poi: bell, x, z, radius },
})

export interface MorePois {
  /** 길가의 곁종 */
  bells: readonly string[]
  /** 상자가 있는 야영지 */
  camps: readonly string[]
  /** 담금통, 비문처럼 나머지 */
  others: readonly string[]
}
