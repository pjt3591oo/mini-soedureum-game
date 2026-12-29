import type { DelveCommand, DelveEventBody, DelveGateId, FieldEventId } from './delve.ts'
import type { EchoCommand, EchoEventBody } from './echo.ts'
import type { GoalsCommand, GoalsEventBody } from './goals.ts'
import type { GrowthCommand, GrowthEventBody, GrowthReject, SkillSlotIndex } from './growth.ts'
import type { GearAffixId, GearSlotId, GearTier, SetId, UniqueId } from './growthIds.ts'
import type {
  AttackId,
  BossId,
  DistrictId,
  EliteId,
  EnemyId,
  FieldKind,
  ForemanId,
  HazardId,
  HeadId,
  HeatBand,
  Medium,
  NpcId,
  PoiId,
  RattleId,
  SkillId,
  TemperKind,
  Tier,
} from './ids.ts'
import type { QuestCommand, QuestEventBody } from './quests.ts'
import type { SpreeEventBody } from './spree.ts'
import type { StageCommand, StageEventBody } from './stages.ts'
import type { StreetCommand, StreetEventBody } from './street.ts'
import type { TradeCommand, TradeEventBody } from './trade.ts'

export interface Vec2 {
  x: number
  z: number
}

/** 풀의 개체를 가리킨다. `gen`이 다르면 이미 사라진 개체다(06의 6.3절) */
export interface EntityRef {
  index: number
  gen: number
}

/** 예고와 판정의 도형. 원과 부채꼴의 중심, 띠의 시작점은 도형을 가진 쪽의 x, z다 */
export type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'sector'; radius: number; degrees: number }
  | { kind: 'lane'; length: number; width: number }

export interface Affix {
  id: GearAffixId
  value: number
}
/** 장비 하나. 저장, 가방, 바닥에서 같은 모양이다 */
export interface Item {
  slot: GearSlotId
  /** 메머리에만 있다 */
  head?: HeadId
  tier: GearTier
  itemLevel: number
  /** 흑철 0, 적동 1, 황동 2, 담금강과 이름쇠 3 */
  affixes: Affix[]
  /** 이름쇠에만 있다 */
  unique?: UniqueId
  /** 벌의 부위다. 담금강에만 있고 이름쇠와 함께 있지 않다 */
  set?: SetId
  /** 잠갔다. 분해하지 않는다. 풀면 칸도 없다 */
  locked?: true
}

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T

/** 0은 멈춤, 1~8은 화면 위(W)에서 시계 방향으로 도는 8방향(01의 4.2절 표의 순서) */
export type MoveDir = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

/** 디버그 API가 만드는 명령. 화면에서는 부르지 않는다 */
export type DebugCommand =
  | { type: 'debug'; op: 'teleport'; x: number; z: number }
  /** 종의 혀 2막에서 모든 종판을 이 열기(0~1,000)로 맞춘다. 1,000이면 그 틱에 엔딩이 열린다 */
  | { type: 'debug'; op: 'bell'; heat: number }
  /** `passive`면 움직이지도 공격하지도 않는다. 매질과 레벨을 빼면 물과 1이다. 나방 떼에는 정예가 없다 */
  | {
      type: 'debug'
      op: 'spawn'
      enemy: EnemyId
      x: number
      z: number
      medium?: Medium
      level?: number
      passive?: boolean
      elite?: EliteId
    }
  /** 0.1 단위 정수 0~1,000. 1,000이면 끓음이 열린다 */
  | { type: 'debug'; op: 'heat'; value: number }
  /** 최대 생명에 대한 비율 0~1. 0이면 죽는다 */
  | { type: 'debug'; op: 'health'; value: number }
  /** 살아 있는 적을 모두 죽인다 */
  | { type: 'debug'; op: 'kill' }
  /** 파도를 멈추거나 다시 잇는다. 적을 직접 세워 볼 때 쓴다 */
  | { type: 'debug'; op: 'waves'; on: boolean }
  /** 생성한 월드의 문을 여닫는다 */
  | { type: 'debug'; op: 'gate'; id: string; open: boolean }
  /** 그을음 단. 둑이 그에 맞춰 걷힌다 */
  | { type: 'debug'; op: 'soot'; stage: 0 | 1 | 2 | 3 }
  /** 곁종을 울린 것으로, 도편수를 꺾은 것으로 적는다. 구역의 재생성과 적 레벨만 바뀐다 */
  | { type: 'debug'; op: 'ring'; bell: PoiId }
  | { type: 'debug'; op: 'slay'; foreman: ForemanId }
  /** 들판의 사건을 플레이어 둘레에 바로 낸다. 자리가 없으면 거절한다 */
  | { type: 'debug'; op: 'fieldEvent'; event: FieldEventId }
  /** 어디서나 그 입구의 굴에 들어간다 */
  | { type: 'debug'; op: 'delve'; gate: DelveGateId; pick: number; depth: number }
  /** 어디서나 바닥 없는 거푸집의 그 층에 선다. 엔딩을 보지 않았어도 듣는다 */
  | { type: 'debug'; op: 'endless'; gate: DelveGateId; floor: number }
  /** 어디서나 가라앉은 거리에 들어간다. 꺾은 도편수가 모자라도 듣는다 */
  | { type: 'debug'; op: 'street' }

