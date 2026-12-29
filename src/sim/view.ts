// render·ui·audio가 읽는 뷰의 타입(06의 16.1절). 이 파일에는 타입만 둔다.
// *Data는 sim과 시나리오가 채우는 쓰기 가능한 모양이다. 읽는 쪽은 *View와 PlayerMotion만 가져올 수 있다.
import type { DelveMap } from '../data/world/delvePieces.ts'
import type { StreetMap } from '../data/world/streetTypes.ts'
import type {
  DelveEnd,
  DelveGateId,
  DelvePick,
  FieldEventGrade,
  FieldEventId,
} from '../shared/delve.ts'
import type { EchoData } from '../shared/echo.ts'
import type { EndlessData, EndlessOfferData, GoalsData } from '../shared/goals.ts'
import type { GrowthData } from '../shared/growth.ts'
import type {
  BankId,
  BossId,
  DistrictId,
  EliteId,
  EnemyId,
  FieldKind,
  ForemanId,
  HeadId,
  HeatBand,
  Medium,
  NpcId,
  PoiId,
  RattleId,
  SkillId,
  SlotId,
  TemperKind,
  Tier,
} from '../shared/ids.ts'
import type { JobFieldData, JobId } from '../shared/jobs.ts'
import type { BountyId, QuestView } from '../shared/quests.ts'
import type { OrbData, SpreeView } from '../shared/spree.ts'
import type { StageData } from '../shared/stages.ts'
import type { TradeView } from '../shared/trade.ts'
import type { DeepReadonly, EndingStep, EntityRef, Item, Shape, Vec2 } from '../shared/types.ts'
import type { GearStats } from './growth/gear.ts'

/** 풀의 칸. `alive`가 false인 칸은 비어 있으므로 건너뛴다 */
export interface PooledData {
  alive: boolean
  gen: number
}

/** `p`가 붙은 것은 직전 틱의 값이다. 보간은 06의 16.2절 */
export interface TransformData {
  x: number
  y: number
  z: number
  /** 라디안. +x(동)가 0이고 +z(남) 쪽으로 커진다 */
  facing: number
  px: number
  py: number
  pz: number
  pfacing: number
}

export interface MotionData<Motion extends string = string> {
  motion: Motion
  /** 이 동작을 시작한 뒤 흐른 틱. 끝이 정해진 동작은 첫 틱이 1이고 마지막 틱이 `motionTicks`다 */
  motionTick: number
  /** 동작의 총 틱. `idle`과 `run`처럼 끝이 정해지지 않은 동작은 0이다 */
  motionTicks: number
  /** 히트스톱으로 이 틱에 멈춰 있었다 */
  frozen: boolean
}

export type PlayerMotion =
  | 'idle'
  | 'run'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'charge'
  | 'heavy'
  | 'roll'
  | 'quench'
  | 'skill'
  | 'flask'
  | 'stagger'
  | 'dead'

export interface BoilData {
  state: 'none' | 'running' | 'held' | 'quenching'
  /** 창의 남은 비율 0~1 */
  left01: number
}

/** 걸려 있는 뜨임 하나 */
export interface TemperData {
  kind: TemperKind
  stage: 1 | 2 | 3
  /** 남은 비율 0~1 */
  left01: number
}

/** 스킬 한 칸. 비어 있으면 `id`가 null이다 */
export interface SkillSlotData {
  id: SkillId | null
  cooldownLeft: number
  cooldownTicks: number
}

