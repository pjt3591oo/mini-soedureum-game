// 도전 굴 "깊은 거푸집"과 들판의 사건의 ID, 저장, 명령, 이벤트의 모양. 규칙은 sim/delve와 sim/events, 숫자는 data/delve.ts와 data/fieldEvents.ts다.
import type { EndlessResult } from './goals.ts'
import type { UniqueId } from './growthIds.ts'
import type { BossId } from './ids.ts'

/** 들판의 입구. 물목 마을과 지역마다 하나다 */
export const DELVE_GATE_IDS = [
  'delve.village',
  'delve.charWood',
  'delve.slagFlat',
  'delve.coldRidge',
] as const
export type DelveGateId = (typeof DELVE_GATE_IDS)[number]

/** 어려운 조건 */
export const DELVE_HARD_IDS = [
  /** 부싯돌이가 늘 섞인다 */
  'hard.sparkers',
  /** 바닥에 주기로 쇳물 줄이 흐른다 */
  'hard.meltLines',
  /** 적이 죽은 자리에 불씨가 남아 잠깐 뒤 터진다 */
  'hard.lastEmbers',
  /** 종메 빛이 좁다 */
  'hard.narrowLight',
  /** 정예가 두 배 */
  'hard.moreElites',
  /** 못물병이 차지 않는다 */
  'hard.dryFlask',
  /** 무리가 커진다 */
  'hard.bigPacks',
] as const
/** 도움이 되는 조건 */
export const DELVE_HELP_IDS = [
  /** 적이 빠르지만 약하다 */
  'help.lightFoes',
  /** 열기가 저절로 오른다 */
  'help.risingHeat',
  /** 처치마다 스킬의 재사용이 준다 */
  'help.quickHands',
  /** 생명 방울이 더 자주 떨어진다 */
  'help.moreOrbs',
  /** 방을 치울 때마다 못물병이 하나 찬다 */
  'help.roomFlask',
  /** 몰아치기가 천천히 식는다 */
  'help.longSpree',
] as const
export type DelveHardId = (typeof DELVE_HARD_IDS)[number]
export type DelveHelpId = (typeof DELVE_HELP_IDS)[number]
export type DelveCondId = DelveHardId | DelveHelpId
/** 끝의 상자에 더 얹히는 것: 장비, 이름쇠의 확률, 쇳조각, 재료, 경험치 */
export type DelveBonusId = 'bonus.gear' | 'bonus.named' | 'bonus.scrap' | 'bonus.goods' | 'bonus.xp'

/** 고르는 카드 하나 */
export interface DelvePick {
  hard: DelveHardId
  help: DelveHelpId
  bonus: DelveBonusId
}

/** 마지막 방 */
export type DelveEnd = 'elites' | Extract<BossId, 'boss.anvilBack' | 'boss.millWheel'>

/** 저장의 선택 칸 `delve`. 한 번도 들어간 적이 없으면 없다 */
export interface DelveSave {
  /** 들어간 횟수. 다음에 내놓는 카드의 시드다 */
  entered: number
  /** 끝까지 깬 횟수 */
  won: number
  /** 굴 안에서 저장했다. 이 입구에서 다시 연다 */
  at?: DelveGateId
}

export type DelveCommand =
  /**
   * 입구에 F를 쓸 수 있는 자리에서만. `pick`은 카드 0~2, `depth`는 이야기면 0, 되울림이면 1부터 지금 단계까지다.
   * 거절은 `invalid`, `unavailable`(입구가 아니거나 아직 닫혔다), `boss`, `foe`
   */
  | { type: 'enterDelve'; pick: number; depth: number }
  /** 굴 안이면 언제나. 깨지 않았으면 그 판을 버린다. 쓰러진 동안에는 `revive`가 대신한다 */
  | { type: 'leaveDelve' }

