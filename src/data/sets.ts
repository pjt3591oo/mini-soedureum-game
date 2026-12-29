// 벌 여섯(02의 12.7절). 직업마다 하나와 누구나 쓰는 둘이고 부위 넷으로 이룬다. 이름과 글귀는 화면의 문자열에 있다.
// 벌 장비는 담금강이고 접사가 셋이다. 이름쇠와 달리 고유 효과가 장비 하나가 아니라 갖춘 수(둘, 넷)에서 나온다.
import type { GearSlotId, SetId, SetPieceId } from '../shared/growthIds.ts'
import type { JobId } from '../shared/jobs.ts'
import type { DropSource } from './drops.ts'

export interface SetDef {
  /** 있으면 그 직업일 때만 효과가 듣는다. 접사와 기본값은 누구에게나 듣는다 */
  job?: JobId
  slots: readonly [GearSlotId, GearSlotId, GearSlotId, GearSlotId]
}

/** 부위마다 셋씩이다. 직업의 벌 넷에 함께 쓰는 벌 둘을 늘 곁들일 수 있다 */
export const SETS: Readonly<Record<SetId, SetDef>> = {
  /** 두 번 담근 벌 */
  'set.twiceQuenched': {
    job: 'job.quencher',
    slots: ['slot.head', 'slot.apron', 'slot.boots', 'slot.belt'],
  },
  /** 산 불씨의 벌 */
  'set.liveEmber': {
    job: 'job.bellows',
    slots: ['slot.head', 'slot.tongGloves', 'slot.hood', 'slot.seal'],
  },
  /** 긴 사슬의 벌 */
  'set.longChain': {
    job: 'job.chain',
    slots: ['slot.apron', 'slot.tongGloves', 'slot.boots', 'slot.belt'],
  },
  /** 지나온 날의 벌 */
  'set.pastEdge': {
    job: 'job.edge',
    slots: ['slot.head', 'slot.hood', 'slot.boots', 'slot.nameTag'],
  },
  /** 백 번 울린 벌 */
  'set.hundredRings': { slots: ['slot.hood', 'slot.belt', 'slot.seal', 'slot.nameTag'] },
  /** 버티는 모루의 벌 */
  'set.standingAnvil': { slots: ['slot.apron', 'slot.tongGloves', 'slot.seal', 'slot.nameTag'] },
}
/** 화면과 뽑기의 차례다 */
export const SET_IDS = Object.keys(SETS) as SetId[]
export const pieceOf = (set: SetId, slot: GearSlotId): SetPieceId => `${set}/${slot}`
/** 부위까지 스물넷 */
export const SET_PIECES = SET_IDS.flatMap((set) =>
  SETS[set].slots.map((slot) => ({ id: pieceOf(set, slot), set, slot })),
)

/** 효과의 수. 모두 `[가설]`이다. `power`는 W의 배수, 시간은 플레이어 틱, 거리는 m다 */
export const SET = {
  twiceQuenched: {
    /** 둘. 담금을 꽂은 자리에 끓는 웅덩이가 남는다 */
    pool: { radius: 3, ticks: 180, everyTicks: 30, power: 0.35, most: 3 },
    /** 넷. 담금마다 식힌 힘이 차고, 고유 스킬이 닿을 때 하나씩 터진다 */
    again: { charges: 3, radius: 5, power: 1.8, everyTicks: 20 },
  },
  liveEmber: {
    /** 둘. 불붙은 적이 죽으면 불이 옮아 붙는다 */
    spread: { reach: 6, ticks: 180, perTick: 3 },
    /** 넷. 불덩이가 불담이나 불비 위에서 터지면 그 자리가 통째로 터진다 */
    kindle: { power: 2, width: 4, everyTicks: 60 },
  },
  longChain: {
    /** 둘. 굳거나 묶인 적이 죽으면 곁의 적이 이어 묶인다 */
    pass: { reach: 5, ticks: 70, perTick: 2 },
    /** 넷. 추 끌기와 쇠그물 뒤에 빈 사슬이 몸을 돈다 */
    ghost: { count: 6, firstTicks: 14, everyTicks: 10, radius: 4.8, power: 0.4 },
  },
  pastEdge: {
    /** 둘. 치명타로 죽인 적에게서 날 하나가 튄다 */
    shard: { reach: 6, power: 0.7, perTick: 3 },
    /** 넷. 베어 지나온 길이 남았다가 다른 고유 스킬에 한꺼번에 다시 벤다 */
    path: { most: 3, ticks: 420, gapTicks: 6, width: 2.4, power: 1.3 },
  },
  hundredRings: {
    /** 둘. 처치를 모아 불똥이 튄다 */
    sparks: { kills: 15, count: 6, reach: 9, power: 0.7, everyTicks: 30 },
    /** 넷. 고유 스킬이 닿아도 튀고, 맞은 적에게서 한 번 더 튄다 */
    bounce: { reach: 5, delayTicks: 8, power: 0.5 },
  },
  standingAnvil: {
    /** 둘. 크게 맞으면 둘레를 밀쳐 내고 방벽을 두른다 */
    guard: { hurt: 0.1, barrier: 0.12, radius: 5, power: 0.8, push: 3, everyTicks: 420 },
    /** 넷. 방벽이 있는 동안 강공격이 둘레를 울리고, 고유 스킬이 방벽을 다시 세운다 */
    ring: { radius: 5.5, power: 1, everyTicks: 30 },
    renew: { barrier: 0.06, everyTicks: 240 },
  },
} as const

// ── 나오는 곳. 천분율이다 ──

/** 이야기에서는 도편수 둘을 꺾은 뒤부터 나온다 */
export const SET_FROM_BEATEN = 2
export type SetSource = DropSource | 'foreman' | 'delve'
export const SET_CHANCE: Readonly<Record<SetSource, number>> = {
  common: 0,
  elite: 8,
  chest: 40,
  foreman: 600,
  delve: 120,
}
/** 되울림. 정예는 단계마다 수가 늘어나므로 하나의 확률을 `ELITE_LESS`씩 던다. 한 단계에 넷쯤으로 맞춘다 */
export const SET_CHANCE_ECHO: Readonly<Record<SetSource, number>> = {
  common: 0,
  elite: 6,
  chest: 40,
  foreman: 300,
  delve: 250,
}
const ELITE_LESS = 0.35
export const setChance = (source: SetSource, tier: number): number =>
  tier === 0
    ? SET_CHANCE[source]
    : SET_CHANCE_ECHO[source] - (source === 'elite' ? ELITE_LESS * tier : 0)