export interface PlayerData extends PooledData, TransformData, MotionData<PlayerMotion> {
  id: 'player'
  health: number
  healthMax: number
  /** 0.1 단위 정수 0~1,000 */
  heat: number
  band: HeatBand
  boil: BoilData
  /** 지금 F를 누르면 담글 적. `enemies`의 칸을 가리킨다 */
  quenchTarget: EntityRef | null
  /** 지금 담그면 터질 폭발의 반경(m). 담금 고리의 반경이다 */
  quenchRadius: number
  /** 종메 빛의 목표 반경(m). 둑과 장비의 효과가 이미 들어 있다 */
  lightRadius: number
  /** 쐐기를 손에 들었다. 받침에 끼운 동안은 false다 */
  wedgeInHand: boolean
  wornRattles: RattleId[]
  head: HeadId
  /** 강공격을 모은 비율 0~1. 모으는 중이 아니면 0이다. 1이면 놓아서 친다 */
  charge01: number
  /** 지금 스킬을 쓰면 달군 형이 나간다 */
  heatedReady: boolean
  skills: SkillSlotData[]
  /** 칸에서 내린 뒤에도 재사용이 남은 스킬. 다시 들면 이어진다. 내린 적이 없으면 없는 칸이다 */
  benched?: SkillSlotData[]
  /** 오래된 것부터 */
  tempers: TemperData[]
  flask: { charges: number; max: number }
  /** `next01`은 다음 한 번이 차오른 비율 0~1. 가득이면 1이다 */
  roll: { charges: number; max: number; next01: number }
  /** 구르기나 담금으로 공격을 받지 않는 중이다 */
  invulnerable: boolean
  /** 박아 둔 되울림 말뚝. 시간은 세계 틱이다. 없으면 없는 칸이다 */
  stake?: { x: number; z: number; left: number; total: number; heated: boolean }
  /** 이 틱 안에 같은 스킬을 다시 누르면 거저 잇는다(갈래 c). `turn`은 다음이 몇째인가다. 없으면 없는 칸이다 */
  again?: { skill: SkillId; left: number; total: number; turn: 2 | 3; heated: boolean }
  /** 발밑이 열기를 식힌다. 둑은 여기 적지 않는다. 처음 밟을 때 생기는 칸이다 */
  drain?: 'windZone' | 'coldBlast' | 'elite' | 'soot' | null
}

/** 전투 방의 판 */
export interface WaveData {
  /** 0부터 세는 판. 첫 판을 기다리는 동안에도 0이다 */
  number: number
  size: 'small' | 'medium' | 'large'
  phase: 'rest' | 'fight'
  /** 살아 있는 적과 이 판이 시작할 때의 적 */
  left: number
  total: number
  /** `rest`에서 이 판이 시작하기까지 남은 틱 */
  restLeft: number
}

/** 일반 적, 정예, 보스, 그을음나방 떼(떼 하나가 한 칸) */
export interface EnemyData extends PooledData, TransformData, MotionData {
  id: EnemyId | BossId
  health01: number
  medium: Medium
  elite: EliteId | null
  /** 되울림 4단계부터 정예가 하나 더 갖는 성질. `elite`와 다르고, 없으면 없는 칸이다 */
  elite2?: EliteId
  /** 의뢰의 현상범이면 그 이름. 아니면 없는 칸이다 */
  bounty?: BountyId
  plates: number
  platesMax: number
  /**
   * 보이지 않아 때릴 수 없다. 종 안에 숨은 종의 혀(2막), 아직 솟지 않은 벽손, 천장에 붙어 기다리는 그을음꾼이다. 다른 적에는 없다
   */
  hidden?: boolean
  /** 정면 방패가 남아 있다 */
  shield: boolean
  /** `1 << STATUS_IDS의 순번`을 더한 값 */
  statusMask: number
  /** 지금 열기로 담그면 처형된다 */
  executable: boolean
  /** 플레이어를 알아챘다. 작은 지도가 읽는다. 고정 장면에는 없을 수 있다 */
  aware?: boolean
  /** 쇠그물에 걸린 남은 세계 틱. 걸렸을 때만 있다 */
  bound?: number
  /** 불돋이가 달구고 있다. 몸에 붉은 금이 간다. 아니면 없는 칸이다 */
  kindled?: true
  /** 드러난 틈이 남은 세계 틱. 벽에 박힌 무쇠 수레, 모루가 박힌 모루등, 넘어진 굴림바퀴다. 크게 맞는다. 아니면 없는 칸이다 */
  open?: number
  /** 떠 있는 모루등, 뛰는 진흙뜀이, 떨어지는 그을음꾼의 높이 0~1. 땅에 있으면 없는 칸이다 */
  aloft01?: number
  /** 등지기의 등. 깨지면 'broken'이고 둘레를 비추지 않는다. 다른 적에는 없다 */
  lamp?: 'lit' | 'broken'
  /** 등불 안이라 덜 다치고 빠르다. 아니면 없는 칸이다 */
  lamplit?: true
  /** 실금 장갑의 실금이 남은 세계 틱. 치명타를 맞으면 터진다. 갔을 때만 있다 */
  thinCrack?: number
}

