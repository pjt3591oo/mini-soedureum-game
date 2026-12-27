// 의뢰, 현상범, 공적, 바닥 없는 거푸집의 소리(02의 15.2절). 있는 파형을 빌린다. 마친 소리는 짧고 묵직하다.
import { type CueVariant, skillCue, type WeightKind } from '../data/soundCues.ts'
import type { BlessingId } from '../shared/goals.ts'
import type { SimEvent } from '../shared/types.ts'
import type { BorrowedSound } from './branchSounds.ts'
import type { DelveSound } from './delveSounds.ts'

type More = Omit<DelveSound, 'variant'>
const sound = (variant: CueVariant, more: More = {}): DelveSound => ({ variant, ...more })
const weight = (kind: WeightKind, more: More = {}): DelveSound =>
  sound({ cue: 'cue.heavyLanding', kind }, more)
/** 모루 위에 한 번 내리친다. 맡고 마치는 일의 도장이다 */
const stamp = (more: More): DelveSound => weight('anvil', { least: 0.9, ...more })
const TOLL = { cue: 'cue.ringPulse', ring: 'toll' } as const
const BELL = { cue: 'cue.sideBellRing', bell: 'region' } as const
const PAID = { cue: 'cue.levelUp', kind: 'pit' } as const
const RAISED = { cue: 'cue.levelUp', kind: 'raise' } as const

export function taskSounds(event: SimEvent): readonly DelveSound[] | null {
  switch (event.type) {
    case 'boardOpened':
      return [sound({ cue: 'cue.uiTap', kind: 'pick' })]
    case 'questTaken':
    case 'favorTaken':
      return [stamp({ rate: 0.85, gain: 0.7 })]
    case 'questDropped':
      return [sound({ cue: 'cue.fizzle' }, { gain: 0.5, least: 0.6 })]
    // 하나씩 줄어드는 것은 죽는 소리와 줍는 소리가 이미 알린다
    case 'questProgress':
      return []
    case 'questReady':
    case 'favorReady':
      return [
        stamp({ rate: 0.72, gain: 0.9 }),
        sound({ cue: 'cue.ringPulse', ring: 1 }, { rate: 0.7, gain: 0.6, delay: 0.06, least: 0.9 }),
      ]
    case 'questPaid':
    case 'favorDone':
      return [stamp({ rate: 0.85, gain: 0.8 }), sound(PAID, { delay: 0.14, least: 0.9 })]
    case 'boardRedrawn':
      return [sound({ cue: 'cue.swoosh', kind: 'roll' }, { rate: 1.15, gain: 0.7 })]
    case 'ticketsGained':
      return [
        sound(
          { cue: 'cue.lootDrop', tier: 'brass' },
          { rate: 0.88, gain: 0.75, delay: 0.35, least: 0.9 },
        ),
      ]
    case 'ticketsSpent':
      return [stamp({ gain: 0.7 })]
    case 'bountyStood':
      return [
        sound(TOLL, { rate: 0.52, least: 0.85 }),
        weight('quake', { rate: 0.8, gain: 0.55, least: 0.45 }),
      ]
    case 'bountySlain':
      return [
        sound({ cue: 'cue.execute' }, { rate: 0.8, least: 0.7 }),
        sound(TOLL, { rate: 0.72, gain: 0.8, delay: 0.32, least: 0.7 }),
      ]
    case 'questItemDropped':
      return [sound({ cue: 'cue.lootDrop', tier: 'silver' }, { rate: 0.8, least: 0.5 })]
    case 'questItemTaken':
      return [
        sound({ cue: 'cue.pickup', kind: 'gear' }, { rate: 0.8 }),
        sound(RAISED, { rate: 0.85, gain: 0.6, least: 0.7 }),
      ]
    case 'helpGained':
      return [sound(RAISED, { rate: 0.8 }), sound(BELL, { delay: 0.5, gain: 0.8, least: 0.9 })]
    // ── 공적 ──
    case 'goalDone':
      return [
        sound(RAISED, { rate: event.last ? 0.75 : 0.9, gain: 0.85, delay: 0.15 }),
        ...(event.last ? [sound(TOLL, { rate: 0.7, gain: 0.7, delay: 0.2 })] : []),
        ...(event.title || event.glow ? [sound(BELL, { gain: 0.6, delay: 0.6 })] : []),
      ]
    case 'goalsFilled':
      return [sound(RAISED, { rate: 0.8, gain: 0.8 })]
    case 'recordSet':
      return [sound(TOLL, { rate: 0.9, gain: 0.6, delay: 0.3 })]
    // ── 바닥 없는 거푸집 ──
    case 'delveWon':
      // 층마다 큰 종이 울지 않는다. 상자가 선 층만 운다
      return event.floor === undefined
        ? null
        : [sound({ cue: 'cue.waveCall', kind: 'clear' }, { gain: 0.8, least: 0.6 })]
    case 'floorCleared':
      return event.chest ? [sound(BELL, { delay: 0.7, gain: 0.85, least: 0.9 })] : []
    case 'floorEntered': {
      // 내려앉는 바람 뒤에 쇠문이 닫힌다. 깊을수록 낮다
      const deep = Math.min(event.floor, 40) / 40
      return [
        sound(
          { cue: 'cue.bellowsWind', kind: 'travel' },
          { rate: 0.8 - 0.2 * deep, gain: 0.8, least: 0.8 },
        ),
        sound(TOLL, { rate: 0.8 - 0.25 * deep, gain: 0.7, delay: 0.35, least: 0.8 }),
        ...(event.boss
          ? [sound({ cue: 'cue.waveCall', kind: 'start' }, { rate: 0.8, delay: 0.7, least: 0.8 })]
          : []),
      ]
    }
    case 'blessingTaken':
      return [
        sound({ cue: 'cue.levelUp', kind: 'engraving' }, { rate: 0.85 }),
        weight('anvil', { rate: 0.8, gain: 0.55 }),
      ]
  }
  return null
}

