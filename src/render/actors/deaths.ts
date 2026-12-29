// 적마다 다르게 죽는 모습(04의 12.3절, 05의 11.6절). 무엇으로 만든 몸인가와 어떻게 무너지는가의 표다.
// 움직임은 character.glsl의 `wayOf`가 하고, 여기서는 파트마다 그 번호를 고른다. 피와 살점은 없다. 모두 쇠, 흙, 숯, 얼음, 천, 나무다.
import type { BossId, EnemyId } from '../../shared/ids.ts'
import type { ShapeId } from '../build/partMesh.ts'
import type { ParticleBurst } from '../types.ts'

/** 셰이더(character.glsl)와 같은 번호 */
export const WAY = {
  /** 쇳덩이가 튀어 구른다 */
  scrap: 0,
  /** 떨어져 나온 방패와 외피판 */
  plate: 1,
  /** 진흙이 퍼져 땅에 납작하게 붙는다 */
  mud: 2,
  /** 제자리에서 바스러져 내린다 */
  char: 3,
  /** 얼음이 깨져 높이 튀고 잘게 부서진다 */
  ice: 4,
  /** 천이 찢겨 바람에 날리다 가라앉는다 */
  cloth: 5,
  /** 연장과 장작. 쪼개지지 않고 통째로 떨어져 눕는다 */
  whole: 6,
  /** 껍데기가 위로 튀어 뒤집힌다 */
  shell: 7,
  /** 부풀었다가 둘레로 쏟아진다 */
  spill: 8,
  /** 통째로 쓰러져 누운 뒤에 갈라진다 */
  frame: 9,
} as const
export type Way = (typeof WAY)[keyof typeof WAY]

/** 몸이 갈라진 뒤에 다 지워지기까지(초). 셰이더의 `wayOf`와 같다 */
export const WAY_SECONDS: Record<Way, number> = {
  [WAY.scrap]: 1.1,
  [WAY.plate]: 1.8,
  [WAY.mud]: 1.2,
  [WAY.char]: 1.3,
  [WAY.ice]: 1.2,
  [WAY.cloth]: 1.5,
  [WAY.whole]: 1.6,
  [WAY.shell]: 1.35,
  [WAY.spill]: 1.25,
  [WAY.frame]: 1.1,
}

/** 부서질 때 튀는 것의 재료. 소리(audio/breakSounds.ts)도 같은 여섯으로 갈린다 */
export type Stuff = 'iron' | 'char' | 'mud' | 'ice' | 'cloth' | 'wood'
export const STUFF_BITS: Record<Stuff, { kind: ParticleBurst['kind']; count: number }> = {
  iron: { kind: 'rustChip', count: 12 },
  char: { kind: 'charBit', count: 20 },
  mud: { kind: 'mudClod', count: 18 },
  ice: { kind: 'iceShard', count: 20 },
  cloth: { kind: 'rag', count: 10 },
  wood: { kind: 'splinter', count: 16 },
}

export interface Death {
  stuff: Stuff
  way: Way
  /** 몸과 다르게 무너지는 파트 */
  parts?: Partial<Record<ShapeId, Way>>
  /** 갈라지기 전에 통째로 쓰러지는 초. 부푸는 몸(`spill`)이면 부푸는 초다 */
  lead?: number
  /** 쓰러진 몸이 땅을 치는 먼지의 크기. 없으면 치지 않는다 */
  thud?: number
}