/** 적이 땅에 남긴 것. 쥐의 불씨, 깨진 등의 불, 그을음, 기름거머리의 기름 */
export interface FoeFieldData extends PooledData {
  kind: 'ratEmber' | 'lampFire' | 'soot' | 'oilSlick'
  x: number
  z: number
  radius: number
  /** 세계 틱 */
  left: number
  total: number
}

/** 그을음나방 한 마리 */
export interface MothData extends PooledData, TransformData {
  id: 'enemy.sootMoths'
}

/** 진행 중인 예고. `ground`인 것만 그린다 */
export interface HazardData extends PooledData {
  /** 공격 ID. 되울림은 'elite.echoing' */
  attack: string
  /** null은 터 전체 */
  shape: Shape | null
  x: number
  z: number
  facing: number
  ground: boolean
  /** 세계 틱. 채움은 `elapsed / total`이다 */
  elapsed: number
  total: number
  /** 고리 모양이면 비어 있는 안쪽의 반경(m). `shape`는 바깥의 원이다. 아니면 없는 칸이다 */
  inner?: number
}

export interface FieldData extends PooledData {
  kind: FieldKind
  /** 그리는 칸이 모자랄 때 내 장판부터 뺀다(05의 10.4절) */
  owner: 'player' | 'enemy'
  x: number
  z: number
  facing: number
  shape: Shape
  left01: number
  /** 불이 붙기까지 남은 세계 틱. 붙는 중인 기름 자리에만 있다. 테두리를 먼저 띄운다 */
  litLeft?: number
}

export interface ProjectileData extends PooledData, TransformData {
  /** 쏜 공격의 ID */
  id: string
  radius: number
  /** 이름쇠가 갈라낸 작은 것(갈라지는 숯주머니의 덩이, 되튀는 날집의 날) */
  split?: true
}

/**
 * 갈래 c가 땅이나 몸에 남긴 것. 불담, 불비, 온 불 벼림, 쇠그물의 c는 `jobFields`에 `branch: 'c'`로 온다.
 * 스킬마다의 뜻은 data/branches.ts와 combat/branches.ts에 있다
 */
export interface BranchFieldData extends PooledData {
  skill: SkillId
  heated: boolean
  x: number
  z: number
  /** 나아가는 쪽. 도는 것은 첫째 것의 각이다 */
  facing: number
  radius: number
  /** 세계 틱 */
  left: number
  total: number
  /** 도는 것의 수, 모은 수, 남은 수 */
  count: number
  /** 다음에 닿을 자리나 줄의 다른 끝 */
  to?: Vec2
}

export interface DropData extends PooledData, TransformData {
  id: 'drop'
  tier: Tier
  /** 가방이 가득 차 줍지 못한다 */
  full: boolean
  /** 놓인 장비. 고정 장면에는 없을 수 있다 */
  item?: DeepReadonly<Item>
  /** 지금 낀 것보다 낫다(▲). 없으면 아니다 */
  better?: true
  /** 걸러 보기에 걸렸다. 이름표와 기둥을 그리지 않는다. 나은 것은 걸리지 않는다 */
  hidden?: true
}