interface BlessingSound {
  /** 이보다 자주 내지 않는 틱 */
  gap: number
  sounds: readonly BorrowedSound[]
}
const one = (gap: number, variant: CueVariant, more: Omit<BorrowedSound, 'variant'> = {}) => ({
  gap,
  sounds: [{ variant, ...more }],
})
const large = { cue: 'cue.heavyLanding', size: 'large' } as const
/** 덕이 들 때. 늘 얹혀 있는 덕은 없다. 자주 드는 것일수록 작고 틈이 길다 */
export const BLESSING_SOUNDS: Readonly<Partial<Record<BlessingId, BlessingSound>>> = {
  'blessing.groundSplit': one(
    20,
    { cue: 'cue.heavyLanding', kind: 'quake' },
    { rate: 1.2, gain: 0.7 },
  ),
  'blessing.corpseBlast': one(8, { cue: 'cue.heavyLanding', kind: 'pop' }, { rate: 0.85 }),
  'blessing.hotStep': one(14, { cue: 'cue.airBurst', heated: true }, { rate: 1.05, gain: 0.6 }),
  'blessing.wideQuench': one(
    20,
    { cue: 'cue.airBurst', heated: false },
    { rate: 0.62, gain: 0.85 },
  ),
  'blessing.skillEcho': one(20, { cue: 'cue.ringPulse', ring: 1 }, { rate: 0.82, gain: 0.7 }),
  'blessing.thornPlate': one(
    12,
    { cue: 'cue.plateBreak', plates: 2, last: false },
    { rate: 1.15, gain: 0.6 },
  ),
  'blessing.boilingFlask': one(20, { cue: 'cue.airBurst', heated: true }, { rate: 0.7, gain: 0.9 }),
  'blessing.orbitShards': one(38, { cue: 'cue.swoosh', kind: 'light' }, { rate: 0.75, gain: 0.35 }),
  'blessing.coldBreath': one(30, { cue: 'cue.airBurst', heated: false }, { rate: 0.5, gain: 0.7 }),
  'blessing.ironRain': one(5, large, { rate: 1.1, gain: 0.55 }),
  'blessing.leapingSpark': one(6, { cue: 'cue.sparkSpray', heated: true }, { gain: 0.45 }),
  'blessing.splitEdge': one(6, { cue: 'cue.swoosh', kind: 'light' }, { rate: 1.3, gain: 0.5 }),
  'blessing.dodgeStorm': one(
    10,
    { cue: 'cue.sparkSpray', heated: false },
    { rate: 0.8, gain: 0.7 },
  ),
  'blessing.finalBlow': one(10, { cue: 'cue.execute' }, { rate: 0.9, gain: 0.7 }),
  'blessing.lastCoal': {
    gap: 1,
    sounds: [
      { variant: skillCue('bellToll', false), rate: 0.75 },
      { variant: { cue: 'cue.airBurst', heated: true }, rate: 0.6 },
    ],
  },
}