/** 멈춘 동안 `applyPaused`가 받는 명령. `step`에도 넣을 수 있다 */
export type MenuCommand =
  /** 죽은 뒤에만 듣는다 */
  | { type: 'revive' }
  /** 전투 방에서만 듣는다. 본 게임의 계열은 낀 메머리가 정한다 */
  | { type: 'chooseHead'; head: HeadId }
  /** 고리 0~2에 방울을 달거나(ID) 뗀다(null). 본 게임에서는 울린 곁종 곁에서만 듣는다 */
  | { type: 'wearRattle'; ring: number; rattle: RattleId | null }
  /** 가방의 칸 번호. 감지한 적이 가까이 없을 때만 듣는다. 벗은 장비는 그 칸에 들어간다 */
  | { type: 'equip'; index: number }
  /** 가방의 장비를 쇳조각으로 바꾼다. 감지한 적이 가까이 없을 때만 듣는다 */
  | { type: 'salvage'; index: number }
  /**
   * 가진 스킬을 칸에 든다. 감지한 적이 가까이 없을 때만 듣는다. 다른 칸에 들고 있던 것이면 두 칸이 바뀌고,
   * 남은 재사용은 스킬을 따라간다. 이미 그 칸에 있으면 아무 일도 없다
   */
  | { type: 'equipSkill'; slot: SkillSlotIndex; skill: SkillId }
  /** 시렁에서 하나를 고른다. 시렁에 F를 쓸 수 있는 자리에 있을 때만 듣는다 */
  | { type: 'takeRattle'; rack: PoiId; rattle: RattleId }
  /** 보조 옵션(01의 17.5절). 설정을 바꿀 때와 시작할 때 보낸다. 기록에 남아야 해서 명령이다 */
  | { type: 'setAssist'; on: boolean }
  | GrowthCommand
  | TradeCommand
  | EchoCommand
  | DelveCommand
  | StreetCommand
  | StageCommand
  | GoalsCommand
  | QuestCommand
  | DebugCommand

/**
 * `step`이 받는 명령(06의 7.1절). `move`와 `aim`은 다음 명령이 올 때까지 이어진다.
 * 나머지는 누른 사실만 알린다. 지금 할 수 없으면 sim이 9틱 동안 기억한다(선입력).
 */
export type Command =
  | { type: 'move'; dir: MoveDir }
  /** 1/32 m 정수로 양자화한 월드 좌표 */
  | { type: 'aim'; x: number; z: number }
  /** 누르고 있으면 연타가 이어진다. 뗌도 반드시 보낸다 */
  | { type: 'light'; down: boolean }
  /** 누르면 모으고, 다 모은 뒤 떼면 친다. 일찍 떼면 취소다 */
  | { type: 'heavy'; phase: 'press' | 'release' }
  /** 창 전환과 메뉴 열기에서 app이 보낸다. 모으기, 누르고 있던 버튼, 선입력을 지운다 */
  | { type: 'heavyCancel' }
  | { type: 'roll' }
  /** F. 담금이 우선이고 아니면 상호작용이다 */
  | { type: 'use' }
  | { type: 'flask' }
  /** 엔딩의 두 입력(01의 15.2절). `view.ending.step`과 같은 것만 듣는다. 그동안 다른 명령은 모두 흘려보낸다 */
  | { type: 'endingInput'; step: 'quench' | 'strike' }
  | { type: 'skill'; slot: SkillSlotIndex }
  | MenuCommand

