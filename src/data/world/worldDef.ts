import type {
  BankId,
  BossId,
  DistrictId,
  EliteId,
  EnemyId,
  Medium,
  NpcId,
  PoiId,
  RegionId,
  SkillId,
} from '../../shared/ids.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { Structure, StructureKind } from './structures.ts'

/** 월드의 틀. 전투 방처럼 배치가 없는 월드는 이것만 쓴다 */
export interface WorldDef {
  /** 월드 한 변(m) */
  size: number
  /** 걸을 수 없는 가장자리의 폭(m) */
  edgeBand: number
  start: Vec2
}

export const WORLD_DEF: WorldDef = {
  size: 1024,
  edgeBand: 30,
  start: { x: 334, z: 944 },
}

/**
 * 손으로 정한 월드의 거시 구조(06의 8.3절). `sim/world/generate.ts`가 이것으로 월드를 만든다.
 * 좌표는 월드 m, 각도는 라디안이다. 배열의 순서가 결과에 들어가므로 줄을 옮기면 월드가 달라진다.
 */
export interface WorldLayout extends WorldDef {
  /** 모서리에서 두 축으로 잰 거리의 합이 이보다 작으면 산비탈이다(02의 2.1절) */
  cornerCut: number
  /** 원을 먼저 판정하고 그다음 다각형을 본다 */
  regions: readonly RegionDef[]
  roads: readonly RoadDef[]
  pois: readonly PoiDef[]
  templates: Readonly<Record<string, TemplateDef>>
  gates: readonly GateDef[]
  banks: readonly BankDef[]
  /** 절벽, 깊은 물, 담장처럼 둘레를 막는 띠 */
  barriers: readonly BarrierDef[]
  districts: readonly DistrictDef[]
  courtyard: CourtyardDef | null
  heatables: readonly HeatableDef[]
  windZones: readonly (readonly Vec2[])[]
  /** 무리를 두지 않는 자리(쐐기문 앞마당) */
  quietZones: readonly (readonly Vec2[])[]
  packs: readonly PackDef[]
  /** 손으로 놓은 무리. 이것이 하나라도 있는 지역에서는 무리를 뽑지 않는다 */
  handPacks?: readonly HandPackDef[]
  /** 흩뿌린 소품을 두지 않는 빈터. 싸울 자리다 */
  glades?: readonly (Vec2 & { radius: number })[]
  /** 걷는 땅에 손으로 세운 나무. 다른 소품을 다 놓은 뒤에 세워 앞의 자리를 밀지 않는다 */
  trees?: readonly Structure[]
  /** F로 쓰는 것 */
  usables?: readonly UsableDef[]
  /** 되울림 2단계부터 새 보스가 서는 빈터. 이야기의 지도와 셈에 들지 않도록 `pois`와 따로 둔다 */
  deepYards?: readonly PoiDef[]
}

/** F로 쓰는 것 하나. `radius`는 몸의 반경이고, 쓰는 거리는 그 가장자리부터 잰다(m) */
export interface UsableDef extends Vec2 {
  kind:
    | 'bell'
    | 'vat'
    | 'chest'
    | 'altar'
    | 'rack'
    | 'plate'
    | 'npc'
    | 'delve'
    | 'board'
    | 'street'
    | 'streetExit'
    /** 다음 스테이지로 나가는 자리. 깬 뒤에만 쓴다 */
    | 'stageExit'
  /** `npc`면 그가 사는 마을의 곁종이다 */
  poi: PoiId
  /** `npc`에만 있다 */
  npc?: NpcId
  radius: number
}

export interface HandPackMember {
  enemy: EnemyId
  medium: Medium
  /** 무리의 가운데에서 동쪽과 남쪽으로(m) */
  dx: number
  dz: number
  elite?: EliteId
  /** 졸개다(`MINOR`) */
  minor?: true
  /** 뒤에 섞은 새 적이다(`mixins.ts`). 처음 손으로 놓은 배치와 견줄 때 뺀다 */
  mixed?: true
  /** 깨어날 때의 생명. 빼면 가득이다 */
  healthRatio?: number
  /** 깨어날 때 보는 쪽. 빼면 플레이어 쪽이다 */
  facing?: number
}

export interface HandPackDef {
  /** 배치에서 하나뿐이다 */
  id: PackId
  at: Vec2
  /** POI의 무리면 그 POI. 템플릿의 자리(`spawns`)를 이것이 대신한다 */
  poi?: PoiId
  /** 배치에 더한 차례. 빼면 0이다. 뒤에 더한 무리가 앞의 순번과 저장 번호를 밀지 않는다 */
  batch?: number
  members: readonly HandPackMember[]
}

export interface RegionDef {
  id: RegionId
  area: { polygon: readonly Vec2[] } | { circle: Vec2; radius: number }
  /** 고정 레벨. 없으면 01의 14.3절 공식을 따른다 */
  level?: LevelRange
  /** 매질의 비중. 0이면 그 지역에 없다 */
  mediums: Readonly<Record<Medium, number>>
  /** 생성기에 넘기는 지형 함수의 이름 */
  terrain: string
  /** 흩뿌리는 소품 */
  scatter: readonly ScatterDef[]
  /** 무리 사이의 간격(m) */
  packs: { onRoadGap: Range; offRoadGap: Range }
  packTable: readonly PackRow[]
  /** 길 위의 무리에 하나씩 붙는 정예 */
  roadElites: readonly EliteDef[]
  /** 둘레가 막힌 지역이면 다른 지역으로 이어지는 곳의 수 */
  exits?: number
}

