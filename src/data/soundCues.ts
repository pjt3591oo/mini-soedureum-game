// 소리 큐의 표(02의 15절). 만드는 법은 audio/synth, 울리는 때는 audio/cueMap이 정한다.
import type { HeadId, HeatBand, Medium, Tier } from '../shared/ids.ts'
import type { JobId } from '../shared/jobs.ts'
import type { Shape } from '../shared/types.ts'
import { BELL_NOTES } from './bellNotes.ts'
import { BOSS_ATTACKS, CHAR_MOTHER } from './bosses.ts'
import { ATTACKS } from './enemies.ts'
import { ECHO } from './places.ts'

/** D 단조 5음계의 약공격 음(Hz): D4 F4 G4 A4 C5 D5. 강공격은 두 옥타브 아래다 */
export const HIT_NOTES = [293.66, 349.23, 392, 440, 523.25, 587.33] as const
/** 이 틱 동안 적중이 없으면 첫 음으로 돌아간다 */
export const NOTE_RESET_TICKS = 90

/** 위험 > 내 타격과 담금 > 적 > 환경(06의 15.3절) */
export const CUE_PRIORITIES = ['world', 'enemy', 'mine', 'danger'] as const
export type CuePriority = (typeof CUE_PRIORITIES)[number]

/** 음량을 따로 고르는 갈래(06의 15.1절) */
export const CUE_BUSES = ['sfx', 'ambience', 'music', 'ui'] as const
export type CueBus = (typeof CUE_BUSES)[number]

type Range = readonly [min: number, max: number]

export interface CueDef {
  priority: CuePriority
  /** 음계의 음이라 음높이를 흔들지 않는다 */
  tuned: boolean
  /** 멈출 때까지 돈다. `ms`는 한 바퀴의 길이다 */
  loop: boolean
  /** 아래 셋은 자동 검사의 범위다. 대역에는 에너지의 80% 이상이 든다 */
  ms: Range
  peakDb: Range
  bandHz: Range
  /** 울리는 동안 급하지 않은 다른 소리를 낮춘다 */
  duck: { db: number; holdMs: number } | null
  bus: CueBus
  /** 한꺼번에 울리는 수. 넘으면 오래된 것을 끊는다 */
  most: number
  /** 공간의 울림으로 보내는 양 0~1. 신호가 흐려지면 안 되는 것은 작다 */
  wet: number
  /** 미리 만들어 두는 벌의 수. 울릴 때마다 바로 앞과 다른 벌을 고른다. 신호의 뜻은 벌마다 같다 */
  takes: number
}

const cue = (
  priority: CuePriority,
  ms: Range,
  peakDb: Range,
  bandHz: Range,
  extra: Partial<Pick<CueDef, 'tuned' | 'loop' | 'duck' | 'bus' | 'most' | 'wet' | 'takes'>> = {},
): CueDef => ({
  ...{ priority, ms, peakDb, bandHz, tuned: false, loop: false, duck: null },
  ...{ bus: 'sfx', most: 3, wet: 0.12, takes: 1, ...extra },
})

const TUNED = { tuned: true }