/** 순간 입력. 선입력 칸이 기억하는 것 */
export type PlayerIntent = 'light' | 'heavy' | 'roll' | 'use' | 'flask' | 'skill'

/** 적을 다치게 한 수단 */
export type HitSource = 'light' | 'heavy' | 'skill' | 'quench' | 'execute' | 'field' | 'burning'

/** `fizzle`은 끓는 솥귀를 달았으면 경직 대신 `fizzleBurst`가 이어진다 */
export type BoilEnd = 'quench' | 'fizzle' | 'cooled' | 'flask' | 'death' | 'ashWind'

/**
 * 엔딩의 차례(04의 15.1절). `quench`와 `strike`는 입력을 기다린다. `quenching`(180틱)은 열기를 종의 금에 꽂고,
 * `striking`(90틱)은 식은 망치로 치고, `cracking`(240틱)은 청동이 갈라진다. `done`이면 app이 도면으로 넘긴다
 */
export type EndingStep = 'quench' | 'quenching' | 'strike' | 'striking' | 'cracking' | 'done'

/** 모든 이벤트가 가진 것 */
interface At {
  tick: number
}
/** 자리가 있는 이벤트. 일어난 순간의 월드 좌표(m)다 */
interface Placed extends At {
  x: number
  z: number
}

/**
 * sim에서 일어난 일(06의 7.2절). 그림이나 소리를 지시하지 않는다.
 * 배열은 다음 프레임에 다시 쓰이므로, 받는 쪽은 필요한 값을 복사한다. `facing`은 모두 라디안이다.
 */