/** 한 판의 셈. 결과 화면이 읽는다 */
export interface DelveResult {
  gate: DelveGateId
  /** 0은 이야기, 1부터 되울림의 단계 */
  depth: number
  pick: DelvePick
  end: DelveEnd
  outcome: 'won' | 'left' | 'fell'
  /** 제한 시간 안에 깼다 */
  fast: boolean
  /** 들어선 뒤 깰(또는 나올) 때까지의 틱과 제한 시간 */
  ticks: number
  parTicks: number
  kills: number
  /** 치운 방과 모든 방 */
  cleared: number
  rooms: number
  /** 굴에서 얻은 장비, 쇳조각, 이름쇠 */
  items: number
  scrap: number
  named: UniqueId[]
  /** 바닥 없는 거푸집의 판이다. `cleared`와 `rooms`는 마지막 층의 것이다 */
  endless?: EndlessResult
}

// ── 들판의 사건 ──

export const FIELD_EVENT_IDS = ['event.thief', 'event.siege', 'event.surge'] as const
/** 쇳조각 도둑, 습격받는 수레, 쏟아지는 떼 */
export type FieldEventId = (typeof FIELD_EVENT_IDS)[number]
/** 쏟아지는 떼의 등급. 0은 보상이 없다. 나머지 둘은 이기면 3, 지면 0이다 */
export type FieldEventGrade = 0 | 1 | 2 | 3

export type DelveEventBody =
  /** 입구에 F를 썼다. 고르는 화면을 연다(`run.delveOffer`) */
  | { type: 'delveOpened'; gate: DelveGateId; x: number; z: number }
  /** 굴에 들어섰다. x, z는 굴 안의 자리다. 이 틱부터 `run.delve`가 있고 땅은 `delve.map`의 것이다 */
  | {
      type: 'delveEntered'
      gate: DelveGateId
      depth: number
      x: number
      z: number
      /** 바닥 없는 거푸집의 층. 도전 굴이면 없다 */
      floor?: number
    }
  /** 방에 들어서 싸움이 열렸다. `room`은 `map.rooms`의 번호, `last`는 끝 방인가다 */
  | { type: 'delveRoomStarted'; room: number; last: boolean; x: number; z: number }
  /** 방을 치웠다. 다음 문이 열린다(`delveDoorOpened`가 뒤따른다) */
  | { type: 'delveRoomCleared'; room: number; left: number; x: number; z: number }
  | { type: 'delveDoorOpened'; door: string; x: number; z: number }
  /** 끝 방의 문이 뒤에서 닫혔다 */
  | { type: 'delveDoorShut'; door: string; x: number; z: number }
  /** 끝 방을 치웠다. 상자가 서고 나가는 자리가 열린다 */
  | { type: 'delveWon'; fast: boolean; ticks: number; x: number; z: number; floor?: number }
  /** 굴의 상자를 열었다. `extra`는 빨리 깨어 하나 더 선 상자다 */
  | { type: 'delveChestOpened'; extra: boolean; x: number; z: number }
  /** 굴 밖의 입구에 섰다. 결과 화면을 연다. x, z는 들판의 자리다 */
  | { type: 'delveLeft'; result: DelveResult; x: number; z: number }
  /** 들판의 사건이 났다. `ticks`는 제한 시간이다. x, z는 사건의 자리다 */
  | { type: 'fieldEventStarted'; event: FieldEventId; ticks: number; x: number; z: number }
  /** 수레의 물결이 왔다. 0부터 센다 */
  | {
      type: 'fieldEventWave'
      event: FieldEventId
      wave: number
      count: number
      x: number
      z: number
    }
  /** 끝났다. 멀어져 그만둔 것은 `left`다 */
  | {
      type: 'fieldEventEnded'
      event: FieldEventId
      outcome: 'won' | 'lost' | 'left'
      grade: FieldEventGrade
      kills: number
      x: number
      z: number
    }
  /** 지킨 수레의 덤을 상점에서 받았다. 준 것은 `goodGained`가 따로 알린다 */
  | { type: 'giftTaken'; x: number; z: number }
  /** 도둑이 맞아 쇳조각을 흘렸다. 쇳조각은 곧바로 손에 든다 */
  | { type: 'thiefSpilled'; scrap: number; x: number; z: number }
  /** 수레가 맞았다. `health01`은 남은 버팀이다 */
  | { type: 'cartStruck'; health01: number; x: number; z: number }