export const SOUND_CUES = {
  'cue.lightHit': cue('mine', [180, 420], [-10, -5], [45, 7000], { ...TUNED, wet: 0.16 }),
  'cue.heavyHit': cue('mine', [600, 1400], [-6, -3], [40, 3500], {
    tuned: true,
    wet: 0.24,
    takes: 2,
    duck: { db: -4, holdMs: 120 },
  }),
  'cue.swoosh': cue('mine', [90, 300], [-20, -14], [90, 6000], { wet: 0.05, takes: 4 }),
  'cue.shieldBlock': cue('mine', [80, 320], [-10, -6], [60, 2500], { wet: 0.08, takes: 3 }),
  'cue.heatBandUp': cue('mine', [200, 500], [-16, -12], [70, 5000], { ...TUNED, wet: 0.14 }),
  'cue.boilStart': cue('danger', [350, 900], [-8, -5], [70, 7000], { ...TUNED, wet: 0.16 }),
  'cue.boilTighten': cue('danger', [1000, 1000], [-18, -10], [200, 5000], {
    loop: true,
    wet: 0.03,
  }),
  'cue.fizzle': cue('danger', [500, 1100], [-14, -8], [50, 4000], { wet: 0.15, takes: 2 }),
  'cue.quench': cue('mine', [700, 2200], [-5, -2], [40, 9000], {
    tuned: true,
    wet: 0.3,
    takes: 2,
    duck: { db: -10, holdMs: 450 },
  }),
  'cue.denied': cue('mine', [100, 260], [-14, -10], [80, 3000], { wet: 0.02 }),
  'cue.telegraph': cue('danger', [600, 1200], [-12, -7], [120, 3000], { wet: 0 }),
  'cue.perfectDodge': cue('mine', [300, 800], [-9, -6], [70, 6000], { ...TUNED, wet: 0.35 }),
  'cue.playerHurt': cue('danger', [200, 500], [-7, -4], [45, 3000], {
    wet: 0.06,
    takes: 3,
    duck: { db: -6, holdMs: 150 },
  }),
  'cue.lowHealth': cue('danger', [1000, 1000], [-20, -14], [40, 500], { loop: true, wet: 0 }),
  'cue.execute': cue('mine', [350, 900], [-7, -4], [45, 8000], { wet: 0.26, takes: 2 }),
  'cue.sloughFall': cue('enemy', [300, 1000], [-14, -9], [70, 6000], { wet: 0.18, takes: 4 }),
  'cue.heavyLanding': cue('enemy', [300, 1100], [-9, -5], [35, 2000], { wet: 0.22, takes: 3 }),
  'cue.ringPulse': cue('mine', [300, 1100], [-10, -5], [45, 5000], { ...TUNED, wet: 0.24 }),
  'cue.airBurst': cue('mine', [300, 900], [-9, -5], [40, 3500], { wet: 0.16, takes: 2 }),
  'cue.flask': cue('mine', [250, 650], [-14, -10], [100, 5000], { wet: 0.08, takes: 2 }),
  'cue.waveCall': cue('enemy', [400, 1300], [-10, -7], [50, 4000], { ...TUNED, wet: 0.35 }),
  'cue.offscreenAim': cue('danger', [300, 700], [-12, -8], [200, 6500], { wet: 0.02 }),
  'cue.plateBreak': cue('mine', [250, 1300], [-8, -3], [32, 6000], { wet: 0.22, takes: 2 }),
  'cue.mothWings': cue('enemy', [800, 1600], [-26, -20], [300, 5000], { loop: true, wet: 0.05 }),
  'cue.sparkSpray': cue('mine', [250, 650], [-12, -8], [40, 8000], { wet: 0.12, takes: 2 }),
  'cue.anvilParry': cue('mine', [400, 1100], [-6, -3], [40, 6000], {
    tuned: true,
    wet: 0.28,
    duck: { db: -4, holdMs: 120 },
  }),
  'cue.chainPull': cue('mine', [300, 1000], [-12, -7], [40, 5000], { wet: 0.12, takes: 2 }),
  'cue.fireBurn': cue('world', [2000, 4000], [-26, -18], [40, 3000], { loop: true, wet: 0.05 }),
  'cue.bellowsWind': cue('danger', [1000, 8000], [-14, -7], [32, 2500], { wet: 0.12 }),
  'cue.lootDrop': cue('world', [200, 1900], [-14, -8], [45, 5000], { ...TUNED, wet: 0.24 }),
  'cue.pickup': cue('world', [60, 260], [-20, -14], [100, 4000], { wet: 0.06, takes: 4 }),
  'cue.sideBellHum': cue('world', [3000, 6000], [-24, -16], [45, 1500], { loop: true, wet: 0.2 }),
  // 엔딩에서 아홉 음이 함께 운다
  'cue.sideBellRing': cue('mine', [2000, 5000], [-8, -4], [38, 4000], {
    tuned: true,
    most: 9,
    wet: 0.35,
  }),
  'cue.lampLight': cue('world', [80, 350], [-22, -16], [80, 3000], { most: 6, wet: 0.2 }),
  'cue.greatBellCry': cue('danger', [4000, 8000], [-5, -2], [26, 2500], {
    tuned: true,
    wet: 0.35,
    duck: { db: -8, holdMs: 1200 },
  }),
  'cue.levelUp': cue('mine', [400, 1500], [-12, -8], [40, 4000], { ...TUNED, wet: 0.28 }),
  'cue.uiTap': cue('mine', [30, 140], [-24, -18], [90, 4000], { bus: 'ui', wet: 0, takes: 3 }),
  'cue.ambience': cue('world', [6000, 18000], [-30, -20], [30, 4000], {
    loop: true,
    bus: 'ambience',
    wet: 0,
  }),
} as const satisfies Record<`cue.${string}`, CueDef>

