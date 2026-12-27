// 바닥 없는 거푸집의 수(02의 8.7절, 03의 17절). 모두 [가설]이다. 시간은 틱, 거리는 m, `power`는 W의 배수다.
import type { BlessingId } from '../shared/goals.ts'

/** 엔딩을 막 본 캐릭터가 덕을 쌓을 틈. 첫 세 층의 세기에서 뺀다 */
const EASE: readonly { level: number; tier: number; fewer: number }[] = [
  { level: 3, tier: 1, fewer: 5 },
  { level: 2, tier: 1, fewer: 3 },
  { level: 1, tier: 1, fewer: 2 },
]

export const ENDLESS = {
  /** 끝 방 앞의 방 */
  rooms: 2,
  /** 되울림의 세기는 두 층마다 한 단계씩 오르고 10에서 멈춘다. 레벨은 끝없이 오른다. 첫 세 층은 `ease`만큼 낮다 */
  level: (floor: number): number => 10 + floor - (EASE[floor - 1]?.level ?? 0),
  tier: (floor: number): number =>
    Math.min(Math.ceil(floor / 2), 10) - (EASE[floor - 1]?.tier ?? 0),
  /** 첫 세 층에서 물결마다 덜 나오는 수 */
  fewer: (floor: number): number => EASE[floor - 1]?.fewer ?? 0,
  waves: [17, 15] as const,
  /** 끝 방의 정예 떼 */
  end: { waves: [20, 16] as const, elites: 2, eliteEvery: 4, elitesMost: 6 },
  /** 두 층마다 물결이 하나씩 는다. `mostMore`까지다 */
  moreEvery: 2,
  mostMore: 14,
  /** 이 층마다 보스와 상자 */
  bossEvery: 5,
  /** 내려갈 때 차는 생명의 비율과 못물병 */
  rest: { health: 0.25, flask: 1 },
  /** 층을 깰 때마다. 등급은 xpOf, scrapOf의 것이다 */
  pay: { xpGrade: 8, scrapGrade: 10, scales: 2 },
  /** 다섯 층마다의 상자. 이름쇠 하나는 반드시, 벌의 부위는 이 확률(%)로. 열 층마다는 반드시다 */
  chest: { gear: 4, cores: 1, regional: 3, setChance: 40, setEvery: 10, tickets: 1 },
} as const

/** 덕의 수. `more`는 두 번째부터 겹마다 `power`에 더한다. `most`는 겹의 상한이다 */
export const BLESSING = {
  groundSplit: { most: 4, power: 0.7, more: 0.35, length: 8, width: 2.4, every: 45 },
  /** 덕이 낸 피해(`field`)로 죽은 적은 세지 않아 스스로 이어지지 않는다 */
  corpseBlast: { most: 4, power: 0.8, more: 0.4, radius: 3, kills: 4, perTick: 2 },
  leapingSpark: { most: 4, power: 0.5, more: 0.2, reach: 7, count: 3, every: 20 },
  hotStep: { most: 4, power: 0.9, more: 0.45, radius: 2.8, delay: 30 },
  wideQuench: { most: 3, power: 1, more: 0.5, radius: 7.5, delay: 12 },
  skillEcho: { most: 4, power: 0.8, more: 0.4, radius: 5, delay: 24, every: 60 },
  orbitShards: { most: 4, power: 0.3, more: 0.15, radius: 3.4, every: 40 },
  thornPlate: { most: 4, power: 1, more: 0.5, radius: 4, every: 60 },
  dodgeStorm: { most: 3, power: 1.2, more: 0.6, reach: 9, count: 5 },
  ironRain: {
    most: 4,
    power: 0.9,
    more: 0.4,
    reach: 10,
    radius: 2,
    count: 6,
    kills: 25,
    every: 60,
  },
  /** 생명이 이 비율 아래면 끝낸다. 정예는 `elite`, 보스는 듣지 않는다 */
  finalBlow: { most: 3, share: 0.15, more: 0.06, elite: 0.5 },
  coldBreath: { most: 3, radius: 6, ticks: 40, more: 15, every: 300 },
  splitEdge: { most: 4, power: 0.4, more: 0.2, reach: 5, perTick: 2 },
  boilingFlask: { most: 3, power: 1.6, more: 0.8, radius: 6.5 },
  lastCoal: { most: 2, health: 0.4, steady: 90 },
  heavyHand: { most: 8, power: 0.12 },
  thickHide: { most: 6, health: 0.12, armor: 12 },
  /** 처치마다의 생명 */
  warmBlood: { most: 4, heal: 1.2 },
  quickHands: { most: 4, cooldown: 0.07 },
  lightFeet: { most: 3, moveSpeed: 0.05, attackSpeed: 0.05 },
  sharpEye: { most: 5, crit: 0.05, critDamage: 0.1 },
} as const

/** 겹의 상한 */
export const mostOf = (id: BlessingId): number =>
  BLESSING[id.slice('blessing.'.length) as keyof typeof BLESSING].most
/** 겹마다 더한 세기 */
export const powerAt = ({ power, more }: { power: number; more: number }, stack: number): number =>
  power + more * (stack - 1)
