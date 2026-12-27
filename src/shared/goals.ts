// 오래 할 목표(공적, 칭호, 벼림빛, 기록판)와 바닥 없는 거푸집의 ID, 저장, 명령, 이벤트, 뷰. 규칙은 sim/goals와 sim/endless, 숫자는 data/goals.ts와 data/endless.ts다.

import type { DelveGateId } from './delve.ts'
import type { JobId } from './jobs.ts'
import type { EntityRef, Shape } from './types.ts'

// ── 공적 ──

/** 화면의 묶음과 차례 */
export const GOAL_GROUPS = [
  ...(['fight', 'job', 'gear', 'delve', 'event', 'echo', 'land', 'quest', 'street'] as const),
] as const
export type GoalGroup = (typeof GOAL_GROUPS)[number]

export const GOAL_IDS = [
  // 싸움
  'goal.kills',
  'goal.elites',
  'goal.bosses',
  'goal.quenches',
  'goal.perfectQuenches',
  'goal.executes',
  'goal.heavyKills',
  'goal.fireKills',
  'goal.bodyKills',
  'goal.spree',
  'goal.manyAtOnce',
  'goal.dodges',
  'goal.parries',
  /** 숨은 공적. 생명이 거의 없을 때 정예나 보스를 꺾는다 */
  'goal.lastBreath',
  // 직업. 그 직업으로 처치, 고유 스킬, 되울림 완주
  'goal.quencherKills',
  'goal.quencherSkills',
  'goal.quencherEcho',
  'goal.bellowsKills',
  'goal.bellowsSkills',
  'goal.bellowsEcho',
  'goal.chainKills',
  'goal.chainSkills',
  'goal.chainEcho',
  'goal.edgeKills',
  'goal.edgeSkills',
  'goal.edgeEcho',
  // 장비
  'goal.uniques',
  'goal.setPieces',
  'goal.fullSets',
  'goal.items',
  'goal.reforges',
  'goal.raises',
  'goal.rattles',
  // 굴
  'goal.delves',
  'goal.fastDelves',
  'goal.delveBosses',
  'goal.floors',
  'goal.blessings',
  /** 숨은 공적. 못물병을 쓰지 않고 바닥 없는 거푸집의 다섯 층을 내려간다 */
  'goal.dryDescent',
  // 들판의 사건
  'goal.events',
  'goal.thieves',
  'goal.carts',
  'goal.surges',
  // 되울림
  'goal.echoes',
  'goal.fastEcho',
  'goal.mastery',
  /** 숨은 공적. 쓰러지지 않고 되울림 한 단계를 끝낸다 */
  'goal.flawlessEcho',
  // 골짜기
  'goal.level',
  'goal.bells',
  'goal.foremen',
  'goal.ending',
  'goal.places',
  /** 숨은 공적. 여러 번 쓰러지고도 다시 일어난다 */
  'goal.falls',
  // 의뢰
  'goal.quests',
  'goal.bounties',
  'goal.favors',
  // 가라앉은 거리
  'goal.streetKills',
  'goal.streetChests',
  'goal.ringer',
  /** 숨은 공적. 옛 종지기를 그의 종소리로 거듭 흔든다 */
  'goal.ringerBells',
] as const
export type GoalId = (typeof GOAL_IDS)[number]

/** 저장하는 셈. 다른 저장 칸에서 읽을 수 있는 것(처치, 레벨, 이름쇠…)은 여기 없다 */
export const GOAL_COUNT_IDS = [
  ...(['elites', 'bosses', 'quenches', 'perfectQuenches', 'executes', 'heavyKills'] as const),
  ...(['fireKills', 'bodyKills', 'manyAtOnce', 'dodges', 'parries', 'lastBreath'] as const),
  ...(['quencherKills', 'quencherSkills', 'quencherEcho'] as const),
  ...(['bellowsKills', 'bellowsSkills', 'bellowsEcho'] as const),
  ...(['chainKills', 'chainSkills', 'chainEcho'] as const),
  ...(['edgeKills', 'edgeSkills', 'edgeEcho'] as const),
  ...(['reforges', 'raises', 'fastDelves', 'delveBosses', 'blessings', 'dryDescent'] as const),
  ...(['events', 'thieves', 'carts', 'surges', 'fastEcho', 'flawlessEcho'] as const),
  ...(['streetKills', 'streetChests', 'ringer', 'ringerBells'] as const),
  /** 바닥 없는 거푸집에 들어간 횟수. 다음 판의 시드이고 공적에는 쓰지 않는다 */
  'descents',
  /** 이번 되울림 단계에서 쓰러진 횟수. 단계를 새로 울리면 0이다 */
  'echoFalls',
] as const
export type GoalCountId = (typeof GOAL_COUNT_IDS)[number]