const IRON: Death = { stuff: 'iron', way: WAY.scrap }
/** 보스는 쓰러지는 자세(rigs의 `fallTicks`)를 따로 가진다 */
export const DEATHS: Record<EnemyId | BossId, Death> = {
  'enemy.shambler': IRON,
  // 뚜껑은 이미 통째로 떨어져 나갔거나 여기서 함께 튄다
  'enemy.lidbearer': { ...IRON, way: WAY.frame, lead: 0.34, thud: 1 },
  'enemy.lunger': IRON,
  'enemy.needler': { ...IRON, way: WAY.shell },
  'enemy.sootMoths': { stuff: 'char', way: WAY.char },
  'enemy.lump': { ...IRON, way: WAY.frame, lead: 0.55, thud: 1.7 },
  // 제 사건으로 터진다. 몸은 껍데기가 되어 튄다
  'enemy.sparker': { stuff: 'char', way: WAY.shell },
  'enemy.kindler': { stuff: 'char', way: WAY.char },
  // 독의 사금파리는 얼음처럼 튀되 불씨가 없다
  'enemy.ashUrn': { ...IRON, way: WAY.ice },
  'enemy.ironCart': { ...IRON, way: WAY.shell },
  'enemy.scrapThief': { ...IRON, stuff: 'cloth', parts: { thiefSack: WAY.cloth } },
  'enemy.wheelet': { ...IRON, way: WAY.frame, lead: 0.4, thud: 0.8 },
  'enemy.mudHopper': { stuff: 'mud', way: WAY.mud },
  'enemy.gaffer': {
    ...{ stuff: 'mud', way: WAY.mud },
    parts: { gafferHat: WAY.cloth, gaffPole: WAY.whole },
  },
  'enemy.charHound': { stuff: 'char', way: WAY.char },
  'enemy.logThrower': {
    ...{ stuff: 'wood', way: WAY.frame, lead: 0.36, thud: 1 },
    parts: { logPack: WAY.whole, logHeld: WAY.whole },
  },
  'enemy.slagCrab': { ...IRON, way: WAY.shell },
  'enemy.spewer': { stuff: 'mud', way: WAY.spill, lead: 0.2 },
  'enemy.frostBell': { stuff: 'ice', way: WAY.ice },
  'enemy.galeKite': {
    ...{ stuff: 'cloth', way: WAY.cloth },
    parts: { kiteSpine: WAY.whole },
  },
  'enemy.castGuard': {
    ...{ ...IRON, way: WAY.frame, lead: 0.42, thud: 1.1 },
    parts: { guardSpear: WAY.whole },
  },
  'enemy.sledger': {
    ...{ ...IRON, way: WAY.frame, lead: 0.62, thud: 1.9 },
    parts: { sledgeMaul: WAY.whole },
  },
  // 진흙 몸이 퍼지고 물갈퀴 손만 통째로 남는다
  'enemy.mireLurker': {
    ...{ stuff: 'mud', way: WAY.mud },
    parts: { lurkerHand: WAY.whole },
  },
  // 베인 나무처럼 통째로 넘어간 뒤 쪼개지고, 뿌리는 재로 바스러진다
  'enemy.stumpling': {
    ...{ stuff: 'wood', way: WAY.frame, lead: 0.55, thud: 1.6 },
    parts: { stumpRoot: WAY.char },
  },
  // 부풀었다가 기름을 쏟는다. 자국은 장판이 그린다
  'enemy.oilLeech': { stuff: 'mud', way: WAY.spill, lead: 0.16 },
  // 고드름이 먼저 높이 튀고 언 몸은 껍데기처럼 뒤집힌다
  'enemy.icicleBack': { stuff: 'ice', way: WAY.ice, parts: { rimeHump: WAY.shell } },
  // 매달던 것이 끊긴 듯 갈고리와 도르래가 통째로 떨어진다
  'enemy.craneHook': {
    ...IRON,
    parts: { craneBill: WAY.whole, craneBlock: WAY.whole },
  },
  // 도가니가 사금파리로 깨지고 쇠줄 꼬리만 남는다
  'enemy.crucibleRat': {
    ...{ stuff: 'char', way: WAY.char },
    parts: { ratPot: WAY.ice, ratTail: WAY.whole },
  },
  // 외투가 허물어지듯 주저앉고 장대와 등은 통째로 넘어진다
  'enemy.lampBearer': {
    ...{ stuff: 'cloth', way: WAY.frame, lead: 0.4, thud: 0.9 },
    parts: {
      lampPole: WAY.whole,
      bearerLamp: WAY.whole,
      bearerHat: WAY.cloth,
      bearerSkirt: WAY.cloth,
    },
  },
  // 손목에서 꺾여 넘어간 뒤 마디마디 갈라진다
  'enemy.wallHand': {
    ...IRON,
    way: WAY.frame,
    lead: 0.5,
    thud: 1.5,
    parts: { handRoot: WAY.char },
  },
  // 누더기가 그을음으로 흩어지고 솔만 구른다
  'enemy.sootSweep': {
    ...{ stuff: 'char', way: WAY.char },
    parts: { sweepBody: WAY.cloth, sweepTails: WAY.cloth, sweepBrush: WAY.whole },
  },
  // 옷이 진흙으로 퍼지고 그물과 두건은 펄럭이며 내려앉는다
  'enemy.netCaster': {
    ...{ stuff: 'mud', way: WAY.mud },
    parts: {
      ...{ casterHood: WAY.cloth, netTrail: WAY.cloth, netRoll: WAY.whole },
      ...{ netSpread: WAY.cloth },
    },
  },
  // 옆으로 넘어간 뒤 가지가 바스러지고 뿔만 통째로 남는다
  'enemy.branchHorn': {
    ...{ stuff: 'wood', way: WAY.frame, lead: 0.42, thud: 1.2 },
    parts: { hornCrown: WAY.whole, hornShank: WAY.char, hornTail: WAY.char },
  },
  // 딱지가 뒤집혀 튀고 공은 덩이로 부서져 구른다
  'enemy.slagRoller': { ...IRON, way: WAY.shell, parts: { slagBall: WAY.scrap } },
  // 다리가 고드름처럼 부러져 튄다
  'enemy.rimeStilt': { stuff: 'ice', way: WAY.ice },
  // 두 쪽이 경첩에서 떨어져 저마다 눕는다
  'enemy.moldMaw': {
    ...IRON,
    parts: { moldRight: WAY.plate, moldLeft: WAY.plate, moldChain: WAY.whole },
  },
  // 천은 찢겨 날리고 막대만 떨어진다
  'enemy.sootSheet': {
    ...{ stuff: 'cloth', way: WAY.cloth },
    parts: { sheetPole: WAY.whole, sheetHem: WAY.char },
  },
  // 숯이 된 위는 바스러지고 재 자락은 날려 가라앉는다
  'boss.charMother': {
    ...IRON,
    parts: {
      ...{ charSkirt: WAY.char, charWaist: WAY.char, charHead: WAY.char, charShred: WAY.char },
      ...{ charVeil: WAY.cloth, charHem: WAY.cloth, charMantle: WAY.cloth },
      ...{ charTrain: WAY.cloth, charTail: WAY.cloth, charCrown: WAY.whole },
    },
  },
  // 솥은 깨지지 않고 구른다
  'boss.cauldronKeeper': {
    ...IRON,
    parts: {
      ...{ keeperPot: WAY.whole, keeperLadle: WAY.whole, keeperTackle: WAY.whole },
      keeperApron: WAY.cloth,
    },
  },
  'boss.greatBellows': IRON,
  'boss.bellTongue': IRON,
  // 몸은 덩이로 부서지고 모루는 깨지지 않은 채 떨어져 눕는다
  'boss.anvilBack': {
    ...IRON,
    parts: { anvilBlock: WAY.whole, anvilTether: WAY.whole, anvilTail: WAY.whole },
  },
  // 테가 여덟 조각으로 벌어져 저마다 눕고, 꿰였던 몸만 부서진다
  'boss.millWheel': {
    ...IRON,
    parts: {
      ...{ millRim: WAY.whole, millRimSplit: WAY.whole, millRimClad: WAY.whole },
      ...{ millHub: WAY.whole, millDrag: WAY.cloth },
    },
  },
  // 종 셋과 추는 깨지지 않고 구르고, 자락은 찢겨 날린다
  'boss.oldRinger': {
    ...IRON,
    parts: {
      ...{ ringerBell: WAY.whole, ringerClapper: WAY.whole, ringerMallet: WAY.whole },
      ringerHem: WAY.cloth,
    },
  },
}