export type CueId = keyof typeof SOUND_CUES

/** 미리 만들어 두는 파형 하나. 같은 값이면 언제나 같은 파형이다 */
export type CueVariant =
  | {
      cue: 'cue.lightHit'
      note: number
      band: HeatBand
      head: HeadId
      critical: boolean
      /** 같은 음을 되풀이해도 똑같이 들리지 않게 두는 벌 */
      take: number
    }
  | { cue: 'cue.heavyHit'; note: number; band: HeatBand }
  | { cue: 'cue.swoosh'; kind: SwooshKind }
  /** 담금장이가 아닌 세 직업이 때린 소리 */
  | BlowVariant
  | { cue: 'cue.shieldBlock'; broken: boolean }
  | { cue: 'cue.heatBandUp'; band: Exclude<HeatBand, 'black'> }
  | { cue: 'cue.quench'; stage: 1 | 2 | 3; medium: Medium; perfect: boolean }
  /** 열기 부족과 재사용 대기 / 잠김 / 빈 병 */
  | { cue: 'cue.denied'; reason: 'low' | 'locked' | 'empty' }
  /** 길이가 예고와 같아 소리가 끝나는 때가 맞는 때다 */
  | { cue: 'cue.telegraph'; ticks: number; shape: Shape['kind']; boss: boolean }
  | { cue: 'cue.playerHurt'; heavy: boolean }
  | { cue: 'cue.sloughFall'; medium: Medium }
  | { cue: 'cue.heavyLanding'; size: 'small' | 'large' }
  /** 새 적과 두 보스와 굴의 무거운 것들 */
  | { cue: 'cue.heavyLanding'; kind: WeightKind }
  /** 0은 처음 터진 고리, 1과 2는 달군 형의 뒤따르는 고리 */
  /** 울림쇠의 고리 순번, 또는 몰아치기의 쇳울림 */
  | { cue: 'cue.ringPulse'; ring: number | 'toll' }
  | { cue: 'cue.airBurst'; heated: boolean }
  | { cue: SkillCue; skill: SkillKind; heated: boolean }
  /** 못물병을 마심과 채움, 그리고 쓰는 물건 여덟 */
  | { cue: 'cue.flask'; kind: FlaskKind }
  | { cue: 'cue.waveCall'; kind: 'start' | 'clear' }
  /** 한꺼번에 깨진 장의 수와, 마지막 장인가 */
  | { cue: 'cue.plateBreak'; plates: 1 | 2 | 3; last: boolean }
  | { cue: 'cue.sparkSpray'; heated: boolean }
  | { cue: 'cue.anvilParry'; heated: boolean }
  | { cue: 'cue.chainPull'; kind: ChainKind }
  | { cue: 'cue.fireBurn'; fuel: 'coal' | 'oil' }
  /** 재바람을 들이쉼 / 재바람이 붊 / 큰풀무의 찬바람 / 곁종으로 옮겨 감 */
  | { cue: 'cue.bellowsWind'; kind: WindKind }
  | { cue: 'cue.lootDrop'; tier: Tier }
  /** `orb`는 생명 방울이다 */
  | { cue: 'cue.pickup'; kind: 'gear' | 'scrap' | 'orb' }
  /** `BELL_NOTES`의 순번 */
  | { cue: 'cue.sideBellHum'; bell: number }
  /** `BELL_NOTES`의 순번, 또는 지역을 마친 가락과 쐐기 셋을 다 박은 가락 */
  | { cue: 'cue.sideBellRing'; bell: number | 'region' | 'wedges' }
  | { cue: 'cue.lampLight'; step: number }
  /** 박은 쐐기의 수. `ending`은 금이 메워진 맑은 울음이다 */
  | { cue: 'cue.greatBellCry'; wedges: 1 | 2 | 3 | 'ending' }
  | { cue: 'cue.levelUp'; kind: GrowKind }
  | { cue: 'cue.uiTap'; kind: TapKind }
  | { cue: 'cue.ambience'; place: AmbiencePlace }
  | {
      cue:
        | 'cue.boilStart'
        | 'cue.boilTighten'
        | 'cue.fizzle'
        | 'cue.perfectDodge'
        | 'cue.lowHealth'
        | 'cue.execute'
    }
  | { cue: 'cue.offscreenAim' }
  | { cue: 'cue.mothWings' }