export const TITLE_IDS = [
  ...(['title.scaleSweeper', 'title.eliteBreaker', 'title.coldHand', 'title.hammerfall'] as const),
  ...(['title.unbroken', 'title.untouched', 'title.lastEmber', 'title.quencher'] as const),
  ...(['title.bellows', 'title.chain', 'title.edge', 'title.nameKeeper'] as const),
  ...(['title.sixSuits', 'title.moldRunner', 'title.bottomless', 'title.dryThroat'] as const),
  ...(['title.valleyWarden', 'title.tenEchoes', 'title.oneBreath', 'title.dawnBreaker'] as const),
  ...([
    'title.risesAgain',
    'title.villageHand',
    'title.sunkenWalker',
    'title.bellAnswerer',
  ] as const),
] as const
export type TitleId = (typeof TITLE_IDS)[number]

/** 벼림빛. 무기의 달군 빛깔과 휘두름 자국의 색이다. 힘은 없다. 색은 04의 표를 따른다 */
export const GLOW_IDS = [
  /** 옥빛 녹 */
  'glow.verdigris',
  /** 달빛 은 */
  'glow.moonSilver',
  /** 먹빛 */
  'glow.ink',
  /** 짚불 */
  'glow.strawfire',
  /** 이끼 */
  'glow.moss',
  /** 서리 */
  'glow.frost',
  /** 뼈 */
  'glow.bone',
  /** 노을 쇠 */
  'glow.duskIron',
] as const
export type GlowId = (typeof GLOW_IDS)[number]

// ── 바닥 없는 거푸집 ──

/** 층을 깰 때마다 셋 가운데 하나를 고르는 덕. 같은 것을 다시 고르면 겹친다 */
export const BLESSING_IDS = [
  // 싸움이 바뀌는 것
  /** 강공격이 맞으면 앞으로 땅이 갈라진다 */
  'blessing.groundSplit',
  /** 처치 넷에 하나가 그 자리에서 터진다 */
  'blessing.corpseBlast',
  /** 연타의 끝이 맞으면 불똥이 가까운 적에게 튄다 */
  'blessing.leapingSpark',
  /** 구르기를 시작한 자리가 잠시 뒤 터진다 */
  'blessing.hotStep',
  /** 담금이 한 번 더 넓게 퍼진다 */
  'blessing.wideQuench',
  /** 스킬을 쓰고 잠시 뒤 둘레가 울린다 */
  'blessing.skillEcho',
  /** 쇳조각이 몸을 돌며 가까운 적을 친다 */
  'blessing.orbitShards',
  /** 다치면 둘레를 되친다 */
  'blessing.thornPlate',
  /** 완벽 회피가 가까운 적들에게 불똥을 내린다 */
  'blessing.dodgeStorm',
  /** 처치를 이으면 쇳비가 내린다 */
  'blessing.ironRain',
  /** 강공격과 담금이 생명이 얼마 없는 적을 끝낸다 */
  'blessing.finalBlow',
  /** 가까운 적이 주기로 굳는다 */
  'blessing.coldBreath',
  /** 치명타가 곁의 적에게 튄다 */
  'blessing.splitEdge',
  /** 못물병을 마시면 둘레가 끓는다 */
  'blessing.boilingFlask',
  /** 쓰러질 때 한 번 버틴다. 겹치면 한 번 더다 */
  'blessing.lastCoal',
  // 숫자가 오르는 것
  'blessing.heavyHand',
  'blessing.thickHide',
  'blessing.warmBlood',
  'blessing.quickHands',
  'blessing.lightFeet',
  'blessing.sharpEye',
] as const
export type BlessingId = (typeof BLESSING_IDS)[number]
export interface BlessingStack {
  id: BlessingId
  /** 1부터 */
  stack: number
}

/** `run.delve.endless`. 있으면 바닥 없는 거푸집이다. 방, 문, 남은 적은 `run.delve`의 것을 그대로 쓴다 */
export interface EndlessData {
  /** 1부터 */
  floor: number
  /** 이 층의 끝에 보스가 있다. 다섯 층마다다 */
  bossFloor: boolean
  /** 얻은 차례 */
  blessings: BlessingStack[]
  /** 층을 깬 뒤 고를 셋. `stack`은 고르면 될 겹이다. 고르면 곧바로 다음 층으로 내려간다. 고를 때가 아니면 null이다 */
  offer: BlessingStack[] | null
  /** 이 판의 처치와 싸운 틱. 층을 넘어 이어진다 */
  kills: number
  ticks: number
  /** 이 직업의 가장 깊은 층. 이번 판까지다 */
  best: number
}
/** `run.delveOffer.endless`. 엔딩을 보기 전에는 null이다. 잠긴 까닭은 `run.delveOffer.lock`과 같다 */
export interface EndlessOfferData {
  /** 지금 직업의 가장 깊은 층. 없으면 0이다 */
  best: number
  /** 첫 층의 적 레벨 */
  level: number
}
/** `delveLeft`의 결과에 붙는다. `outcome`은 늘 left나 fell이다 */
export interface EndlessResult {
  /** 깬 층. 하나도 못 깼으면 0이다 */
  floor: number
  blessings: BlessingStack[]
  /** 이 판이 그 직업의 가장 깊은 기록이다 */
  isBest: boolean
}

