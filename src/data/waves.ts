// 전투 방의 파도(01의 8.1절 표준 교전 세트, 06의 17.3절 arena).
import type { Vec2 } from '../shared/types.ts'
import type { ReadyEnemyId } from './enemies.ts'
import { CHAR_WAVE_SPOTS } from './world/forestPlaces.ts'
import { EAST_WAVE_SPOTS, WEST_WAVE_SPOTS } from './world/outerPlaces.ts'
import { POND_WAVE_SPOTS } from './world/pondPlaces.ts'
import { RIDGE_WAVE_SPOTS } from './world/ridgePlaces.ts'
import { SLAG_WAVE_SPOTS } from './world/slagPlaces.ts'

export interface WaveSize {
  id: 'small' | 'medium' | 'large'
  /** 적의 수. 판마다 이 사이에서 고른다 */
  min: number
  max: number
}

/** 차례로 되풀이한다. 사람이 노는 방은 판마다 수가 달라지고, 봇과 관문은 표준 교전 세트로 잰다 */
export const WAVE_SIZES = {
  play: [
    { id: 'small', min: 3, max: 5 },
    { id: 'medium', min: 6, max: 9 },
    { id: 'large', min: 12, max: 18 },
  ],
  measure: [
    { id: 'small', min: 4, max: 4 },
    { id: 'medium', min: 8, max: 8 },
    { id: 'large', min: 15, max: 15 },
  ],
} as const satisfies Record<string, readonly WaveSize[]>

/** 비틀쇠 60%, 뚜껑지기 20%, 튐쇠 20%. 반올림하고 남는 몫은 비틀쇠다 */
export function waveMembers(count: number): ReadyEnemyId[] {
  const fifth = Math.round(count * 0.2)
  return Array.from({ length: count }, (_, i) => {
    if (i < fifth) return 'enemy.lidbearer'
    return i < 2 * fifth ? 'enemy.lunger' : 'enemy.shambler'
  })
}

/** 방에 들어선 뒤 첫 판까지 */
export const FIRST_WAVE_TICKS = 150
/**
 * 마지막 적이 죽은 뒤 다음 판까지. 봇과 관문은 650틱(65 m 달리기)으로 잰다.
 * 사람이 노는 방은 달릴 길이 없어 6초로 줄였다. 유예 뒤 24가 식어 달군 채로 다음 판을 연다
 */
export const REST_TICKS = { play: 360, measure: 650 } as const

// ── 모루 제단(02의 8.3절) ──

export interface AltarWaves {
  /** 단계마다 나오는 적. 순번은 저장의 `spentSpawns`에 들어가므로 바꾸지 않는다 */
  stages: readonly (readonly ReadyEnemyId[])[]
  spots: readonly Readonly<Vec2>[]
}
const three = ['enemy.shambler', 'enemy.shambler', 'enemy.shambler'] as const

/** 키는 POI의 `wave` */
export const ALTAR_WAVES: Readonly<Record<string, AltarWaves>> = {
  'wave.pondAltar': {
    stages: [
      three,
      [...three, 'enemy.lidbearer'],
      [...three, 'enemy.shambler', 'enemy.lidbearer', 'enemy.lunger'],
    ],
    spots: POND_WAVE_SPOTS,
  },
  'wave.charAltar': {
    stages: [
      [...three, 'enemy.lunger'],
      [...three, 'enemy.lunger', 'enemy.lunger', 'enemy.sootMoths'],
      [
        ...[...three, 'enemy.shambler', 'enemy.lidbearer', 'enemy.lidbearer'],
        ...['enemy.lunger', 'enemy.lunger', 'enemy.sootMoths'],
      ] as ReadyEnemyId[],
    ],
    spots: CHAR_WAVE_SPOTS,
  },
  'wave.slagAltar': {
    stages: [
      [...three, 'enemy.needler'],
      ['enemy.shambler', 'enemy.shambler', 'enemy.lidbearer', 'enemy.lidbearer', 'enemy.needler'],
      [
        ...[...three, 'enemy.shambler', 'enemy.lidbearer', 'enemy.lidbearer'],
        ...['enemy.needler', 'enemy.needler'],
      ] as ReadyEnemyId[],
    ],
    spots: SLAG_WAVE_SPOTS,
  },
  'wave.ridgeAltar': {
    stages: [
      ['enemy.shambler', 'enemy.shambler', 'enemy.lunger', 'enemy.lunger'],
      [...three, 'enemy.lunger', 'enemy.lunger'],
      [
        ...[...three, 'enemy.lidbearer', 'enemy.lidbearer'],
        ...['enemy.lunger', 'enemy.lunger', 'enemy.lunger'],
      ] as ReadyEnemyId[],
    ],
    spots: RIDGE_WAVE_SPOTS,
  },
  'wave.westPassAltar': {
    stages: [
      [...three, 'enemy.lunger'],
      ['enemy.lidbearer', 'enemy.lidbearer', 'enemy.lidbearer', 'enemy.sootMoths'],
      [
        ...[...three, 'enemy.lidbearer', 'enemy.lidbearer'],
        ...['enemy.lunger', 'enemy.lunger', 'enemy.lunger'],
      ] as ReadyEnemyId[],
    ],
    spots: WEST_WAVE_SPOTS,
  },
  'wave.eastPassAltar': {
    stages: [
      [...three, 'enemy.shambler'],
      ['enemy.shambler', 'enemy.shambler', 'enemy.needler', 'enemy.needler'],
      [
        ...[...three, 'enemy.shambler', 'enemy.lidbearer', 'enemy.lidbearer'],
        ...['enemy.lidbearer', 'enemy.needler', 'enemy.needler'],
      ] as ReadyEnemyId[],
    ],
    spots: EAST_WAVE_SPOTS,
  },
}
export const ALTAR = {
  /** 시작을 누른 뒤 첫 파도까지. 모루에서 돌아설 틈이다. 문서에 없는 값이다 */
  firstTicks: 60,
  /** 파도 사이에 쉬는 틱 */
  restTicks: 120,
  /** 이만큼 벗어나면 처음부터 다시 한다(m) */
  leaveRadius: 24,
} as const