export interface WorldData {
  /** 그을음 단 */
  sootStage: 0 | 1 | 2 | 3
  /** 열린(걷힌) 둑은 true */
  banks: Record<BankId, boolean>
  /** 곁종을 울린 틱. 울리지 않았으면 null, 불러온 회차에서 이미 울려 있었으면 아주 작은 음수 */
  districts: Record<DistrictId, number | null>
  /** 문의 id마다 열렸는가 */
  gates: Record<string, boolean>
  /** 바람 구간의 다각형 */
  windZones: Vec2[][]
  /** 상태가 바뀌는 시설. 회차가 있는 월드에만 있다 */
  facilities?: FacilitiesData
}

export interface FacilitiesData {
  /** 달구는 문마다 번진 열. 0 식음, 1 흑열, 2 적열, 3 황열 */
  gateHeat: Record<string, 0 | 1 | 2 | 3>
  chestsOpen: Record<PoiId, boolean>
  /** 시렁에 걸려 있는 방울의 수 */
  rattlesLeft: Record<PoiId, 0 | 1 | 2 | 3>
  vatsEmpty: Record<PoiId, boolean>
  /** 배치에 있는 쐐기의 자리. 하나뿐이면 이 스테이지의 출구다 */
  wedges: ('socket' | 'cold' | 'warm' | 'hot' | 'bright' | 'driven')[]
  /** 큰풀무의 모루 셋에 번진 열. 배치의 순서이고 뜻은 `gateHeat`와 같다. 큰풀무가 터에 없으면 모두 0이다 */
  anvils?: (0 | 1 | 2 | 3)[]
  /** 종판마다의 열기 0~1. 배치의 순서다. 1이면 백열로 굳어 식지 않는다. 종의 혀 2막이 아니면 모두 0이다 */
  bellPlates?: number[]
}

/** 지금 F를 누르면 쓸 것 */
export interface UseData {
  kind:
    | ('bell' | 'bellService' | 'vat' | 'chest' | 'altar' | 'rack' | 'wedge' | 'plate' | 'npc')
    /** 굴의 입구, 굴 안의 상자와 나가는 자리. `poi`는 입구에 가까운 곁종이다 */
    | ('delve' | 'delveChest' | 'delveExit')
    /** 대주조당 바깥의 가라앉은 거리로 드는 입구와, 거리 안의 나가는 계단 */
    | ('street' | 'streetExit')
    /** 다음 스테이지로 나가는 자리. 깬 뒤에만 있다 */
    | 'stageExit'
    /** 물목 마을의 의뢰판. 곁종을 하나라도 울린 뒤에만 있다 */
    | 'board'
  poi: PoiId
  /** `npc`에만 있다 */
  npc?: NpcId
  /** 잠긴 까닭. foe는 감지한 적이 가깝고, calm은 치거나 맞은 지 얼마 되지 않았다. 쓸 수 있으면 null이다 */
  locked: 'foe' | 'calm' | null
}

/** 진행 중인 제단의 파도 */
export interface AltarData {
  poi: PoiId
  /** 0부터 세는 파도와 파도의 수 */
  stage: number
  stages: number
  phase: 'rest' | 'fight'
  left: number
  total: number
  /** `rest`에서 다음 파도까지의 틱 */
  restLeft: number
}