export type SimEvent =
  // ── 플레이어의 공격 ──
  | (Placed & {
      type: 'swingStarted'
      kind: 'light' | 'heavy'
      /** 연타 번호 0~2. 강공격은 0 */
      step: 0 | 1 | 2
      head: HeadId
      facing: number
      /** 이 휘두름의 판정까지 남은 틱 */
      hitTicks: number
      /** 풀무잡이의 불줄기가 벽에서 짧아진 길이(m). 짧아지지 않았거나 다른 도형이면 없다 */
      reach?: number
    })
  /** 맞은 적마다 하나. x, z는 맞은 자리(적의 몸에서 때린 쪽을 보는 면)다 */
  | (Placed & {
      type: 'hitLanded'
      target: EntityRef
      id: EnemyId | BossId
      source: HitSource
      /** 연타 번호 0~2. 약공격이 아니면 0 */
      step: 0 | 1 | 2
      damage: number
      critical: boolean
      /** 이 타격으로 죽는다. 같은 틱에 `enemyDied`가 뒤따른다 */
      lethal: boolean
      /** 날아온 몸에 맞았다. `source`는 'field'다 */
      byBody?: true
      /** 때린 방향 */
      facing: number
    })
  | (Placed & { type: 'hitBlocked'; target: EntityRef; facing: number })
  | (Placed & { type: 'shieldBroken'; target: EntityRef; facing: number })
  | (Placed & {
      type: 'skillUsed'
      skill: SkillId
      heated: boolean
      slot: SkillSlotIndex
      facing: number
    })
  /** 스킬이 실제로 터진 순간. 달군 울림쇠는 고리마다 하나씩 낸다 */
  | (Placed & { type: 'skillStruck'; skill: SkillId; shape: Shape; facing: number })
  /** 모루 서기로 받아쳤다. x, z는 플레이어의 자리, `facing`은 받은 쪽을 보는 방향이다. 쏜 적이 이미 죽었으면 `target`이 null이다 */
  | (Placed & { type: 'parried'; target: EntityRef | null; heated: boolean; facing: number })
  // ── 열기와 끓음 ──
  | (Placed & { type: 'heatBandChanged'; from: HeatBand; to: HeatBand })
  | (Placed & { type: 'boilOpened' })
  | (Placed & { type: 'boilHeld' })
  | (Placed & { type: 'boilResumed' })
  | (Placed & { type: 'boilEnded'; reason: BoilEnd })
  /** 끓는 솥귀를 달고 헛김을 냈다. 둘레 `radius` m가 터졌고 플레이어는 굳지 않는다. 헛김의 `boilEnded`에 이어 난다 */
  | (Placed & { type: 'fizzleBurst'; radius: number })
  // ── 담금 ──
  | (Placed & { type: 'quenchStarted'; target: EntityRef; heat: number; perfect: boolean })
  | (Placed & { type: 'quenchCancelled'; target: EntityRef })
  /** x, z는 꽂은 대상의 자리이고 폭발의 중심이다 */
  | (Placed & {
      type: 'quenched'
      target: EntityRef
      /** 담근 열기 0~1,000 */
      heat: number
      stage: 1 | 2 | 3
      perfect: boolean
      executed: boolean
      platesBroken: number
      /** 폭발 반경(m) */
      radius: number
      medium: Medium
    })
  | (At & { type: 'temperGained'; kind: TemperKind; stage: 1 | 2 | 3 })
  | (At & { type: 'temperEnded'; kind: TemperKind })
  // ── 플레이어의 몸 ──
  /** 누른 것을 할 수 없다. `blocker`는 잠금의 원인이 된 적이다 */
  | (At & {
      type: 'useDenied'
      intent: PlayerIntent
      reason: 'lowHeat' | 'locked' | 'empty' | 'cooldown'
      blocker: EntityRef | null
    })
  | (Placed & { type: 'rolled'; facing: number; chargesLeft: number })
  | (Placed & { type: 'perfectDodge' })
  /** 재바람 주머니가 예고 중인 공격을 끊었다. x, z는 그 적의 자리다. `heat`는 쓴 열기이고 한 구르기의 첫 적에만 적힌다 */
  | (Placed & { type: 'attackCut'; target: EntityRef; heat: number })
  /** `facing`은 공격이 온 방향(때린 쪽에서 플레이어로)이다 */
  | (Placed & { type: 'playerHurt'; damage: number; facing: number; staggered: boolean })
  | (Placed & { type: 'playerDied' })
  | (Placed & { type: 'revived' })
  | (At & { type: 'flaskUsed'; left: number; healed: number })
  | (At & { type: 'flaskCharged'; left: number })
  // ── 적 ──
  | (Placed & {
      type: 'telegraphStarted'
      hazard: EntityRef
      attack: HazardId
      shape: Shape
      facing: number
      ground: boolean
      ticks: number
      /** 고리 모양이면 비어 있는 안쪽의 반경(m) */
      inner?: number
    })
  | (Placed & { type: 'telegraphCancelled'; hazard: EntityRef; attack: HazardId })
  /** 예고가 다 차 판정했다. 맞지 않았어도 낸다 */
  | (Placed & {
      type: 'attackStruck'
      hazard: EntityRef
      attack: HazardId
      shape: Shape
      facing: number
      ground: boolean
      hit: boolean
      /** 고리 모양이면 비어 있는 안쪽의 반경(m) */
      inner?: number
    })
  /** 사격 준비를 시작했다. x, z는 쏘는 적의 자리이고 `ticks`세계 틱 뒤에 첫 발이 나간다. 화면 가장자리에 알린다 */
  | (Placed & { type: 'shotReady'; target: EntityRef; attack: AttackId; ticks: number })
  /** 한 발이 나갔다. 사격은 `attackStruck`을 내지 않고, 예고는 첫 발이 나가는 틱에 사라진다 */
  | (Placed & { type: 'projectileFired'; projectile: EntityRef; attack: string })
  | (Placed & { type: 'projectileEnded'; projectile: EntityRef; attack: string })
  | (Placed & { type: 'enemyWoke'; target: EntityRef; id: EnemyId; medium: Medium })
  /** 받을 때 그 칸은 이미 비었다. 그릴 것은 모두 여기에 있다 */
  | (Placed & {
      type: 'enemyDied'
      target: EntityRef
      id: EnemyId | BossId
      medium: Medium
      source: HitSource | 'debug'
      facing: number
      /** 날아간다. 같은 틱에 같은 `target`의 `bodyFlung`이 뒤따른다 */
      flung?: true
    })
  /**
   * 크게 맞아 죽은 졸개의 몸이 (x, z)에서 (toX, toZ)까지 `ticks`세계 틱에 곧고 고르게 난다. `wall`이면 벽에 부딪혀 끝난다.
   * `chain`은 플레이어가 날렸으면 1, 날아온 몸이 날렸으면 2다. 그 적의 칸은 이미 비었다
   */
  | (Placed & {
      type: 'bodyFlung'
      target: EntityRef
      id: EnemyId | BossId
      facing: number
      toX: number
      toZ: number
      ticks: number
      wall: boolean
      chain: number
    })
  /** 날던 몸이 떨어져 부서졌다. `hits`는 지나며 친 적의 수(0~3)다 */
  | (Placed & {
      type: 'bodyLanded'
      target: EntityRef
      id: EnemyId | BossId
      facing: number
      wall: boolean
      hits: number
    })
  /** 부싯돌이가 쓰러진 자리에서 터졌다. 플레이어는 다치지 않는다. `chain`은 몇 번째로 이어진 터짐인가(1부터), `hits`는 다친 적의 수다 */
  | (Placed & { type: 'sparkPopped'; radius: number; chain: number; hits: number })
  /** 재항아리가 깨져 작은 것들이 나왔다. 같은 틱에 `enemyDied`가 먼저 난다 */
  | (Placed & { type: 'urnBroken'; piece: EnemyId; pieces: EntityRef[] })
  /** 무쇠 수레가 벽에 박혔다. `ticks`세계 틱 동안 크게 맞는다 */
  /** 장작꾼의 장작이나 그물꾼의 그물이 손을 떠났다. `ticks`세계 틱 뒤에 (toX, toZ)에 떨어진다. 던진 적이 쓰러지면 `telegraphCancelled`가 온다 */
  | (Placed & {
      type: 'logThrown'
      attack: 'attack.logToss' | 'attack.netThrow'
      target: EntityRef
      hazard: EntityRef
      toX: number
      toZ: number
      ticks: number
    })
  // ── 가라앉은 거리의 적 ──
  /** 등지기의 등이 깨져 불이 쏟아졌다. x, z는 불의 가운데다. 등지기가 쓰러질 때도 깨진다 */
  | (Placed & { type: 'lampBroken'; target: EntityRef; radius: number; ticks: number })
  /** 벽손이 솟았다. `ticks`세계 틱 뒤에 싸운다. `by`가 있으면 벽손이 아니라 그것이 일어났다. `handSunk`는 도로 들었다 */
  | (Placed & {
      type: 'handRisen'
      target: EntityRef
      facing: number
      ticks: number
      by?: 'enemy.mireLurker' | 'enemy.stumpling'
    })
  | (Placed & { type: 'handSunk'; target: EntityRef; facing: number })
  /** 천장에 붙어 있던 그을음꾼이 몸을 놓았다. `ticks`세계 틱 뒤에 (x, z)에 떨어진다 */
  | (Placed & { type: 'sweepLoosed'; target: EntityRef; ticks: number })
  | (Placed & { type: 'cartCrashed'; target: EntityRef; facing: number; ticks: number })
  /** 돌진하는 무쇠 수레가 작은 적을 쳤다. x, z는 치인 적의 자리다 */
  | (Placed & { type: 'cartRammed'; target: EntityRef; facing: number })
  // ── 그을음나방. 떼의 깨어남과 끝은 알리지 않는다. `moth`는 `view.moths`의 칸이고 받을 때 이미 비었다 ──
  /** 몸에 닿아 열기를 빼앗고 흩어졌다 */
  | (Placed & { type: 'mothTouched'; moth: EntityRef })
  | (Placed & { type: 'mothKilled'; moth: EntityRef; source: HitSource; facing: number })
  // ── 도편수. x, z는 도편수의 자리다 ──
  /** 터에 들어서 싸움이 시작됐다 */
  | (Placed & { type: 'bossFightStarted'; boss: BossId; poi: PoiId; level: number })
  /** 플레이어가 터를 벗어났거나 쓰러졌다가 일어났다. 처음부터 다시 한다 */
  | (Placed & { type: 'bossReset'; boss: BossId; poi: PoiId })
  /** 막이 바뀌었다. 0부터 센다 */
  | (Placed & { type: 'bossPhase'; boss: BossId; phase: number })
  /** 외피판이 다 깨져 `ticks`세계 틱 동안 주저앉는다 */
  | (Placed & { type: 'bossGroggy'; boss: BossId; ticks: number })
  /** 그로기가 끝나 판이 다시 덮였다 */
  | (Placed & { type: 'bossPlatesRestored'; boss: BossId; plates: number })
  /** 모루가 땅에 박혔거나 바퀴가 넘어졌다. `ticks`세계 틱 동안 크게 맞는다 */
  | (Placed & { type: 'bossOpened'; boss: BossId; ticks: number })
  /** 굴림바퀴가 벽에 닿았다. `facing`은 다음에 구를 쪽, `left`는 넘어지기까지 남은 튕김이다 */
  | (Placed & { type: 'wheelBounced'; facing: number; left: number })
  /** 모루등이 부싯돌이를 털어 냈거나 굴림바퀴에서 작은 바퀴가 갈라져 나왔다 */
  | (Placed & { type: 'bossShed'; boss: BossId; piece: EnemyId; count: number })
  /**
   * 옛 종지기가 박자를 시작했다. 첫 박은 `ticks`세계 틱 뒤, 다음 박은 `gap`틱마다다. `order`는 박마다 판정하는 고리의 번호(안쪽이 0)다.
   * 박마다 `attackStruck`(attack.tollRing, `inner`)이 난다
   */
  | (Placed & { type: 'tollStarted'; order: number[]; gap: number; ticks: number })
  /**
   * 마당의 종을 때렸다. x, z는 종의 자리다. `rang`이면 적열이 넘어 제대로 울렸고, 소리가 `ticks`세계 틱 뒤에 (toX, toZ)의
   * 보스에게 닿는다. 닿으면 `bossOpened`가 난다. 아니면 둔한 소리뿐이다
   */
  | (Placed & {
      type: 'ringerBellStruck'
      index: number
      rang: boolean
      heavy: boolean
      facing: number
      toX: number
      toZ: number
      ticks: number
    })
  /** 쉬던 종이 다시 울 수 있다 */
  | (Placed & { type: 'ringerBellReady'; index: number })
  /** 2막. 매단 종이 떨어져 바닥에 섰다. 여전히 칠 수 있다 */
  | (Placed & { type: 'ringerBellFell'; index: number })
  /** 재바람을 들이쉬기 시작했다. `ticks`세계 틱 뒤에 분다 */
  | (Placed & { type: 'ashWindRising'; ticks: number })
  /** 재바람이 불었다. `deferred`면 담금이 꽂히거나 취소될 때까지 열기를 꺼뜨리지 않는다 */
  | (Placed & { type: 'ashWindBlown'; deferred: boolean })
  /** 재바람이 실제로 열기를 꺼뜨렸다. 잃은 열기(0.1 단위)다. x, z는 플레이어의 자리다 */
  | (Placed & { type: 'heatBlownOut'; heat: number })
  /** 큰풀무의 찬바람이 불기 시작했다. x, z는 주둥이이고 `ticks`세계 틱 뒤에 멎는다. 방향은 `boss.bellows`를 따라 돈다 */
  | (Placed & { type: 'coldBlastStarted'; facing: number; ticks: number })
  /** 찬바람이 멎어 몸통이 드러났다. `ticks`세계 틱 동안이다. 그로기로 끊겼으면 0이다 */
  | (Placed & { type: 'coldBlastEnded'; ticks: number })
  /** 큰풀무의 모루를 때렸다. `index`는 배치의 순서, `heat`는 번진 열(1 흑열, 2 적열, 3 황열 이상)이다. x, z는 모루의 자리다 */
  | (Placed & {
      type: 'anvilStruck'
      index: number
      heat: 1 | 2 | 3
      heavy: boolean
      facing: number
    })
  /** 바람 구간이나 찬바람에 들어섰다. x, z는 플레이어의 자리다 */
  | (Placed & { type: 'coolDrainStarted'; cause: 'windZone' | 'coldBlast' | 'elite' | 'soot' })
  // ── 종의 혀. 1막이 끝나면 `enemyDied`와 `bossSlain` 대신 `bossPhase`(phase 1)가 난다 ──
  /** 예고가 다 차 추가 쓸기 시작했다. x, z는 추가 떠난 자리, `facing`은 가는 쪽이고 `ticks`세계 틱에 끝에 닿는다. 닿으면 `attackStruck`이 난다 */
  | (Placed & { type: 'pendulumSwung'; back: boolean; facing: number; ticks: number })
  /** 종판을 때렸다. `index`는 배치의 순서, `heat`는 때린 뒤 그 종판의 열기 0~1,000이다. x, z는 종판의 자리다 */
  | (Placed & {
      type: 'bellPlateStruck'
      index: number
      heat: number
      heavy: boolean
      facing: number
    })
  /** 종판이 백열에 닿았다. 더 식지 않는다. `left`는 남은 종판이다 */
  | (Placed & { type: 'bellPlateFilled'; index: number; left: number })
  /** 식히러 온 적(`by`)이나 나방(null)이 종판에 닿았다 */
  | (Placed & { type: 'bellPlateCooled'; index: number; heat: number; by: EntityRef | null })
  /** 식히러 오는 파도가 들어왔다. `wave`는 0부터, `count`는 나방 떼를 뺀 수다. x, z는 전장의 가운데다 */
  | (Placed & { type: 'bellWaveCalled'; wave: number; count: number; moths: boolean })
  /** 엔딩의 단계가 바뀌었다. 첫 `quench`에서 시간이 멈춘다. `bells`는 울린 곁종의 수(0~28)이고 x, z는 먼동종의 자리다 */
  | (Placed & { type: 'endingStep'; step: EndingStep; bells: number })
  | (Placed & { type: 'bossSlain'; boss: BossId; poi: PoiId })
  /** 도편수가 쐐기를 남겨 바로 손에 들었다 */
  | (Placed & { type: 'wedgeTaken'; boss: BossId })
  // ── 쐐기 의식. x, z는 받침의 자리이고 `index`는 0부터 세는 받침이다 ──
  /** F로 받침에 끼웠다 */
  | (Placed & { type: 'wedgeSeated'; index: number })
  /** 끼운 쐐기를 때렸다. `heat`는 번진 열(1 흑열, 2 적열, 3 황열 이상)이다 */
  | (Placed & {
      type: 'wedgeStruck'
      index: number
      heat: 1 | 2 | 3
      heavy: boolean
      facing: number
    })
  /** 백열의 강공격으로 박았다. 그을음 단이 `sootStage`로 내려갔다 */
  | (Placed & { type: 'wedgeDriven'; index: number; sootStage: 0 | 1 | 2 })
  /** 지역 하나를 끝냈다. `boss`의 쐐기를 박은 틱에 `wedgeDriven`에 이어 난다. `index`는 몇째 쐐기인가(0~2)다. 도편수마다 회차에 한 번이다 */
  | (Placed & { type: 'regionFinished'; boss: ForemanId; index: number })
  /** 숯막 숲까지 끝냈다. 숯어미의 `regionFinished`에 이어 나고, 회차에 한 번뿐이다. 몇째로 끝냈는지는 따지지 않는다 */
  | (Placed & { type: 'forestFinished' })
  /** 쐐기 셋을 모두 박았다. 셋째 쐐기를 박은 틱에 지역의 끝에 이어 나고, 회차에 한 번뿐이다. 안뜰이 이어받는다 */
  | (Placed & { type: 'allWedgesDriven' })
  // ── 장판과 판 ──
  | (Placed & {
      type: 'fieldStarted'
      field: EntityRef
      kind: FieldKind
      owner: 'player' | 'enemy'
      shape: Shape
      facing: number
    })
  | (Placed & { type: 'fieldEnded'; field: EntityRef; kind: FieldKind; owner: 'player' | 'enemy' })
  /** 기름 자리에 달군 타격이 닿았거나 옆의 불과 겹쳤다. `ticks`세계 틱 뒤에 그 자리가 적의 불웅덩이가 된다 */
  | (Placed & { type: 'oilLit'; field: EntityRef; radius: number; ticks: number })
  // ── 성장. 전투 방에는 없다 ──
  | (Placed & {
      type: 'lootDropped'
      drop: EntityRef
      tier: Tier
      /** 벌의 부위다. 등급은 담금강이다 */
      set?: SetId
      /** 지금 낀 것보다 낫다 */
      better?: true
      /** 걸러 보기에 걸렸다. 이름표와 기둥과 소리를 내지 않는다 */
      hidden?: true
    })
  /** 상자와 도편수의 장비는 바닥을 거치지 않고 가방에 든다. 그때는 `drop`이 null이다 */
  | (Placed & {
      type: 'lootTaken'
      drop: EntityRef | null
      item: DeepReadonly<Item>
      /** 지금 낀 것보다 낫다 */
      better?: true
    })
  /** 가방이 가득 차 줍지 못했다. 자리를 비우고 다시 막히기 전에는 한 번만 낸다 */
  | (Placed & { type: 'bagFull' })
  | (Placed & { type: 'scrapGained'; amount: number })
  /** 한 번에 여러 레벨이 오르면 레벨마다 낸다 */
  | (Placed & { type: 'levelUp'; level: number })
  | (Placed & { type: 'skillGained'; id: SkillId; equipped: boolean })
  | (Placed & { type: 'rattleGained'; id: RattleId; equipped: boolean })
  // ── 지점과 문 ──
  /** 화면 안쪽에 처음 들어온 지점 */
  | (Placed & { type: 'poiFound'; poi: PoiId })
  | (Placed & { type: 'poiDone'; poi: PoiId })
  /** 달구는 문을 때렸다. `heat`는 번진 열(1 흑열, 2 적열, 3 황열)이다 */
  | (Placed & { type: 'gateStruck'; gate: string; heat: 1 | 2 | 3; heavy: boolean; facing: number })
  | (Placed & { type: 'gateOpened'; gate: string })
  | (Placed & { type: 'bellRung'; bell: PoiId; district: DistrictId | null })
  /** 이미 울린 곁종에 F를 썼다. 정비 화면을 연다 */
  | (Placed & { type: 'bellServiceOpened'; bell: PoiId })
  | (Placed & { type: 'vatUsed'; vat: PoiId; medium: Medium })
  | (Placed & { type: 'chestOpened'; chest: PoiId })
  /** 시렁에 F를 썼다. 고르는 화면을 연다 */
  | (Placed & { type: 'rackOpened'; rack: PoiId })
  /** 비문에 F를 썼다. 글을 보이는 화면을 연다 */
  | (Placed & { type: 'plateRead'; plate: PoiId })
  /** 마을 사람에게 F를 썼다. 말하고 사고파는 화면을 연다. x, z는 그 사람의 자리다 */
  | (Placed & { type: 'npcMet'; npc: NpcId })
  /** 굴의 적을 모두 치웠다. 시렁이 열린다. x, z는 마지막 적의 자리다 */
  | (Placed & { type: 'pitCleared'; pit: PoiId })
  | (Placed & { type: 'altarStarted'; altar: PoiId })
  /** 제단을 떠났거나 죽었다. 처음부터 다시 한다 */
  | (Placed & { type: 'altarReset'; altar: PoiId })
  | (Placed & { type: 'altarCleared'; altar: PoiId })
  /** 첫 스테이지를 깼다. 회차에 한 번뿐이다 */
  | (Placed & { type: 'pondFinished' })
  /** 저장할 때다. app이 프레임의 끝에 `exportSave()`를 한 번 부른다 */
  | (Placed & { type: 'saveRequested'; reason: SaveReason })
  /** `wave`는 0부터 센다 */
  | (At & { type: 'waveStarted'; wave: number; size: 'small' | 'medium' | 'large'; count: number })
  | (At & { type: 'waveCleared'; wave: number })
  // ── 넓힌 성장(growth.ts). 회차가 있는 월드에만 있다 ──
  | (At & GrowthEventBody)
  // ── 마을 상점(trade.ts) ──
  | (At & TradeEventBody)
  // ── 되울림과 벼린 단(echo.ts). 엔딩을 본 회차에만 있다 ──
  | (At & EchoEventBody)
  // ── 도전 굴과 들판의 사건(delve.ts) ──
  | (At & DelveEventBody)
  // ── 가라앉은 거리(street.ts) ──
  | (At & StreetEventBody)
  // ── 스테이지(stages.ts) ──
  | (At & StageEventBody)
  // ── 공적과 바닥 없는 거푸집(goals.ts) ──
  | (At & GoalsEventBody)
  // ── 마을 의뢰와 부탁(quests.ts) ──
  | (At & QuestEventBody)
  // ── 몰아치기와 생명 방울(spree.ts). 회차가 있는 월드에만 있다. x, z는 플레이어의 자리다 ──
  | (At & SpreeEventBody)
  | (At & { type: 'commandRejected'; command: string; reason: RejectReason })

export type SaveReason =
  | 'gate'
  | 'bell'
  | 'level'
  | 'skill'
  | 'rattle'
  | 'gear'
  | 'salvage'
  | 'chest'
  | 'plate'
  | 'foreman'
  | 'bossFight'
  | 'wedge'
  | 'echo'
  | 'delve'
  | 'street'
  | 'fieldEvent'
  | 'quest'
  | 'stage'
  | 'periodic'

/** 값이 틀렸다 / 모르는 명령이다 / 지금은 할 수 없다 */
export type RejectReason = 'invalid' | 'unknown' | 'unavailable' | GrowthReject

type WithoutTick<E> = E extends At ? Omit<E, 'tick'> : never
/** sim의 시스템이 내는 모양. `tick`은 `SimContext.emit`이 붙인다 */
export type SimEventBody = WithoutTick<SimEvent>
