import type { ReadyBossId } from '../../data/bosses.ts'
import type { BossAttackId, PoiId } from '../../shared/ids.ts'
import type { EntityRef } from '../../shared/types.ts'

/** 나와 있는 도편수. 몸은 `state.enemies`의 `target` 칸이고, 동작의 구간은 그 칸의 `mode`다 */
export interface ForemanState {
  boss: ReadyBossId
  poi: PoiId
  /** 터의 가운데 */
  x: number
  z: number
  target: EntityRef
  level: number
  fighting: boolean
  /** 0부터 세는 막 */
  phase: 0 | 1
  /** 싸움이 시작된 뒤의 세계 틱. 재바람과 기름 쏟기가 이 시계를 본다. 그로기에도 히트스톱에도 멈추지 않는다 */
  clock: number
  attack: BossAttackId | null
  /** 이 시계까지 마지막 판이 깨지지 않는다. `guardTicks`가 있는 도편수가 한 번 주저앉은 뒤에만 있다 */
  guardUntil?: number
  /** 들이쉬고 있는 재바람의 예고 */
  wind: EntityRef | null
  /** 담금을 들어 올리는 동안 분 재바람. 꽂거나 취소된 틱에 듣는다 */
  windPending: boolean
  /** 산 땔감 떼와 지금까지 부른 수 */
  swarms: EntityRef[]
  swarmsSent: number
  // ── 솥지기에만 있는 칸 ──
  /** 다시 기름을 쏟을 수 있는 시계 */
  pourAt?: number
  /** 들이받는 중. 떠난 자리와, 몸이 더 나가야 하는 틱, 벽에 닿았는가 */
  dash?: { x: number; z: number; left: number; crashed: boolean } | null
  /** 큰풀무에만 있는 칸 */
  bellows?: BellowsState
  /** 종의 혀에만 있는 칸 */
  tongue?: TongueState
  /** 모루등에만 있는 칸 */
  anvil?: AnvilState
  /** 굴림바퀴에만 있는 칸 */
  wheel?: WheelState
  /** 옛 종지기에만 있는 칸 */
  ringer?: RingerState
  /** 굴이 연 싸움이다. 터를 드나드는 것과 보상을 굴이 맡는다 */
  led?: true
}

export interface RingerState {
  /** 지금까지 울린 박자의 수와, 다시 울릴 수 있는 시계 */
  tolls: number
  tollAt: number
  /** 휘두르고 던진 수. 셋째마다 던진다 */
  turns: number
  /** 이번 박자에 판정할 고리와 박 사이의 틱. 울리지 않으면 비어 있다 */
  order: number[]
  gap: number
  /** 이미 울린 박과, 마지막 박(처음에는 예고의 시작) 뒤의 틱 */
  beat: number
  sinceBeat: number
  /** 2막. 다음에 종이 떨어지고 쥐떼가 오는 시계와 부른 수 */
  fallAt: number
  ratsAt: number
  ratsCalled: number
  /** 배치의 순서다 */
  bells: {
    x: number
    z: number
    /** 다시 울 수 있는 시계와 이번 쉼의 길이 */
    readyAt: number
    rest: number
    /** 되돌아가는 소리가 닿기까지 */
    waveLeft: number
    waveTicks: number
    /** 바닥에 닿을 시계. 떨어지고 있지 않으면 0이다 */
    dropAt: number
    fallen: boolean
  }[]
}

export interface AnvilState {
  /** 다시 뛸 수 있는 시계와 이번에 떨어질 자리 */
  leapAt: number
  to: { x: number; z: number }
  /** 털어 낸 부싯돌이 */
  sheds: EntityRef[]
}

export interface WheelState {
  /** 다시 구를 수 있는 시계 */
  rollAt: number
  /** 넘어지기까지 닿을 벽의 수와, 이번에 더 굴러야 하는 틱 */
  wallsLeft: number
  left: number
  /** 놓인 띠와 그 방향. 다음에 구를 쪽이다 */
  facing: number
  lane: EntityRef | null
  /** 이번 구르기가 플레이어를 이미 쳤다 */
  met: boolean
  /** 갈라져 나온 작은 바퀴 */
  halves: EntityRef[]
}

/** 추의 흔들림(1막)과 종판(2막). 추의 자리는 `hang`에서 `along`으로 `out` m 나간 곳이다 */
export interface TongueState {
  stage: 'still' | 'windup' | 'sweep' | 'withdraw'
  /** 이 단계에서 흐른 세계 틱과 단계의 길이 */
  tick: number
  ticks: number
  /** 추가 매달린 종의 아가리와 종이 보는 쪽 */
  hang: { x: number; z: number }
  south: number
  /** 몸이 놓인 띠와 아가리에서 나간 거리, 이 단계가 시작할 때의 거리 */
  along: number
  out: number
  from: number
  /** 예고하거나 쓸고 있는 띠의 방향(아가리에서 바깥으로)과, 끝에서 돌아오는 길인가 */
  lane: number
  back: boolean
  hazard: EntityRef | null
  /** 이번 쓸기가 플레이어에게 닿았는가. 한 번만 묻는다 */
  met: 'none' | 'hit' | 'missed'
  /** 이어서 칠 둘째 방향이 남았는가 */
  chain: boolean
  /** 이번에 멈춘 동안 추를 찍는가 */
  slams: boolean
  /** 종판의 열기 0~1,000. 배치의 순서다. 1막에는 비어 있다 */
  plates: number[]
  /** 막이 바뀔 때 저절로 달궈지는 종판 */
  hint: { index: number; left: number } | null
  /** 식히러 온 적. `spent`면 이미 식혔거나 맞아서 플레이어를 쫓는다. `until`은 그만두는 시계다 */
  coolers: { target: EntityRef; spent: boolean; until: number }[]
  waves: number
  /** 다음 파도와 다음 진자의 시계(`clock`) */
  waveAt: number
  swingAt: number
}

/** 바람과 멎음의 순환. `lead`는 첫 바람이나 그로기 뒤의 바람을 기다리는 동안이다 */
export interface BellowsState {
  stage: 'lead' | 'blow' | 'still'
  /** 이 구간에서 흐른 세계 틱과 구간의 길이 */
  tick: number
  ticks: number
  /** 주둥이가 보는 방향 */
  facing: number
  /** 예고하고 있는 찬바람 */
  blast: EntityRef | null
  /** 2막에 부른 비틀쇠 */
  helpers: EntityRef[]
  /** 2막에 분 바람의 수. 2막의 첫 바람 전에는 없다 */
  winds?: number
  /** 잇달아 맞은 돌풍과 앞으로 쉴 돌풍의 수. 돌풍을 맞기 전에는 없다 */
  gusts?: { streak: number; rests: number }
  /** 모루마다 번진 열(0 식음, 1 흑열, 2 적열, 3 황열)과, 한 단 식기까지의 틱. 배치의 순서다 */
  anvils: { heat: 0 | 1 | 2 | 3; left: number }[]
}