/** 회차의 진행과 성장. 묶음(`equipped`, `bag`, `stats`, `skills`, `rattles`)은 바뀔 때 새 객체가 된다 */
export interface RunData {
  runSeed: number
  playTicks: number
  /** 안전 상태. 이때만 상호작용한다 */
  safe: boolean
  /** 감지한 적이 가깝다. 이때는 장비를 바꾸지 못한다 */
  threatened: boolean
  /** 스킬 배치를 바꾸지 못하는 까닭. 도편수와 싸우는 동안에는 거리와 상관없다 */
  skillLock: 'boss' | 'foe' | null
  /** 직업. 고정 장면에는 없을 수 있다. 없으면 `DEFAULT_JOB`이다 */
  job?: JobId
  level: number
  /** 지금 레벨에서 모은 경험치와, 다음 레벨까지의 비율 0~1 */
  xp: number
  xp01: number
  scrap: number
  equipped: Record<SlotId, Item>
  bag: (Item | null)[]
  stats: GearStats
  /** 가진 것. 든 스킬은 `player.skills`, 단 방울은 `rings`다 */
  skills: SkillId[]
  rattles: RattleId[]
  rings: (RattleId | null)[]
  /** 회차가 있으면 있다. 고정 장면에는 없을 수 있다 */
  stage?: StageData
  /** 울린 곁종. 다른 스테이지의 것도 있다 */
  bells: PoiId[]
  /** 되살아날 곁종. 없으면 시작 지점이다 */
  lastTouched: PoiId | null
  found: PoiId[]
  done: PoiId[]
  chests: PoiId[]
  coldGateOpen: boolean
  /** 첫 시렁에서 골랐는가 */
  rackTaken: boolean
  /** 앞에 선 시렁의 선택지. 시렁 앞이 아니면 첫 시렁의 것이다. 고를 때가 아니면 빈다 */
  rackOffer: RattleId[]
  /** 쐐기문에 박은 쐐기 */
  wedgesDriven: 0 | 1 | 2 | 3
  /** 박지 않은 쐐기. 손에 들었는가, 받침에 끼웠는가 */
  wedge: 'none' | 'held' | 'seated'
  /** 박지 않은 쐐기의 주인. 들지 않았으면 null이다. 고정 장면에는 없을 수 있다 */
  wedgeFrom?: ForemanId | null
  /** 담글 적이 사거리에 있으면 null이다 */
  use: UseData | null
  altar: AltarData | null
  kills: number
  /** 이번 회차에 쓰러진 횟수 */
  falls: number
  /** 주웠거나 상자와 도편수에게 받은 장비의 수 */
  itemsTaken: number
  /** 넓힌 성장. 회차가 있으면 있다. 고정 장면에는 없을 수 있다 */
  growth?: GrowthData
  /** 몰아치기. 회차가 있으면 있다. 고정 장면에는 없을 수 있다 */
  spree?: SpreeView
  /** 마을 상점. 상점 셋 가운데 하나의 곁에 있을 때만 있고, 아니면 null이다. 고정 장면에는 없을 수 있다 */
  trade?: TradeView | null
  /** 되울림. 엔딩을 보기 전에는 null이다. 고정 장면에는 없을 수 있다 */
  echo?: EchoData | null
  /** 굴의 입구 곁에 있을 때만 있다. 고르는 화면이 읽는다 */
  delveOffer?: DelveOfferData | null
  /** 굴 안에 있을 때만 있다. 그동안 땅은 `map`의 것이고 바닥의 높이는 0이다 */
  delve?: DelveData | null
  /** 가라앉은 거리의 입구와 지금까지의 기록. 회차가 있으면 있다. 고정 장면에는 없을 수 있다 */
  streetLog?: StreetLogData
  /** 거리 안에 있을 때만 있다. 그동안 땅은 `map`의 것이고 바닥의 높이는 0이다 */
  street?: StreetData | null
  /** 의뢰판과 마을 사람의 부탁. 첫 곁종을 울리기 전에는 null이다. 고정 장면에는 없을 수 있다 */
  quests?: QuestView | null
  /** 지금 벌어진 들판의 사건 */
  fieldEvent?: FieldEventData | null
  /** 공적, 칭호, 벼림빛, 기록판. 회차가 있으면 있다. 고정 장면에는 없을 수 있다 */
  goals?: GoalsData
}