export type Range = readonly [min: number, max: number]
export type LevelRange = Range
export interface EliteDef {
  enemy: EnemyId
  mod: EliteId
}

export interface RoadDef {
  kind: 'runner' | 'innerRing' | 'outerRing' | 'sidePath'
  width: number
  points: readonly Vec2[]
  /** 끝점과 첫 점을 잇는다 */
  closed?: true
}

export type PoiKind =
  | 'sideBell'
  | 'camp'
  | 'anvilAltar'
  | 'quenchVat'
  | 'moldPit'
  | 'inscription'
  | 'foremanYard'
  | 'greatBell'

export interface PoiDef {
  id: PoiId
  kind: PoiKind
  region: RegionId
  /** 안뜰이면 null */
  district: DistrictId | null
  at: Vec2
  facing: number
  /** `templates`의 키 */
  template: string
  /** 주 진행이면 true, 선택이면 false */
  main: boolean
  behind?: BankId
  /** 담금통의 매질 */
  medium?: Medium
  gives?: SkillId
  elite?: EliteDef
  boss?: BossId
  wave?: string
}

/** 템플릿의 좌표는 POI의 중심이 (0, 0)이고 `facing`이 +x인 지역 좌표다 */
export interface TemplateDef {
  /** 바닥을 고르고 소품을 비우는 반경(m) */
  radius: number
  /** 서서 쓰는 자리. 중심이 먼동종처럼 막혀 있으면 적는다. 빼면 중심이다 */
  stand?: Vec2
  structures: readonly Structure[]
  /** 무리의 자리. `elite`면 POI의 정예가 함께 선다. POI의 `elite`와 짝이 맞아야 한다 */
  spawns: readonly { x: number; z: number; size: PackSize; elite?: true }[]
}

export interface GateDef {
  id: string
  kind: 'coldGate' | 'wedgeGate' | 'yardGate'
  at: Vec2
  /** 문이 보는 방향. 문짝은 여기에 수직으로 놓인다 */
  facing: number
  width: number
  opens: GateRule
  /** 도편수 터의 문이면 그 터. 꺾은 도편수의 터는 다시 닫히지 않는다 */
  yard?: PoiId
}
export type GateRule =
  | { need: 'heatable' }
  | { need: 'sootStage'; at: 0 }
  | { need: 'noWedgeInHand' }
  /** 이 스테이지를 깼다 */
  | { need: 'cleared' }

export interface BankDef {
  id: BankId
  polygon: readonly Vec2[]
  /** 그을음 단이 이 값 이하면 걷힌다 */
  clearsAt: 0 | 1 | 2
}

/** 다각형의 변에서 안쪽으로 `width`까지를 막는다. 1 m 격자에서 새지 않으려면 1.5보다 넓어야 한다 */
export interface BarrierDef {
  polygon: readonly Vec2[]
  width: number
  gaps: readonly { at: Vec2; width: number }[]
}

export interface DistrictDef {
  id: DistrictId
  bell: PoiId
  chunks: readonly number[]
}

/** 청크와 무관하게 구역이 없는 원. 무리의 간격과 구성도 지역과 따로다 */
export interface CourtyardDef {
  center: Vec2
  radius: number
  level: LevelRange
  packGap: Range
  packTable: readonly PackRow[]
}

export interface HeatableDef {
  kind: 'wedge' | 'bellowsAnvil' | 'bellPlate' | 'ringerBell'
  at: Vec2
}

/** 청크마다 `perChunk`번 놓아 본다. 자리가 없으면 그만큼 적게 놓인다 */
export interface ScatterDef {
  kind: StructureKind
  width: number
  height: number
  depth: number
  perChunk: number
  /** 소품의 가장자리 사이에 비우는 거리(m) */
  gap: number
  /** 걷는 땅이 아니라 거기서 이 거리(m) 안의 막힌 땅에 놓는다. 둔덕에 늘어선 나무다 */
  onEdge?: number
  /** 이웃 지역으로 넘어간 자리에는 놓지 않는다. 먼저 만든 지역의 배치가 바뀌지 않는다 */
  homeOnly?: boolean
  /** POI의 구조물에서도 이만큼 비운다(m). 빼면 POI의 반경만 비운다 */
  clearOf?: number
}

export type PackId = `pack.${string}`
export type PackSize = 'small' | 'medium' | 'large'
export interface PackDef {
  id: PackId
  size: PackSize
  members: readonly { enemy: EnemyId; min: number; max: number }[]
}

export interface PackRow {
  pack: PackId
  weight: number
  /** 시작 지점에서 걸어 이 POI보다 먼 자리에만 나온다 */
  from?: PoiId
  /** 박은 쐐기가 모자라면 `pack.mixed`로 깨어난다 */
  minWedges?: number
}
