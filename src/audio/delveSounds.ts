// 새 적, 두 보스, 굴, 들판의 사건이 내는 소리(02의 15.2절). 사건 하나를 큐 몇 개로 바꾼다. 소리를 내지 않는다.
import type { CueVariant, WeightKind } from '../data/soundCues.ts'
import type { SimEvent } from '../shared/types.ts'
import { streetSounds } from './streetSounds.ts'
import { taskSounds } from './taskSounds.ts'

export interface DelveSound {
  variant: CueVariant
  gain?: number
  rate?: number
  /** 초 */
  delay?: number
  /** 멀어도 이만큼은 들린다 */
  least?: number
}

const weight = (kind: WeightKind, more: Omit<DelveSound, 'variant'> = {}): DelveSound => ({
  variant: { cue: 'cue.heavyLanding', kind },
  ...more,
})
const CALL: DelveSound = { variant: { cue: 'cue.waveCall', kind: 'start' }, least: 0.6 }
const CLEAR: DelveSound = { variant: { cue: 'cue.waveCall', kind: 'clear' }, least: 0.6 }
/** 이어진 터짐이 낮아지고 커지는 끝 */
const CHAIN_MOST = 6
/** 굴과 싸움의 큰 소리는 터의 끝에서도 들린다 */
const BIG = { least: 0.55 }

/** 이 사건이 여기의 것이 아니면 null이다. 소리 없이 넘길 것은 빈 배열이다 */
export function delveSounds(event: SimEvent): readonly DelveSound[] | null {
  const own = streetSounds(event) ?? taskSounds(event)
  if (own) return own
  switch (event.type) {
    case 'sparkPopped': {
      // 이어질수록 낮고 크다. 사슬이 자라는 것이 귀로도 들린다
      const grown = Math.min(event.chain - 1, CHAIN_MOST) / CHAIN_MOST
      return [weight('pop', { rate: 1.12 - 0.34 * grown, gain: 0.72 + 0.36 * grown })]
    }
    case 'urnBroken':
      return [weight('urn')]
    case 'cartCrashed':
      return [weight('crash', BIG)]
    case 'cartRammed':
      return [weight('ram', { gain: 0.8 })]
    case 'bossOpened':
      return [weight(event.boss === 'boss.anvilBack' ? 'anvil' : 'topple', BIG)]
    case 'wheelBounced':
      // 마지막 벽에서는 넘어지는 소리가 대신한다
      return event.left === 0 ? [] : [weight('bounce', BIG)]
    case 'bossShed':
      return [{ variant: { cue: 'cue.plateBreak', plates: 2, last: false }, rate: 0.85, gain: 0.8 }]
    case 'attackStruck':
      return struckBy(event)
    case 'logThrown':
      if (event.attack === 'attack.netThrow') {
        // 젖은 그물이 무겁게 펼쳐지며 바람을 문다
        return [
          { variant: { cue: 'cue.swoosh', kind: 'roll' }, rate: 0.55, gain: 0.7 },
          { variant: { cue: 'cue.chainPull', kind: 'drag' }, rate: 1.1, gain: 0.3, delay: 0.04 },
        ]
      }
      return [{ variant: { cue: 'cue.airBurst', heated: true }, rate: 1.25, gain: 0.35 }]
    case 'fieldEventStarted':
      return event.event === 'event.surge' ? [weight('quake', { least: 0.8 }), CALL] : [CALL]
    case 'fieldEventWave':
      return [CALL]
    case 'fieldEventEnded':
      if (event.outcome === 'left') return []
      return event.outcome === 'won' ? [CLEAR] : [{ variant: { cue: 'cue.fizzle' }, least: 0.6 }]
    case 'thiefSpilled':
      // 자루가 터지고 쇳조각이 쏟아진다
      return [
        { variant: { cue: 'cue.shieldBlock', broken: true }, rate: 0.8, gain: 0.7 },
        { variant: { cue: 'cue.lootDrop', tier: 'blackIron' }, rate: 0.9, gain: 0.8, delay: 0.05 },
      ]
    case 'cartStruck':
      return [weight('ram', { rate: 0.82, gain: 0.7, least: 0.45 })]
    case 'delveOpened':
      return [{ variant: { cue: 'cue.uiTap', kind: 'pick' } }]
    case 'delveEntered':
      return [weight('gateShut', { least: 0.8 })]
    case 'delveLeft':
      return [{ variant: { cue: 'cue.bellowsWind', kind: 'travel' }, gain: 0.7, least: 0.7 }]
    case 'delveRoomStarted':
      return event.last ? [CALL, weight('quake', { gain: 0.8, least: 0.6 })] : [CALL]
    case 'delveRoomCleared':
      return [CLEAR]
    case 'delveDoorOpened':
      return [weight('gate', { delay: 0.25, least: 0.6 })]
    case 'delveDoorShut':
      return [weight('gateShut', { least: 0.8 })]
    case 'delveWon':
      return [
        CLEAR,
        { variant: { cue: 'cue.sideBellRing', bell: 'region' }, delay: 0.9, gain: 0.9, least: 0.9 },
      ]
    case 'delveChestOpened':
      return [{ variant: { cue: 'cue.shieldBlock', broken: true }, rate: 0.85, gain: 0.8 }]
  }
  return null
}