/** 입구가 내놓는 것 */
export interface DelveOfferData {
  gate: DelveGateId
  /** 셋. 들어가기 전에는 바뀌지 않는다 */
  picks: DelvePick[]
  /** 고를 수 있는 가장 깊은 단계. 0이면 이야기라 고를 것이 없다. 되울림이면 1부터 이것까지다 */
  most: number
  /** 깊이마다의 일반 적 레벨. `levels[0]`은 이야기의 것이고 되울림이면 `levels[depth]`다 */
  levels: number[]
  /** 들어가지 못하는 까닭. `shut`은 아직 숯막 숲에 들 수 없는 것이다 */
  lock: 'shut' | 'boss' | 'foe' | null
  /** 지금까지 들어가고 깬 횟수 */
  entered: number
  won: number
  /** 바닥 없는 거푸집. 엔딩을 보기 전에는 null이다 */
  endless?: EndlessOfferData | null
}

export interface DelveData {
  gate: DelveGateId
  /** 0은 이야기 */
  depth: number
  level: number
  pick: DelvePick
  end: DelveEnd
  map: DelveMap
  /** 플레이어가 마지막으로 들어선 방의 번호. 첫 방에 들기 전에도 0이다 */
  room: number
  /** `map.rooms`와 같은 차례. shut 문이 닫힘, open 들어갈 수 있음, fight 싸우는 중, done 치움 */
  rooms: ('shut' | 'open' | 'fight' | 'done')[]
  /** 싸우는 방에 남은 적(아직 나오지 않은 물결까지)과 처음의 수 */
  left: number
  total: number
  /** 문의 id마다 열렸는가. 끝 방의 문은 싸움이 열리면 뒤에서 닫힌다 */
  doors: Record<string, boolean>
  /** 들어선 뒤의 틱과 제한 시간. 깨면 멈춘다 */
  ticks: number
  parTicks: number
  kills: number
  won: boolean
  /** 깬 뒤에만 선다. 하나나 둘이다 */
  chests: { x: number; z: number; open: boolean; extra: boolean }[]
  /** 나가는 자리. 첫 방의 어귀에는 늘 있고, 깨면 끝 방에도 선다 */
  exits: Vec2[]
  /** 바닥 없는 거푸집이면 있다. 그때 `pick`은 이 층의 조건이고(덤은 없다) `parTicks`는 0이다 */
  endless?: EndlessData
}

export interface StreetLogData {
  /** 입구가 열렸다. 도편수 둘을 꺾었거나 되울림이다 */
  open: boolean
  /** 골짜기에서 입구에 서는 자리 */
  gate: Vec2
  entered: number
  /** 안의 곁종을 울렸다. 그 뒤로 `travel`이 `poi.streetBell`을 받는다 */
  rung: boolean
  read: boolean
  /** 연 상자의 수와 꺾은 정예의 수. 되울림을 새로 시작하면 0으로 돌아간다 */
  chests: number
  elites: number
}

export interface StreetData {
  map: StreetMap
  /** 안의 곁종을 울렸다 */
  bell: boolean
  /** `map.chests`의 차례로 열렸는가 */
  chests: boolean[]
  read: boolean
  /** 꺾은 정예의 수와 모든 정예의 수 */
  elites: number
  elitesTotal: number
  /** 옛 종지기. shut은 아직 없음, wait은 마당에 서 있음, fight는 싸우는 중, down은 꺾음 */
  ringer: 'shut' | 'wait' | 'fight' | 'down'
}

export interface FieldEventData {
  id: FieldEventId
  /** run은 벌어지는 중, done은 끝나고 치우기 전이다 */
  stage: 'run' | 'done'
  x: number
  z: number
  /** 수레가 놓인 방향. 나머지는 0이다 */
  facing: number
  /** 남은 틱과 제한 시간 */
  left: number
  total: number
  /** 이 사건에서 쓰러뜨린 수 */
  kills: number
  /** 쏟아지는 떼의 등급마다 드는 처치 수. 다른 사건은 빈다 */
  marks: number[]
  grade: FieldEventGrade
  /** 수레의 버팀과 물결. 다른 사건은 1, 0, 0이다 */
  health01: number
  wave: number
  waves: number
  /** 도둑. `enemies`의 칸이다 */
  thief: EntityRef | null
}

