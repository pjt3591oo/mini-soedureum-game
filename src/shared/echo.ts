// 되울림(엔딩 뒤의 단계)과 벼린 단(최고 레벨 뒤의 성장)의 저장, 명령, 이벤트, 뷰의 모양. 규칙은 sim/echo, 숫자는 data/echo.ts다.
import type { UniqueId } from './growthIds.ts'
import type { BossId, PoiId } from './ids.ts'

/** 1~10. 0은 되울림이 아닌 이야기다 */
export const ECHO_TIERS = 10

/** 피해, 생명과 방어, 빠르기, 줍기와 쇳조각. 화면의 차례다 */
export const MASTERY_IDS = [
  'mastery.edge',
  'mastery.hide',
  'mastery.haste',
  'mastery.gather',
] as const
export type MasteryId = (typeof MASTERY_IDS)[number]
export type MasteryPoints = Record<MasteryId, number>

/**
 * 저장의 선택 칸 `echo`. 되울림을 한 번도 시작하지 않았으면 없다. 이번 단계에서 연 상자, 꺾은 정예, 제단과 굴에서
 * 쓰러뜨린 자리는 옛 칸(`world.chests`, `deadElites`, `spentSpawns`)에 이어 적는다. 단계를 새로 시작하면 셋을 비운다.
 * `foremen`과 `world.done`은 이야기의 것이라 바뀌지 않는다
 */
export interface EchoSave {
  /** 지금 울리는 단계 1~10 */
  tier: number
  /** 고를 수 있는 가장 높은 단계. `tier` 이상이다 */
  open: number
  /** 이번 단계에서 꺾은 이. ID 순이다. 종의 혀가 들면 이 단계를 끝낸 것이다 */
  beaten: BossId[]
  /** 이번 단계에서 보상을 받은 제단과 굴. ID 순이다 */
  sites: PoiId[]
  /** 이번 단계에서 얻은 이름쇠. 얻은 차례이고 같은 것이 둘일 수 있다 */
  named: UniqueId[]
  /** 이번 단계에서 싸운 틱과 처치. 종의 혀를 꺾은 뒤에는 멈춘다 */
  ticks: number
  kills: number
}

/** 저장의 선택 칸 `growth.mastery`. 얻은 단이 0이고 모은 것도 없으면 없다 */
export interface MasterySave {
  /** 얻은 단. 모든 갈래의 상한을 더한 수까지다 */
  rank: number
  /** 다음 단까지 모은 경험치 */
  xp: number
  points: MasteryPoints
}

export type EchoCommand =
  /**
   * 1부터 연 단계까지. 지금 단계를 다시 골라도 처음부터 다시 울린다. 엔딩을 본 뒤에만, 싸움 밖에서 듣는다.
   * 처음 한 번은 어디서나, 그 뒤로는 울린 곁종 곁에서만이다
   */
  | { type: 'startEcho'; tier: number }
  /** 싸움 밖이면 어디서나 */
  | { type: 'spendMastery'; mastery: MasteryId; points: number }
  /** 싸움 밖이면 어디서나. 거저 모두 되돌린다 */
  | { type: 'resetMastery' }

export type EchoEventBody =
  /** 단계를 새로 울렸다. 도편수, 상자, 정예, 제단이 돌아왔다. x, z는 플레이어의 자리다 */
  | { type: 'echoStarted'; tier: number; x: number; z: number }
  /**
   * 되울림의 종의 혀를 꺾었다. 같은 틱의 `bossSlain`에 이어 난다. `opened`는 새로 연 단계이고 이미 열려 있었거나
   * 마지막 단계면 null이다. 결과 화면의 셈은 이 틱부터 `run.echo`에 그대로 남아 있다. x, z는 종의 혀의 자리다
   */
  | {
      type: 'echoCleared'
      tier: number
      opened: number | null
      ticks: number
      kills: number
      named: UniqueId[]
      x: number
      z: number
    }
  /** 이미 얻은 제단의 스킬이나 굴의 방울 대신 장비와 재료를 받았다 */
  | { type: 'echoSitePaid'; poi: PoiId; x: number; z: number }
  /** 벼린 단이 하나 올랐다. `point`가 false면 모든 갈래가 차서 점수 대신 `scrap`을 받았다 */
  | { type: 'masteryGained'; rank: number; point: boolean; scrap: number; x: number; z: number }

/** 되울림을 지금 시작할 수 없는 까닭. 도편수와 싸움, 적이 가까움, 곁종 밖 */
export type EchoLock = 'boss' | 'foe' | 'notAtBell'

/** `run.echo`. 엔딩을 보기 전에는 null이다. `ticks`와 `kills` 말고는 바뀔 때만 새 객체다 */
export interface EchoData {
  /** 지금 단계. 0이면 엔딩은 보았지만 아직 되울림을 시작하지 않았다 */
  tier: number
  /** 고를 수 있는 가장 높은 단계. 1 이상이다 */
  open: number
  most: number
  beaten: BossId[]
  /** 도편수 셋을 꺾어 종의 혀에 들 수 있다 */
  tongueOpen: boolean
  /** 종의 혀까지 꺾었다. 다음 단계를 고를 때다 */
  cleared: boolean
  sites: PoiId[]
  named: UniqueId[]
  ticks: number
  kills: number
  /** 지금 `startEcho`를 받지 않는 까닭. 받으면 null이다 */
  lock: EchoLock | null
}

/** `run.growth.mastery`. 엔딩을 보았고 최고 레벨이거나 이미 얻은 단이 있으면 있다 */
export interface MasteryData {
  rank: number
  /** 다음 단까지의 비율 0~1 */
  xp01: number
  points: MasteryPoints
  /** 갈래마다의 상한 */
  caps: MasteryPoints
  /** 나누지 않은 점수 */
  left: number
  /** 얻을 점수를 다 얻었다. 이 뒤의 단은 쇳조각이다 */
  full: boolean
}