/** 직업마다의 휘두름. 담금장이는 `light`와 `heavy`이고 구르기는 모두 같다 */
export const JOB_SWINGS = {
  bellows: ['jet', 'jetHeavy'],
  chain: ['chain', 'chainHeavy'],
  edge: ['edge', 'edgeHeavy'],
} as const
export type SwooshKind = 'light' | 'heavy' | 'roll' | (typeof JOB_SWINGS)[StrikeJob][number]

export const STRIKE_JOBS = ['bellows', 'chain', 'edge'] as const
export type StrikeJob = (typeof STRIKE_JOBS)[number]
/** 식은 쇠와 흑열·적열 / 황열과 백열 / 치명 */
export const STRIKE_TONES = ['cold', 'hot', 'critical'] as const
export type StrikeTone = (typeof STRIKE_TONES)[number]
export const BLOW_TAKES = 2
type BlowVariant = {
  cue: 'cue.lightHit' | 'cue.heavyHit'
  blow: StrikeJob
  note: number
  tone: StrikeTone
  /** 약공격만 벌이 둘이다 */
  take: number
}
export const jobBlowCue = (
  heavy: boolean,
  blow: StrikeJob,
  note: number,
  tone: StrikeTone,
  take: number,
): BlowVariant => ({ cue: heavy ? 'cue.heavyHit' : 'cue.lightHit', blow, note, tone, take })

/** 말뚝 박기 / 말뚝의 울림 / 메몰이 / 못박기 / 쇳물 / 담금물 / 불씨 두르기 / 덧뜨임 */
const GROW_SKILL_KINDS = [
  ...(['stake', 'stakeRing', 'rush', 'nail'] as const),
  ...(['slag', 'splash', 'cloak', 'temper'] as const),
] as const
export type GrowSkillKind = (typeof GROW_SKILL_KINDS)[number]
/** 직업의 고유 스킬 */
const JOB_SOUND_KINDS = {
  'job.quencher': ['slam', 'slamAgain', 'steam', 'forge', 'shock'],
  'job.bellows': ['fireball', 'fireBurst', 'wall', 'rain', 'drop'],
  'job.chain': ['whirl', 'haul', 'crash', 'net'],
  'job.edge': ['dash', 'fan', 'cut', 'lastCut'],
} as const satisfies Record<JobId, readonly string[]>
export type JobSkillKind = (typeof JOB_SOUND_KINDS)[JobId][number]
/** 싸움을 바꾸는 이름쇠(02의 12.5절). 달군 형이 없다. 여기에 없는 것은 직업의 소리를 빌린다 */
const UNIQUE_SOUND_KINDS = {
  'job.quencher': ['anvil', 'leap'],
  'job.bellows': ['lung', 'march'],
  'job.chain': ['force', 'nails', 'stomp'],
  'job.edge': ['shade', 'shatter', 'night'],
} as const satisfies Record<JobId, readonly string[]>
const SHARED_UNIQUE_KINDS = ['feed', 'bellToll', 'name', 'fourth'] as const
export type UniqueSoundKind =
  (typeof UNIQUE_SOUND_KINDS)[JobId][number] | (typeof SHARED_UNIQUE_KINDS)[number]
