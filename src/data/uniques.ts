// 이름쇠 37(spec/growth.md의 2.4절, 02의 12.5절). 부위, 직업, 얻는 곳, 고유 효과의 수. 이름과 글귀는 화면의 문자열에 있다.
import type { GearSlotId, UniqueId } from '../shared/growthIds.ts'
import type { BossId, ForemanId, HeadId } from '../shared/ids.ts'
import type { JobId } from '../shared/jobs.ts'
import { isSideBoss } from './bosses.ts'

export interface UniqueDef {
  slot: GearSlotId
  /** 메머리에만 있다 */
  head?: HeadId
  /** 있으면 그를 처음 꺾을 때 반드시 나오고, 그 전에는 다른 데서 나오지 않는다 */
  foreman?: ForemanId
  /** 있으면 그 직업이 끼었을 때만 고유 효과가 듣는다. 접사와 기본값은 누구에게나 듣는다 */
  job?: JobId
}

export const UNIQUES: Readonly<Record<UniqueId, UniqueDef>> = {
  'unique.ninthStroke': { slot: 'slot.head', head: 'head.broad' },
  'unique.needleTip': { slot: 'slot.head', head: 'head.pick' },
  'unique.twinEcho': { slot: 'slot.head', head: 'head.twin' },
  'unique.sootApron': { slot: 'slot.apron' },
  'unique.steadyHands': { slot: 'slot.tongGloves' },
  'unique.deafHood': { slot: 'slot.hood' },
  'unique.motherVeil': { slot: 'slot.hood', foreman: 'boss.charMother' },
  'unique.ashSoles': { slot: 'slot.boots' },
  'unique.bellowsSoles': { slot: 'slot.boots', foreman: 'boss.greatBellows' },
  'unique.sevenPouches': { slot: 'slot.belt' },
  'unique.ladleBuckle': { slot: 'slot.belt', foreman: 'boss.cauldronKeeper' },
  'unique.brokenSeal': { slot: 'slot.seal' },
  'unique.blankTag': { slot: 'slot.nameTag' },
  // 싸움을 바꾸는 스물넷
  'unique.craterHead': { slot: 'slot.head', head: 'head.broad', job: 'job.quencher' },
  'unique.lingeringSteam': { slot: 'slot.hood', job: 'job.quencher' },
  'unique.chainQuench': { slot: 'slot.tongGloves', job: 'job.quencher' },
  'unique.endlessForge': { slot: 'slot.apron', job: 'job.quencher' },
  'unique.anvilSeal': { slot: 'slot.seal', job: 'job.quencher' },
  'unique.threeMouths': { slot: 'slot.head', head: 'head.pick', job: 'job.bellows' },
  'unique.splitCoal': { slot: 'slot.belt', job: 'job.bellows' },
  'unique.walkingWall': { slot: 'slot.boots', job: 'job.bellows' },
  'unique.rainFollower': { slot: 'slot.hood', job: 'job.bellows' },
  'unique.deepLung': { slot: 'slot.seal', job: 'job.bellows' },
  'unique.twinWeights': { slot: 'slot.head', head: 'head.twin', job: 'job.chain' },
  'unique.roamingChain': { slot: 'slot.belt', job: 'job.chain' },
  'unique.gatheredForce': { slot: 'slot.tongGloves', job: 'job.chain' },
  'unique.nailedNet': { slot: 'slot.apron', job: 'job.chain' },
  'unique.ironStep': { slot: 'slot.boots', job: 'job.chain' },
  'unique.mirrorEdge': { slot: 'slot.head', head: 'head.pick', job: 'job.edge' },
  'unique.thinCrack': { slot: 'slot.tongGloves', job: 'job.edge' },
  'unique.splitReturn': { slot: 'slot.belt', job: 'job.edge' },
  'unique.lastForge': { slot: 'slot.seal', job: 'job.edge' },
  'unique.nightSoles': { slot: 'slot.boots', job: 'job.edge' },
  'unique.bellHood': { slot: 'slot.hood' },
  'unique.scrapEater': { slot: 'slot.apron' },
  'unique.oldName': { slot: 'slot.nameTag' },
  'unique.fourthRing': { slot: 'slot.seal' },
}
/** 화면과 뽑기의 차례다 */
export const UNIQUE_IDS = Object.keys(UNIQUES) as UniqueId[]