// ── 저장 ──

/** 이 컴퓨터의 저장에만 남는다. 기록이 없는 칸은 없다 */
export interface GoalRecords {
  /** 직업마다 깬 가장 깊은 층 */
  floors?: Partial<Record<JobId, number>>
  /** 되울림 단계마다 가장 짧은 틱. 단계 순이다 */
  echo?: { tier: number; ticks: number }[]
  /** 가장 긴 연속 처치 */
  spree?: number
  /** 깊은 거푸집을 깬 가장 짧은 틱과 그 깊이(0은 이야기) */
  delve?: { ticks: number; depth: number }
}

/** 저장의 선택 칸 `goals`. 적을 것이 없으면 없다. 이것이 없는 저장은 처음 열 때 가진 기록으로 채운다 */
export interface GoalsSave {
  /** 0인 것은 없다 */
  counts?: Partial<Record<GoalCountId, number>>
  /** 이룬 단계의 수. 0인 것은 없다 */
  done?: Partial<Record<GoalId, number>>
  title?: TitleId
  glow?: GlowId
  records?: GoalRecords
}

// ── 명령 ──

export type GoalsCommand =
  /** 얻은 칭호를 단다. null이면 뗀다. 언제나 듣는다. 얻지 못한 것은 `unavailable` */
  | { type: 'wearTitle'; title: TitleId | null }
  /** 얻은 벼림빛을 입힌다. null이면 본디 빛이다 */
  | { type: 'wearGlow'; glow: GlowId | null }
  /** 굴의 입구에서, 엔딩을 본 뒤에. 거절의 까닭은 `enterDelve`와 같다. 나올 때는 `leaveDelve`다 */
  | { type: 'enterEndless' }
  /** `run.delve.endless.offer`의 번호 0~2. 고르면 바닥의 장비를 챙기고 다음 층에 선다 */
  | { type: 'takeBlessing'; index: number }

// ── 이벤트 ──

export type GoalsEventBody =
  /** 공적의 한 단계를 이루었다. `step`은 1부터, `last`면 다 이루었다. 한 번에 여럿이면 가장 높은 단계 하나만 난다 */
  | {
      type: 'goalDone'
      goal: GoalId
      step: number
      last: boolean
      tickets: number
      title?: TitleId
      glow?: GlowId
      x: number
      z: number
    }
  /** 옛 저장의 기록으로 공적을 채웠다. 회차에 한 번이다. `goalDone`은 나지 않는다 */
  | { type: 'goalsFilled'; count: number; tickets: number; x: number; z: number }
  /** 기록판이 바뀌었다. 연속 처치는 이어지는 동안이 아니라 끊긴 뒤에 한 번 난다 */
  | {
      type: 'recordSet'
      record: 'floor' | 'echo' | 'spree' | 'delve'
      value: number
      x: number
      z: number
    }
  /**
   * 바닥 없는 거푸집의 층에 섰다. 층마다 난다. 땅이 바뀌므로 같은 틱에 `delveEntered`(floor가 있다)가 먼저 난다
   */
  | { type: 'floorEntered'; gate: DelveGateId; floor: number; boss: boolean; x: number; z: number }
  /** 층을 깼다. 같은 틱의 `delveWon`에 이어 난다. `chest`면 확정 보상의 상자가 섰다 */
  | { type: 'floorCleared'; floor: number; chest: boolean; x: number; z: number }
  | { type: 'blessingTaken'; blessing: BlessingId; stack: number; x: number; z: number }
  /** 덕이 들었다. 칸의 뜻은 `uniqueFired`와 같다. shape는 실제 판정, from은 튄 자리, target은 맞은 적이다 */
  | {
      type: 'blessingFired'
      blessing: BlessingId
      x: number
      z: number
      shape?: Shape
      facing?: number
      from?: { x: number; z: number }
      target?: EntityRef
    }

// ── 뷰 ──

export interface GoalData {
  id: GoalId
  group: GoalGroup
  /** 이룬 단계의 수 */
  step: number
  /** 단계마다 드는 수 */
  steps: number[]
  /** 지금 센 수 */
  now: number
  /** 숨은 공적이고 아직 이루지 못했다. 이름과 조건을 가린다 */
  veiled: boolean
  /** 마지막 단계의 보상 */
  title?: TitleId
  glow?: GlowId
}

/** `run.goals`. 이룬 것, 칭호, 벼림빛, 기록이 바뀔 때만 새 객체다 */
export interface GoalsData {
  /** 읽을 때마다 셈한다. 화면을 연 동안에만 읽는다 */
  list: GoalData[]
  /** 이룬 단계와 모든 단계의 수 */
  done: number
  total: number
  titles: TitleId[]
  title: TitleId | null
  glows: GlowId[]
  /** 무기와 휘두름 자국이 읽는다. null이면 본디 빛이다 */
  glow: GlowId | null
  records: GoalRecords
}