/** 판정의 소리 가운데 보통의 쿵이 아닌 것 */
function struckBy(
  event: Extract<SimEvent, { type: 'attackStruck' }>,
): readonly DelveSound[] | null {
  if (!event.ground) return null
  // 고리는 바깥일수록 낮다
  if ((event.attack as string) === 'attack.frostRing') {
    // 금 간 종이라 맑게 울지 못하고 낮게 깨진다
    return [
      { variant: { cue: 'cue.shieldBlock', broken: true }, rate: 0.55, gain: 0.55 },
      weight('wave', { rate: 1.2, gain: 0.75 }),
    ]
  }
  if (event.inner) return [weight('wave', { rate: event.inner > 5 ? 0.86 : 1, least: 0.5 })]
  switch (event.attack as string) {
    // ── 지역의 적. 무게의 큐를 몸의 크기만큼 낮추거나 높여 빌린다 ──
    case 'attack.mudStomp':
      return [weight('ram', { rate: 1.05, gain: 0.55 })]
    case 'attack.gaffThrust':
    case 'attack.guardThrust':
      return [{ variant: { cue: 'cue.shieldBlock', broken: false }, rate: 0.72, gain: 0.5 }]
    case 'attack.houndBite':
      return [{ variant: { cue: 'cue.shieldBlock', broken: false }, rate: 1.1, gain: 0.45 }]
    case 'attack.logToss':
      return [weight('pop', { rate: 0.82, gain: 0.85 }), weight('ram', { rate: 0.9, gain: 0.5 })]
    case 'attack.crabSweep':
      return [weight('crash', { rate: 1.25, gain: 0.6 })]
    case 'attack.spewCone':
      return [{ variant: { cue: 'cue.airBurst', heated: true }, rate: 0.7, gain: 0.85, least: 0.4 }]
    case 'attack.kiteSwoop':
      return [{ variant: { cue: 'cue.airBurst', heated: false }, rate: 1.05, gain: 0.55 }]
    case 'attack.sledgeFirst':
      return [weight('ram', { rate: 0.7, gain: 0.95, least: 0.4 })]
    case 'attack.sledgeSecond':
      return [weight('anvil', { rate: 0.95, gain: 0.9, least: 0.5 })]
    case 'attack.lurkSweep':
      // 젖은 팔이 물을 떠밀며 땅을 훑는다
      return [
        weight('ram', { rate: 0.72, gain: 0.7 }),
        {
          variant: { cue: 'cue.sloughFall', medium: 'water' },
          ...{ rate: 0.65, gain: 0.7, delay: 0.03 },
        },
      ]
    case 'attack.rootSlam':
      // 나무가 부러지고 땅이 눌린다
      return [
        weight('quake', { rate: 1.1, gain: 0.7, least: 0.35 }),
        weight('bounce', { rate: 0.9, gain: 0.5, delay: 0.04 }),
      ]
    case 'attack.leechBite':
      // 떼로 물어 작다
      return [{ variant: { cue: 'cue.sloughFall', medium: 'oil' }, rate: 0.85, gain: 0.35 }]
    case 'attack.hookDrop':
      // 갈고리가 박히고 사슬이 감긴다
      return [
        weight('anvil', { rate: 1.05, gain: 0.65, least: 0.35 }),
        {
          variant: { cue: 'cue.chainPull', kind: 'drag' },
          ...{ rate: 0.75, gain: 0.55, delay: 0.06 },
        },
      ]
    case 'attack.netThrow':
      // 추를 단 그물이 진흙을 덮는다
      return [
        { variant: { cue: 'cue.sloughFall', medium: 'water' }, rate: 0.7, gain: 0.7 },
        weight('ram', { rate: 0.85, gain: 0.5 }),
        {
          variant: { cue: 'cue.chainPull', kind: 'drag' },
          ...{ rate: 0.9, gain: 0.4, delay: 0.05 },
        },
      ]
    case 'attack.hornCharge':
      // 발굽이 땅을 울리고 뿔이 부딪쳐 꺾인다
      return [
        weight('quake', { rate: 1.2, gain: 0.7, least: 0.35 }),
        weight('ram', { rate: 0.75, gain: 0.75 }),
        weight('bounce', { rate: 1.15, gain: 0.4, delay: 0.06 }),
      ]
    case 'attack.stiltStab':
      // 언 다리 둘이 잇달아 박힌다
      return [
        { variant: { cue: 'cue.shieldBlock', broken: true }, rate: 0.95, gain: 0.5 },
        weight('ram', { rate: 1.1, gain: 0.55, delay: 0.02 }),
      ]
    case 'attack.moldSnap':
      // 무거운 두 짝이 맞물린다
      return [
        weight('gateShut', { rate: 1.3, gain: 0.7, least: 0.3 }),
        weight('anvil', { rate: 1.15, gain: 0.45, delay: 0.02 }),
      ]
    case 'foe.slagPuddle':
      return [weight('pop', { rate: 0.72, gain: 0.75 })]
    // 바로 뒤의 터짐과 착지가 낸다
    case 'attack.sparkerBurst':
    case 'attack.anvilLeap':
      return []
    case 'attack.wheelRoll':
      return [weight('ram')]
    case 'delve.meltLine':
      return [{ variant: { cue: 'cue.airBurst', heated: true }, rate: 0.75, least: 0.45 }]
    case 'delve.ember':
      return [weight('pop', { gain: 0.8 })]
  }
  return null
}