/** 고유 효과의 수. 비율은 0.1이 10%, 시간은 플레이어 틱, 거리는 m, 열기는 0.1 단위다 */
export const UNIQUE = {
  ninthStroke: { swings: 9, heavyMore: 0.6, forgetTicks: 600 },
  needleTip: { stacks: 1 },
  twinEcho: { delayTicks: 12, power: 0.4 },
  sootApron: { barrier: 0.08, ticks: 300 },
  steadyHands: { taken: 0.25 },
  deafHood: { boilMore: 0.3 },
  motherVeil: { burningMore: 0.1 },
  ashSoles: { radius: 2, ticks: 120, everyTicks: 420 },
  bellowsSoles: { everyTicks: 300 },
  sevenPouches: { cooldownMul: 0.5, more: 2 },
  brokenSeal: { heatLess: 50, cooldownMore: 0.1 },
  blankTag: { ticks: 60 },
  // ── 담금장이 ──
  /** 작은 내리침 셋. 하나마다 `everyTicks` 뒤에, `away` 떨어진 자리에 */
  craterHead: { count: 3, power: 0.45, radius: 2.2, away: 3.2, firstTicks: 8, everyTicks: 6 },
  lingeringSteam: { ticks: 180, everyTicks: 30, power: 0.35 },
  /** 이어 담그는 폭발. 앞 자리에서 `reach` 안의 담글 수 있는 적으로 간다 */
  chainQuench: { power: 0.6, most: 3, reach: 8, delayTicks: 8 },
  endlessForge: { ticks: 18, most: 480 },
  anvilSeal: { length: 6, width: 2.4, power: 0.8, everyTicks: 120 },
  // ── 풀무잡이 ──
  threeMouths: { degrees: 24, power: 0.45 },
  /** 작은 덩이는 적을 넘어 `reach`에 떨어져 터진다 */
  splitCoal: { count: 4, power: 0.4, reach: 3.2, radius: 1.8 },
  /** m/s */
  walkingWall: { speed: 2.5 },
  rainFollower: { speed: 6, cooldownLess: 0.25 },
  /** `heatFrom`은 달군 형의 값을 내기 전의 열기로 본다 */
  deepLung: { heatFrom: 750, heatCost: 200, more: 0.4 },
  // ── 사슬꾼 ──
  twinWeights: { power: 0.5 },
  roamingChain: { move: 0.3, ticks: 15, most: 180 },
  gatheredForce: { each: 0.15, stacks: 10, ticks: 300 },
  nailedNet: { power: 0.4, everyTicks: 30 },
  ironStep: { radius: 3, power: 1, everyTicks: 90 },
  // ── 날벼림이 ──
  /** 한꺼번에 뒤따를 수 있는 그림자 날은 `most`까지다 */
  mirrorEdge: { delayTicks: 18, power: 0.35, most: 48 },
  thinCrack: { ticks: 360, power: 1.2, radius: 2 },
  splitReturn: { degrees: 18, power: 0.4 },
  lastForge: { ticks: 30 },
  nightSoles: { ticks: 120 },
  // ── 함께 ──
  bellHood: { radius: 7, power: 1.5 },
  scrapEater: { kills: 5, heal: 0.02 },
  oldName: { ticks: 600, power: 0.2, move: 0.1 },
  fourthRing: { casts: 4 },
} as const

/**
 * 되울림에서 도편수마다 주는 묶음. 하나는 반드시 준다. 직업의 것이 도편수마다 하나나 둘씩 있어 누구를 꺾어도
 * 제 직업에 맞는 것이 나온다. 종의 혀는 정한 것이 없고 어느 것이든 준다
 */
export const FOREMAN_UNIQUES: Readonly<Record<ForemanId, readonly UniqueId[]>> = {
  'boss.charMother': [
    ...(['unique.motherVeil', 'unique.twinEcho', 'unique.sootApron', 'unique.ashSoles'] as const),
    ...(['unique.craterHead', 'unique.endlessForge', 'unique.splitCoal'] as const),
    ...(['unique.rainFollower', 'unique.nailedNet', 'unique.thinCrack'] as const),
    ...(['unique.nightSoles', 'unique.scrapEater'] as const),
  ],
  'boss.cauldronKeeper': [
    ...(['unique.ladleBuckle', 'unique.ninthStroke', 'unique.steadyHands'] as const),
    ...(['unique.sevenPouches', 'unique.brokenSeal', 'unique.lingeringSteam'] as const),
    ...(['unique.chainQuench', 'unique.threeMouths', 'unique.twinWeights'] as const),
    ...(['unique.gatheredForce', 'unique.mirrorEdge', 'unique.fourthRing'] as const),
  ],
  'boss.greatBellows': [
    ...(['unique.bellowsSoles', 'unique.needleTip', 'unique.deafHood', 'unique.blankTag'] as const),
    ...(['unique.anvilSeal', 'unique.walkingWall', 'unique.deepLung'] as const),
    ...(['unique.roamingChain', 'unique.ironStep', 'unique.splitReturn'] as const),
    ...(['unique.lastForge', 'unique.bellHood', 'unique.oldName'] as const),
  ],
}
/** 그가 줄 수 있는 이름쇠. 모루등과 굴림바퀴와 옛 종지기도 정한 것이 없다 */
export const uniquesOfBoss = (boss: BossId): readonly UniqueId[] =>
  boss === 'boss.bellTongue' || isSideBoss(boss) ? UNIQUE_IDS : FOREMAN_UNIQUES[boss]