export type SkillKind = GrowSkillKind | JobSkillKind | UniqueSoundKind
export const isUniqueKind = (kind: SkillKind): kind is UniqueSoundKind =>
  [...SHARED_UNIQUE_KINDS, ...Object.values(UNIQUE_SOUND_KINDS).flat()].some(
    (each) => each === kind,
  )
export const isJobKind = (kind: SkillKind): kind is JobSkillKind =>
  Object.values(JOB_SOUND_KINDS).some((kinds) => (kinds as readonly string[]).includes(kind))
type SkillCue =
  | 'cue.ringPulse'
  | 'cue.airBurst'
  | 'cue.execute'
  | 'cue.flask'
  | 'cue.sparkSpray'
  | 'cue.chainPull'
/** 스킬이 어느 큐의 변주인가. 탕도 갈고리는 `cue.chainPull`이다. 큐를 늘리지 않는다(02의 15.2절) */
const SKILL_CUES: Readonly<Record<SkillKind, SkillCue>> = {
  stake: 'cue.ringPulse',
  stakeRing: 'cue.ringPulse',
  rush: 'cue.airBurst',
  nail: 'cue.execute',
  slag: 'cue.airBurst',
  splash: 'cue.flask',
  cloak: 'cue.airBurst',
  temper: 'cue.ringPulse',
  slam: 'cue.execute',
  slamAgain: 'cue.ringPulse',
  steam: 'cue.airBurst',
  forge: 'cue.ringPulse',
  shock: 'cue.airBurst',
  fireball: 'cue.sparkSpray',
  fireBurst: 'cue.airBurst',
  wall: 'cue.airBurst',
  rain: 'cue.sparkSpray',
  drop: 'cue.sparkSpray',
  whirl: 'cue.chainPull',
  haul: 'cue.chainPull',
  crash: 'cue.execute',
  net: 'cue.chainPull',
  dash: 'cue.sparkSpray',
  fan: 'cue.sparkSpray',
  cut: 'cue.sparkSpray',
  lastCut: 'cue.execute',
  anvil: 'cue.execute',
  leap: 'cue.execute',
  lung: 'cue.airBurst',
  march: 'cue.airBurst',
  force: 'cue.execute',
  nails: 'cue.chainPull',
  stomp: 'cue.airBurst',
  shade: 'cue.sparkSpray',
  shatter: 'cue.sparkSpray',
  night: 'cue.airBurst',
  feed: 'cue.flask',
  bellToll: 'cue.ringPulse',
  name: 'cue.ringPulse',
  fourth: 'cue.ringPulse',
}
export const skillCue = (skill: SkillKind, heated: boolean): CueVariant => ({
  ...{ cue: SKILL_CUES[skill], skill, heated },
})
export const FLASK_KINDS = [
  ...(['use', 'charge'] as const),
  ...(['salve', 'ember', 'oil', 'cloth', 'whetstone', 'ash', 'lamp', 'cord'] as const),
] as const
export type FlaskKind = (typeof FLASK_KINDS)[number]
/** 레벨 / 스킬 / 문양 / 다시 벼림 / 등급을 올림 / 제단을 마침 / 굴을 비움 */
export const GROW_KINDS = [
  ...(['level', 'skill', 'engraving', 'reforge', 'raise'] as const),
  ...(['altar', 'pit'] as const),
  /** 몰아치기의 단이 오른다. 단마다 재생 속도로 음을 올린다 */
  'spree',
] as const
export type GrowKind = (typeof GROW_KINDS)[number]
/** 탕도 갈고리와 그 달군 형 / 끄는 정예 / 종의 혀의 진자 */
export const CHAIN_KINDS = ['hook', 'hookHot', 'drag', 'pendulum'] as const
export type ChainKind = (typeof CHAIN_KINDS)[number]
export const WIND_KINDS = ['ashRise', 'ashBlow', 'coldBlow', 'travel'] as const
export type WindKind = (typeof WIND_KINDS)[number]
/** 옮김 / 고름 / 취소와 닫음 / 장비를 걸침 */
export const TAP_KINDS = ['move', 'pick', 'back', 'wear'] as const
export type TapKind = (typeof TAP_KINDS)[number]
/** 다섯 지역과, 지역을 대신하는 굴 안과, 그 위에 겹치는 바람 구간 */
export const AMBIENCE_PLACES = [
  'region.pondVillage',
  'region.charWood',
  'region.slagFlat',
  'region.coldRidge',
  'region.greatFoundry',
  'pit',
  'windZone',
] as const
export type AmbiencePlace = (typeof AMBIENCE_PLACES)[number]
/** 부싯돌이의 터짐 / 깨지는 항아리 / 박히는 수레 / 치임 / 모루 / 고리 / 튕기는 바퀴 / 넘어짐 / 갈라지는 땅 / 쇠문 */
export const WEIGHT_KINDS = [
  ...(['pop', 'urn', 'crash', 'ram', 'anvil', 'wave', 'bounce', 'topple'] as const),
  ...(['quake', 'gate', 'gateShut'] as const),
] as const
export type WeightKind = (typeof WEIGHT_KINDS)[number]
export const LAMP_STEPS = 4