export interface BossData {
  id: BossId
  /** 0부터 세는 막 */
  phase: number
  health01: number
  level: number
  /** 남은 외피판. 도편수는 담금의 단계만큼 깨지고 0이면 그로기다 */
  plates: number
  platesMax: number
  /** 재바람의 차오름 0~1. 들이쉬지 않으면 0이다. 몸이 주저앉아 있어도 찬다 */
  wind01: number
  /** 그로기의 남은 비율 0~1 */
  groggy01: number
  /** 다시 덮인 판의 마지막 한 장이 깨지지 않는 동안의 남은 비율 0~1. 그런 규칙이 없는 도편수는 0 */
  guard01: number
  /** 종의 혀 2막의 종 열기 0~1. 다른 보스는 0 */
  bellHeat01: number
  /** 큰풀무에만 있다 */
  bellows?: BellowsData
  /** 옛 종지기에만 있다 */
  ringer?: RingerData
  /** 종의 혀에만 있다. 2막이면 `phase`가 1이고 생명 막대 자리에 `bellHeat01`을 보인다 */
  tongue?: TongueData
}

/** 옛 종지기의 박자와 마당의 종 */
export interface RingerData {
  /** 이번 박자의 박 수와 이미 울린 박. 울리지 않는 동안에는 둘 다 0이다 */
  beats: number
  beat: number
  /** 다음 박까지의 비율 0~1. 1이면 울린다 */
  beat01: number
  /** 배치의 순서다 */
  bells: RingerBellData[]
}
export interface RingerBellData {
  x: number
  z: number
  /** 다시 울 수 있기까지 찬 비율 0~1. 1이면 지금 울 수 있다 */
  ready01: number
  /** 되돌아가는 소리가 나아간 비율 0~1. 소리가 가고 있지 않으면 0이다 */
  wave01: number
  /** 2막이라 바닥에 떨어졌다 */
  fallen: boolean
}

/** 종의 혀의 흔들림. 추의 자리는 `enemies`의 칸이다 */
export interface TongueData {
  /** still은 아가리나 끝에 멈춤, windup은 진자의 예고, sweep은 쓰는 중, withdraw는 1막 뒤 종으로 물러남이다 */
  stage: 'still' | 'windup' | 'sweep' | 'withdraw'
  /** 이 단계에서 흐른 비율 0~1 */
  stage01: number
  /** 추가 매달린 종의 아가리 */
  hang: Vec2
  /** 지금 띠의 방향. 아가리에서 바깥으로 */
  facing: number
  /** 아가리에서 나간 거리(m) */
  out: number
  /** 2막이라 때릴 수 없다. 추가 아가리에 멈춰 있으면 종 안에 숨은 것이다 */
  hidden: boolean
  /** 식히러 온 산 적의 수와, 다음 파도까지 남은 세계 틱. 1막에는 0이다 */
  coolers: number
  waveLeft: number
}

/** 엔딩(01의 15.2절). 있으면 적과 규칙의 시계가 멈춰 있다 */
export interface EndingData {
  step: EndingStep
  /** 이 단계에서 흐른 비율 0~1. 입력을 기다리거나 끝났으면 0이다 */
  step01: number
  /** 울린 곁종 0~28. 결과 등급이다 */
  bells: number
  /** 이번을 넣은 최고 등급. 저장에는 app이 `withEnding`으로 적는다 */
  best: number
  /** 먼동종의 자리 */
  bell: Vec2
}

/** 큰풀무의 바람과 멎음 */
export interface BellowsData {
  /** `lead`는 첫 바람이나 그로기 뒤의 바람을 기다리는 동안이다 */
  stage: 'lead' | 'blow' | 'still'
  /** 이 구간에서 흐른 비율 0~1 */
  stage01: number
  /** 찬바람이 나오는 자리와 방향. 부는 동안의 부채꼴(28 m, 60°)과 모루의 바람 그늘(길이 4 m, 폭 2.4 m)이 이 방향을 따른다 */
  nozzle: { x: number; z: number; facing: number }
  /** 주름이 펴져 몸통을 가렸다. 바람이 부는 동안이고, 때려도 막히고 담글 수 없다 */
  covered: boolean
}

