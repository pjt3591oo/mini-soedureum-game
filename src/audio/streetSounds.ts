// 가라앉은 거리의 적 다섯과 옛 종지기, 거리를 드나드는 소리(02의 15.2절). 있는 파형을 빠르기와 크기만 바꿔 빌린다.
import { type CueVariant, skillCue, type WeightKind } from '../data/soundCues.ts'
import type { SimEvent } from '../shared/types.ts'
import type { DelveSound } from './delveSounds.ts'

type More = Omit<DelveSound, 'variant'>
const weight = (kind: WeightKind, more: More = {}): DelveSound => ({
  variant: { cue: 'cue.heavyLanding', kind },
  ...more,
})
const sound = (variant: CueVariant, more: More = {}): DelveSound => ({ variant, ...more })
/** 무거운 종 하나. 낮출수록 큰 종이다 */
const TOLL = { cue: 'cue.ringPulse', ring: 'toll' } as const
const BLOCK = { cue: 'cue.shieldBlock', broken: false } as const
const BROKEN = { cue: 'cue.shieldBlock', broken: true } as const
const TRAVEL = { cue: 'cue.bellowsWind', kind: 'travel' } as const
const DRAG = { cue: 'cue.chainPull', kind: 'drag' } as const

export function streetSounds(event: SimEvent): readonly DelveSound[] | null {
  switch (event.type) {
    case 'attackStruck':
      return struckBy(event)
    case 'lampBroken':
      // 유리가 깨지고 기름에 불이 붙는다
      return [
        sound(BROKEN, { rate: 1.45, gain: 0.7 }),
        sound({ cue: 'cue.airBurst', heated: true }, { rate: 0.8, gain: 0.8, delay: 0.05 }),
      ]
    case 'handRisen':
      if (event.by === 'enemy.mireLurker') {
        // 고인 물이 갈라지며 무거운 몸이 올라온다
        return [
          sound({ cue: 'cue.sloughFall', medium: 'water' }, { rate: 0.55, gain: 0.8 }),
          weight('ram', { rate: 0.75, gain: 0.45, delay: 0.05 }),
        ]
      }
      if (event.by === 'enemy.stumpling') {
        // 뿌리가 땅에서 뜯긴다
        return [
          weight('quake', { rate: 1.45, gain: 0.45 }),
          weight('bounce', { rate: 0.8, gain: 0.45, delay: 0.08 }),
        ]
      }
      return [weight('quake', { rate: 1.3, gain: 0.6 })]
    case 'handSunk':
      return [weight('gate', { rate: 0.8, gain: 0.35 })]
    case 'sweepLoosed':
      return [sound({ cue: 'cue.airBurst', heated: false }, { rate: 0.65, gain: 0.4 })]
    case 'tollStarted':
      // 사슬이 감기는 소리가 박자를 연다. 박은 예고음과 고리가 낸다
      return [sound(DRAG, { rate: 0.6, gain: 0.55, least: 0.6 })]
    case 'ringerBellStruck':
      if (!event.rang) return [sound(BLOCK, { rate: 0.6, gain: 0.8 })]
      // 종 셋은 크기가 달라 음이 다르다
      return [
        sound({ cue: 'cue.sideBellRing', bell: event.index }, { gain: 0.95, least: 0.8 }),
        weight('anvil', { rate: 0.9, gain: 0.7 }),
      ]
    case 'ringerBellReady':
      return [sound({ cue: 'cue.ringPulse', ring: 0 }, { rate: 0.7, gain: 0.35, least: 0.3 })]
    case 'ringerBellFell':
      return [
        weight('anvil', { rate: 0.7, least: 0.6 }),
        sound(TOLL, { rate: 0.6, gain: 0.8, least: 0.5 }),
      ]
    case 'bossOpened':
      if (event.boss !== 'boss.oldRinger') return null
      // 되돌아간 소리에 온몸의 종이 흔들린다
      return [
        sound(TOLL, { rate: 0.55, least: 0.7 }),
        weight('crash', { rate: 0.8, gain: 0.9, least: 0.6 }),
      ]
    case 'bossShed':
      if (event.boss !== 'boss.oldRinger') return null
      return [sound({ cue: 'cue.waveCall', kind: 'start' }, { rate: 0.85, least: 0.6 })]
    case 'streetOpened':
      return [
        weight('quake', { rate: 0.85, least: 0.9 }),
        sound(TOLL, { rate: 0.5, delay: 0.7, least: 0.9 }),
      ]
    case 'streetEntered':
      return [
        sound(TRAVEL, { rate: 0.75, gain: 0.8, least: 0.8 }),
        weight('gateShut', { rate: 0.85, delay: 0.25, least: 0.8 }),
        // 처음 든 이에게 종루가 멀리서 운다
        ...(event.first ? [sound(skillCue('bellToll', false), { rate: 0.6, delay: 1.2 })] : []),
      ]
    case 'streetLeft':
      return [sound(TRAVEL, { gain: 0.7, least: 0.7 })]
  }
  return null
}

function struckBy({
  attack,
  inner = 0,
}: Extract<SimEvent, { type: 'attackStruck' }>): readonly DelveSound[] | null {
  switch (attack) {
    // ── 땅을 치지 않는 것도 여기서 낸다. 떼로 물어 작다 ──
    case 'attack.ratNip':
      return [sound(BLOCK, { rate: 1.55, gain: 0.25 })]
    case 'attack.sootBrush':
      return [sound({ cue: 'cue.airBurst', heated: false }, { rate: 1.3, gain: 0.35 })]
    case 'attack.lampSweep':
      return [weight('crash', { rate: 1.3, gain: 0.55 })]
    case 'attack.handGrab':
      return [weight('ram', { rate: 0.8, gain: 0.75 })]
    case 'attack.handSlam':
      return [weight('quake', { rate: 1.15, gain: 0.85, least: 0.35 })]
    case 'attack.sweepDrop':
      return [weight('ram', { rate: 0.92, gain: 0.7 })]
    case 'attack.sheetWrap':
      // 젖은 재를 머금은 천이 무겁게 감긴다
      return [
        sound({ cue: 'cue.swoosh', kind: 'roll' }, { rate: 0.5, gain: 0.8 }),
        weight('ram', { rate: 0.7, gain: 0.55, delay: 0.04 }),
      ]
    // ── 옛 종지기 ──
    case 'attack.tollRing': {
      // 바깥 고리일수록 큰 종이다. 다음 박의 자리가 귀로도 갈린다
      const rate = 0.95 - 0.02 * inner
      return [
        sound(TOLL, { rate, gain: 0.95, least: 0.7 }),
        weight('wave', { rate, gain: 0.8, least: 0.5 }),
      ]
    }
    case 'attack.bellSwing':
      return [
        sound(TOLL, { rate: 0.75, gain: 0.75, least: 0.5 }),
        weight('ram', { rate: 0.7, least: 0.5 }),
      ]
    case 'attack.bellCast':
      return [
        weight('anvil', { rate: 0.8, least: 0.55 }),
        sound(DRAG, { rate: 0.8, gain: 0.8, least: 0.4 }),
      ]
    case 'attack.bellFall':
      return [
        weight('anvil', { rate: 0.72, least: 0.5 }),
        sound(TOLL, { rate: 0.66, gain: 0.6, least: 0.35 }),
      ]
  }
  return null
}