export const LIGHT_TAKES = 3
export const RING_COUNT = 3

/** 파형의 이름 */
export const variantKey = (variant: CueVariant): string => Object.values(variant).join('/')
/** 벌까지 넣은 이름. 첫 벌은 `variantKey`와 같다 */
export const takeKey = (variant: CueVariant, take: number): string =>
  take === 0 ? variantKey(variant) : `${variantKey(variant)}#${take}`

const BANDS = ['black', 'red', 'yellow', 'white'] as const
const MEDIUMS = ['water', 'oil', 'ash'] as const

type Telegraph = Extract<CueVariant, { cue: 'cue.telegraph' }>

/** 표에 있는 모든 지면 예고. 길이와 도형이 같은 것은 하나다 */
const TELEGRAPHS: readonly Telegraph[] = (() => {
  const made = (ticks: number, shape: Shape | null, boss: boolean): Telegraph => ({
    ...{ cue: 'cue.telegraph', ticks, shape: shape?.kind ?? 'circle', boss },
  })
  const all = [
    ...Object.values(ATTACKS).flatMap(({ groundTelegraph, windupTicks, shape }) =>
      groundTelegraph ? [made(windupTicks, shape, false)] : [],
    ),
    // 되울림 정예의 터짐
    made(ECHO.ticks, null, false),
    ...Object.values(BOSS_ATTACKS).flatMap(({ ground, windupTicks, shape }) =>
      ground ? [made(windupTicks, shape, true)] : [],
    ),
    made(CHAR_MOTHER.secondSweep.windupTicks, BOSS_ATTACKS['attack.skirtSweep'].shape, true),
  ]
  return [...new Map(all.map((each) => [variantKey(each), each])).values()]
})()

/** 이 예고에 울릴 파형과 그 빠르기. 표에 없는 길이면 가장 가까운 것을 늘이거나 줄여 끝을 맞춘다 */
export function telegraphOf(
  ticks: number,
  shape: Shape['kind'],
  boss: boolean,
): { variant: Telegraph; rate: number } {
  const away = (each: Telegraph) =>
    Math.abs(each.ticks - ticks) +
    (each.shape === shape ? 0 : 0.25) +
    (each.boss === boss ? 0 : 0.5)
  const variant = TELEGRAPHS.reduce((near, each) => (away(each) < away(near) ? each : near))
  return { variant, rate: variant.ticks / ticks }
}