/** 부서지는 덩이를 나누는 법. 없으면 고른 격자다 */
export const CHUNK_CUTS: Partial<Record<ShapeId, 'whole' | 'solids' | number>> = {
  gaffPole: 'whole',
  logHeld: 'whole',
  guardSpear: 'whole',
  sledgeMaul: 'whole',
  kiteSpine: 'whole',
  // 지게의 장작이 낱개로 쏟아진다
  logPack: 'solids',
  hopperBody: 0.36,
  gafferCoat: 0.36,
  spewBelly: 0.36,
  crabShell: 0.4,
  crabClaw: 0.36,
  kiteWing: 0.36,
  kiteWingL: 0.36,
  cartBox: 0.42,
  ratTail: 'whole',
  craneBill: 'whole',
  craneBlock: 'whole',
  lurkerHand: 'whole',
  lurkerBack: 0.4,
  stumpTrunk: 0.4,
  rimeHump: 0.4,
  lampPole: 'whole',
  bearerLamp: 'whole',
  sweepBrush: 'whole',
  charCrown: 0.5,
  keeperPot: 'whole',
  keeperLadle: 'whole',
  keeperTackle: 'whole',
  ringerBell: 'whole',
  ringerClapper: 'whole',
  ringerMallet: 'whole',
  handPalm: 0.4,
  ringerCoat: 0.5,
  ringerHem: 0.5,
  ringerYoke: 0.6,
  casterBody: 0.36,
  netRoll: 'whole',
  hornCrown: 'whole',
  rollerShell: 0.4,
  slagBall: 0.4,
  moldRight: 0.5,
  moldLeft: 0.5,
  moldChain: 'whole',
  sheetPole: 'whole',
  anvilBlock: 'whole',
  anvilTether: 'whole',
  millRim: 'whole',
  millRimSplit: 'whole',
  millRimClad: 'whole',
  millHub: 'whole',
}

export const deathOf = (id: string): Death => DEATHS[id as EnemyId] ?? IRON

/** 한 번에 맞은 수가 만드는 무게 0~1. 하나면 0, 열여섯이면 1이다. 두 배가 될 때마다 같은 만큼 는다 */
export const crowdWeight = (hits: number): number => Math.min(Math.log2(Math.max(hits, 1)) / 4, 1)