export interface TimeData {
  tick: number
  /** 마지막 세계 틱 뒤에 지난 틱. 보통 0, 슬로모 중에는 0·1·2 */
  worldTickAge: number
  /** 세계 틱의 간격. 보통 1, 슬로모 중에는 3 */
  worldTickSpan: number
}

/** 뷰의 모양. 시나리오가 고정 뷰를 만들 때만 이 쓰기 가능한 타입을 쓴다 */
export interface SimViewData {
  time: TimeData
  player: PlayerData
  enemies: EnemyData[]
  moths: MothData[]
  hazards: HazardData[]
  fields: FieldData[]
  projectiles: ProjectileData[]
  /** 땅이나 몸에 남아 도는 고유 스킬. 고정 장면에는 없을 수 있다 */
  jobFields?: JobFieldData[]
  /** 갈래 c가 남긴 것. 처음 쓸 때 생긴다 */
  branchFields?: BranchFieldData[]
  /** 적이 땅에 남긴 불씨와 불과 그을음. 고정 장면에는 없을 수 있다 */
  foeFields?: FoeFieldData[]
  drops: DropData[]
  /** 생명 방울. 플레이어처럼 매 틱 움직인다. 고정 장면에는 없을 수 있다 */
  orbs?: OrbData[]
  world: WorldData
  /** 보스전이 아니면 null */
  boss: BossData | null
  /** 전투 방이 아니면 null */
  wave: WaveData | null
  /** 회차가 없는 전투 방과 고정 장면은 null이거나 없다 */
  run?: RunData | null
  /** 종이 백열에 닿기 전에는 null이다. 고정 장면에는 없을 수 있다 */
  ending?: EndingData | null
}

/** 읽는 쪽이 받는 뷰. 매 프레임 새로 만들지 않고 sim의 상태를 그대로 비춘다 */
export type SimView = DeepReadonly<SimViewData>
export type TimeView = DeepReadonly<TimeData>
export type TransformView = DeepReadonly<TransformData>
export type MotionView = DeepReadonly<MotionData>
export type PlayerView = DeepReadonly<PlayerData>
export type EnemyView = DeepReadonly<EnemyData>
export type HazardView = DeepReadonly<HazardData>
export type FieldView = DeepReadonly<FieldData>
export type MothView = DeepReadonly<MothData>
export type ProjectileView = DeepReadonly<ProjectileData>
export type JobFieldView = DeepReadonly<JobFieldData>
export type BranchFieldView = DeepReadonly<BranchFieldData>
export type DropView = DeepReadonly<DropData>
export type BossView = DeepReadonly<BossData>
export type TongueView = DeepReadonly<TongueData>
export type RingerView = DeepReadonly<RingerData>
export type FoeFieldView = DeepReadonly<FoeFieldData>
export type EndingView = DeepReadonly<EndingData>
export type DelveOfferView = DeepReadonly<DelveOfferData>
export type DelveView = DeepReadonly<DelveData>
export type StreetView = DeepReadonly<StreetData>
export type StreetLogView = DeepReadonly<StreetLogData>
export type FieldEventView = DeepReadonly<FieldEventData>
export type WorldView = DeepReadonly<WorldData>
export type RunView = DeepReadonly<RunData>
export type UseView = DeepReadonly<UseData>
export type AltarView = DeepReadonly<AltarData>
export type FacilitiesView = DeepReadonly<FacilitiesData>
export type WaveView = DeepReadonly<WaveData>
export type SkillSlotView = DeepReadonly<SkillSlotData>
export type TemperView = DeepReadonly<TemperData>