/** 이 메머리로 놀 때 쓰는 모든 파형. 먼저 필요한 것부터다. 필드의 순서는 `variantKey`가 쓴다 */
export function cueVariants(head: HeadId): CueVariant[] {
  const notes = HIT_NOTES.map((_, note) => note)
  const light = BANDS.flatMap((band) =>
    notes.flatMap((note): CueVariant[] => [
      ...Array.from({ length: LIGHT_TAKES }, (_, take) => lightHit(note, band, head, false, take)),
      lightHit(note, band, head, true, 0),
    ]),
  )
  return [
    ...(['light', 'heavy', 'roll'] as const).map((kind) => ({ cue: 'cue.swoosh', kind }) as const),
    ...light,
    ...TELEGRAPHS,
    ...[false, true].map((heavy) => ({ cue: 'cue.playerHurt', heavy }) as const),
    ...BANDS.flatMap((band) => notes.map((note) => ({ cue: 'cue.heavyHit', note, band }) as const)),
    ...MEDIUMS.flatMap((medium) => [
      ...([1, 2, 3] as const).map(
        (stage) => ({ cue: 'cue.quench', stage, medium, perfect: false }) as const,
      ),
      { cue: 'cue.quench', stage: 3, medium, perfect: true } as const,
      { cue: 'cue.sloughFall', medium } as const,
    ]),
    { cue: 'cue.boilStart' },
    { cue: 'cue.boilTighten' },
    { cue: 'cue.fizzle' },
    { cue: 'cue.perfectDodge' },
    { cue: 'cue.lowHealth' },
    { cue: 'cue.execute' },
    ...[false, true].map((broken) => ({ cue: 'cue.shieldBlock', broken }) as const),
    ...(['red', 'yellow', 'white'] as const).map(
      (band) => ({ cue: 'cue.heatBandUp', band }) as const,
    ),
    ...(['low', 'locked', 'empty'] as const).map(
      (reason) => ({ cue: 'cue.denied', reason }) as const,
    ),
    ...(['small', 'large'] as const).map((size) => ({ cue: 'cue.heavyLanding', size }) as const),
    ...Array.from({ length: RING_COUNT }, (_, ring) => ({ cue: 'cue.ringPulse', ring }) as const),
    { cue: 'cue.ringPulse', ring: 'toll' },
    ...[false, true].map((heated) => ({ cue: 'cue.airBurst', heated }) as const),
    ...GROW_SKILL_KINDS.flatMap((skill) => [false, true].map((heated) => skillCue(skill, heated))),
    ...SHARED_UNIQUE_KINDS.map((kind) => skillCue(kind, false)),
    ...FLASK_KINDS.map((kind) => ({ cue: 'cue.flask', kind }) as const),
    ...(['start', 'clear'] as const).map((kind) => ({ cue: 'cue.waveCall', kind }) as const),
    ...placeVariants(),
  ]
}

/** 세 직업의 타격음 이름. 담금장이는 메머리의 소리를 쓴다 */
export const strikeJobOf = (job: JobId): StrikeJob | null =>
  STRIKE_JOBS.find((each) => job === `job.${each}`) ?? null

/** 직업에만 있는 파형 */
export function jobVariants(job: JobId): CueVariant[] {
  const blow = strikeJobOf(job)
  return [
    ...(blow
      ? [
          ...JOB_SWINGS[blow].map((kind) => ({ cue: 'cue.swoosh', kind }) as const),
          ...HIT_NOTES.flatMap((_, note) => blows(blow, note)),
        ]
      : []),
    ...JOB_SOUND_KINDS[job].flatMap((kind) =>
      [false, true].map((heated) => skillCue(kind, heated)),
    ),
    ...UNIQUE_SOUND_KINDS[job].map((kind) => skillCue(kind, false)),
  ]
}

/** 이 메머리와 직업으로 놀 때 쓰는 모든 파형. 세 직업은 담금장이의 타격음을 만들지 않아 버퍼의 상한을 지킨다 */
export function playVariants(head: HeadId, job: JobId): CueVariant[] {
  const all = cueVariants(head)
  if (!strikeJobOf(job)) return [...all, ...jobVariants(job)]
  // 첫 음의 식은 강공격은 엔딩에서 종에 금이 갈 때도 쓴다
  const isUsed = (each: CueVariant) =>
    each.cue !== 'cue.lightHit' &&
    (each.cue !== 'cue.heavyHit' || variantKey(each) === variantKey(FIRST_HEAVY))
  return [...jobVariants(job), ...all.filter(isUsed)]
}
const FIRST_HEAVY: CueVariant = { cue: 'cue.heavyHit', note: 0, band: 'black' }

/** 한 직업이 한 음에서 내는 것 모두 */
const blows = (job: StrikeJob, note: number): CueVariant[] =>
  STRIKE_TONES.flatMap((tone) => [
    ...Array.from({ length: tone === 'critical' ? 1 : BLOW_TAKES }, (_, take) =>
      jobBlowCue(false, job, note, tone, take),
    ),
    ...(tone === 'critical' ? [] : [jobBlowCue(true, job, note, tone, 0)]),
  ])

export const lightHit = (
  note: number,
  band: HeatBand,
  head: HeadId,
  critical: boolean,
  take: number,
): CueVariant => ({ cue: 'cue.lightHit', note, band, head, critical, take })

/** 싸움 밖의 것과 세 지역의 것. 이어 도는 것이 커서 급한 것 뒤에 만든다 */
function placeVariants(): CueVariant[] {
  const bells = BELL_NOTES.map((_, bell) => bell)
  const flags = [false, true]
  return [
    ...TAP_KINDS.map((kind) => ({ cue: 'cue.uiTap', kind }) as const),
    ...AMBIENCE_PLACES.map((place) => ({ cue: 'cue.ambience', place }) as const),
    { cue: 'cue.offscreenAim' },
    ...([1, 2, 3] as const).flatMap((plates) =>
      flags.map((last) => ({ cue: 'cue.plateBreak', plates, last }) as const),
    ),
    { cue: 'cue.mothWings' },
    ...WEIGHT_KINDS.map((kind) => ({ cue: 'cue.heavyLanding', kind }) as const),
    ...flags.map((heated) => ({ cue: 'cue.sparkSpray', heated }) as const),
    ...flags.map((heated) => ({ cue: 'cue.anvilParry', heated }) as const),
    ...CHAIN_KINDS.map((kind) => ({ cue: 'cue.chainPull', kind }) as const),
    ...(['coal', 'oil'] as const).map((fuel) => ({ cue: 'cue.fireBurn', fuel }) as const),
    ...(['blackIron', 'redCopper', 'brass', 'silver', 'quenchSteel', 'named'] as const).map(
      (tier) => ({ cue: 'cue.lootDrop', tier }) as const,
    ),
    ...(['gear', 'scrap', 'orb'] as const).map((kind) => ({ cue: 'cue.pickup', kind }) as const),
    ...GROW_KINDS.map((kind) => ({ cue: 'cue.levelUp', kind }) as const),
    ...Array.from({ length: LAMP_STEPS }, (_, step) => ({ cue: 'cue.lampLight', step }) as const),
    ...bells.map((bell) => ({ cue: 'cue.sideBellHum', bell }) as const),
    ...[...bells, 'region' as const, 'wedges' as const].map(
      (bell) => ({ cue: 'cue.sideBellRing', bell }) as const,
    ),
    ...WIND_KINDS.map((kind) => ({ cue: 'cue.bellowsWind', kind }) as const),
    ...([1, 2, 3, 'ending'] as const).map(
      (wedges) => ({ cue: 'cue.greatBellCry', wedges }) as const,
    ),
  ]
}
