// 자리마다의 환경음(02의 15.2절 38번). 땅울림, 바람, 가까운 일, 먼 일을 좌우가 다르게 쌓는 긴 고리다.
import type { AmbiencePlace } from '../../data/soundCues.ts'
import { nextFloat, type RngState } from '../../shared/rng.ts'
import {
  addBody,
  addNoise,
  addSweep,
  addVoices,
  type Clip,
  type Curve,
  createLoopPair,
  createWave,
  filterWave,
  glide,
  halfRate,
  mixInto,
  mono,
  SAMPLE_RATE,
  struck,
  type Wave,
} from './dsp.ts'
import {
  addBulk,
  addClick,
  addThump,
  between,
  drift,
  grain,
  placeInLoop,
  thin,
} from './placeLayers.ts'

/** 한 바퀴의 초. 바람 구간은 지역의 소리와 겹치므로 길이를 달리해 같은 짝이 되풀이되지 않게 한다 */
const SECONDS = 16
const WIND_SECONDS = 13
/** 처음과 끝을 겹치는 초 */
const SEAM = 1.6
/** 고리를 그리는 샘플 속도. 어두운 소리라 끝에 다시 반으로 줄여 담는다 */
const RATE = SAMPLE_RATE / 2

interface Air {
  hz: number
  /** 바람이 셀 때 더 오르는 Hz */
  sway: number
  gain: number
  q: number
  /** 한 바퀴에 바뀌는 굽이의 수 */
  gusts: number
  /** 잦아든 때의 크기 0~1. 낮을수록 숨을 쉰다 */
  rest?: number
  pass?: 'band' | 'low'
  /** 가운데에 함께 둔다. 낮은 울림에 쓴다 */
  center?: boolean
}

interface Scene {
  peakDb: number
  seconds?: number
  /** 발밑에서 천천히 밀려오는 땅울림의 크기 */
  ground: number
  air: readonly Air[]
  /** 이어지는 바람 위에 얹는 일들. 바람의 최고값이 1이다 */
  events: (scene: Stage) => void
}

interface Stage {
  rng: RngState
  /** 한 바퀴를 `count`칸으로 나눠 칸마다 하나, 고르지 않은 때에 놓는다 */
  scatter: (count: number, each: (at: number) => void) => void
  put: (wave: Wave, at: number, gain: number, pan?: number) => void
}

/** 먼 데서 온 소리. 높은 결이 공기에 깎인다 */
function far(wave: Wave, hz: number): Wave {
  filterWave(wave, { hz: () => hz, pass: 'low' })
  filterWave(wave, { hz: () => hz * 1.3, pass: 'low' })
  return wave
}

/** 나무나 쇠가 걸렸다 미끄러지며 삐걱인다 */
const creak = (rng: RngState, hz: number, slips: number, seconds: number): Wave =>
  grain(seconds + 0.2, (wave) => {
    let at = 0
    for (let i = 0; i < slips; i++) {
      const lift = 1 + (0.35 * i) / slips
      const size = Math.sin((Math.PI * (i + 0.6)) / slips) * between(rng, 0.5, 1)
      const body = { material: 'drum', decay: 0.09, bright: 0.45, jitter: 0.03 } as const
      addBody(wave, rng, { ...body, hz: hz * lift, gain: size, at })
      at += (seconds / slips) * between(rng, 0.5, 1.4)
    }
  })

const chime = (rng: RngState, hz: number, decay: number, dark: number): Wave =>
  far(
    grain(decay, (wave) => {
      addBody(wave, rng, { material: 'bell', hz, gain: 1, decay, bright: 0.5, contact: 0.005 })
      addBody(wave, rng, { material: 'bell', hz: hz + 0.9, gain: 0.5, decay, bright: 0.3 })
    }),
    dark,
  )

/** 먼 데서 무언가 무너져 굴러 내린다 */
const slump = (rng: RngState, seconds: number, dark: number): Wave => {
  const lumps = drift(rng, seconds, Math.round(9 * seconds))
  return far(
    grain(seconds, (wave) => {
      // 음이 미끄러지는 울림은 먼 데서도 귀에 남아 고리를 알아채게 한다. 거른 잡음으로만 우르릉거린다
      addNoise(wave, rng, {
        hz: () => 58,
        gain: (t) => 5 * Math.min(1, t / 0.18) * struck(0.001, 0.9 * seconds)(t) * (0.5 + lumps(t)),
        ...{ q: 1.1, pass: 'low' },
      })
      addNoise(wave, rng, {
        hz: glide(300, 95, seconds),
        gain: (t) => 2 * struck(0.06, seconds)(t) * lumps(t) ** 2,
        ...{ q: 0.7, pass: 'low' },
      })
    }),
    dark,
  )
}

/** 먼 쇠문이 닫힌다 */
const gate = (rng: RngState, hz: number, decay: number): Wave =>
  far(
    grain(decay, (wave) => {
      addBody(wave, rng, { material: 'plate', hz, gain: 1, decay, contact: 0.008, jitter: 0.03 })
      addBody(wave, rng, { material: 'plate', hz: hz * 1.31, gain: 0.5, decay: 1, at: 0.21 })
      addBulk(wave, rng, { hz: 62, gain: 1.2, hold: 0.9 })
    }),
    420,
  )

/** 물방울. 떨어지며 음이 튀어 오른다 */
const drop = (hz: number, lift: number, hold: number): Wave =>
  grain(hold * 1.1, (wave) =>
    addSweep(wave, { hz: glide(hz, hz * lift, hold * 0.6), gain: struck(0.004, hold), edge: 0.25 }),
  )

const SCENES: Record<AmbiencePlace, Scene> = {
  /** 물레를 돌리던 물. 낮게 흐르며 방울지고, 먼 물레가 삐걱인다 */
  'region.pondVillage': {
    peakDb: -22.2,
    ground: 0.7,
    air: [
      { hz: 135, sway: 55, gain: 1.2, q: 0.8, gusts: 5, center: true, rest: 0.35 },
      { hz: 320, sway: 210, gain: 0.8, q: 0.9, gusts: 19 },
      { hz: 800, sway: 400, gain: 0.2, q: 1.1, gusts: 29 },
    ],
    events({ rng, scatter, put }) {
      scatter(15, (at) => {
        // 한 줄기에서 서너 방울이 잇달아 듣는다
        const pan = between(rng, -0.9, 0.9)
        const hz = between(rng, 260, 560)
        let when = at
        for (let i = 0; i < 2 + 3 * nextFloat(rng); i++) {
          const wave = drop(hz * between(rng, 0.85, 1.2), between(rng, 1.25, 1.7), 0.09)
          put(wave, when, between(rng, 0.08, 0.3), pan)
          when += between(rng, 0.07, 0.24)
        }
      })
      scatter(3, (at) => put(far(creak(rng, 92, 11, 1.2), 520), at, 0.3, between(rng, 0.3, 0.8)))
      scatter(5, (at) => {
        const knock = grain(0.4, (wave) =>
          addBody(wave, rng, { material: 'drum', hz: 74, gain: 1, decay: 0.34, contact: 0.005 }),
        )
        put(far(knock, 600), at, between(rng, 0.15, 0.3), between(rng, -0.7, 0.1))
      })
      put(chime(rng, 110, 5, 480), 9.6, 0.16, -0.5)
    },
  },
  /** 재가 내려앉으며 부스럭인다. 마른 가지가 꺾이고 먼 데서 재 더미가 주저앉는다 */
  'region.charWood': {
    peakDb: -22.4,
    ground: 1,
    air: [
      { hz: 100, sway: 50, gain: 1.2, q: 0.8, gusts: 5, center: true, rest: 0.3 },
      { hz: 220, sway: 170, gain: 0.8, q: 0.9, gusts: 11, rest: 0.25 },
      { hz: 680, sway: 380, gain: 0.12, q: 1.2, gusts: 13, rest: 0.1 },
    ],
    events({ rng, scatter, put }) {
      scatter(52, (at) => {
        const hz = between(rng, 520, 1700)
        const hold = between(rng, 0.04, 0.2)
        const flake = grain(hold, (wave) =>
          addNoise(wave, rng, {
            ...{ hz: glide(hz, hz * 0.6, hold), gain: struck(0.012, hold), q: 1, pass: 'band' },
          }),
        )
        put(flake, at, 0.12 + 0.7 * nextFloat(rng) ** 3, between(rng, -1, 1))
      })
      scatter(4, (at) => {
        const twig = grain(0.12, (wave) => {
          addBody(wave, rng, { material: 'drum', hz: 260, gain: 1, decay: 0.09, jitter: 0.06 })
          addClick(wave, rng, { hz: 1000, gain: 0.7, hold: 0.02 })
        })
        put(twig, at, between(rng, 0.12, 0.3), between(rng, -0.9, 0.9))
      })
      scatter(2, (at) => put(far(creak(rng, 70, 9, 1.7), 420), at, 0.3, between(rng, -0.8, 0.8)))
      put(slump(rng, 3.2, 420), 4.1, 0.38, 0.6)
      put(slump(rng, 2.4, 320), 12.6, 0.3, -0.7)
    },
  },
  /** 걸쭉한 기름에서 거품이 오르고 꺼진다. 김이 새고 먼 쇠문이 닫힌다 */
  'region.slagFlat': {
    peakDb: -22.3,
    ground: 1,
    air: [
      { hz: 90, sway: 40, gain: 1.2, q: 0.9, gusts: 5, center: true, rest: 0.32 },
      { hz: 190, sway: 110, gain: 0.6, q: 1, gusts: 13 },
      { hz: 600, sway: 240, gain: 0.1, q: 1.2, gusts: 9, rest: 0.1 },
    ],
    events({ rng, scatter, put }) {
      scatter(21, (at) => {
        const hz = between(rng, 52, 140)
        const hold = between(rng, 0.14, 0.3)
        const bubble = grain(hold * 1.2, (wave) => {
          addSweep(wave, {
            hz: glide(hz, hz * 2.2, hold * 0.7),
            gain: struck(0.02, hold),
            edge: 0.8,
          })
          addClick(wave, rng, { hz: 420, gain: 0.35, hold: 0.04, at: hold * 0.55 })
        })
        put(bubble, at, between(rng, 0.2, 0.6), between(rng, -0.9, 0.9))
      })
      scatter(2, (at) => {
        const vent = grain(1.5, (wave) =>
          addNoise(wave, rng, {
            hz: glide(1000, 560, 1.4),
            gain: (t) => Math.min(1, t / 0.4) * struck(0.001, 1.6)(t),
            ...{ q: 1.2, pass: 'band' },
          }),
        )
        put(vent, at, 0.3, between(rng, -0.8, 0.8))
      })
      put(gate(rng, 47, 3.4), 5.2, 0.36, -0.6)
      put(slump(rng, 2.4, 280), 12.9, 0.32, 0.7)
    },
  },
  /** 높은 데를 훑는 바람. 자갈이 구르고, 먼 종이 바람에 한 번 닿는다 */
  'region.coldRidge': {
    peakDb: -21.8,
    ground: 0.8,
    air: [
      { hz: 110, sway: 80, gain: 1.3, q: 0.8, gusts: 5, center: true, rest: 0.4 },
      { hz: 270, sway: 330, gain: 1, q: 1.2, gusts: 9, rest: 0.2 },
      { hz: 480, sway: 460, gain: 0.32, q: 4, gusts: 13, rest: 0.05 },
      { hz: 1100, sway: 420, gain: 0.07, q: 2, gusts: 15, rest: 0.05 },
    ],
    events({ rng, scatter, put }) {
      scatter(4, (at) => {
        const pan = between(rng, -0.8, 0.8)
        let when = at
        for (let i = 0; i < 6; i++) {
          const hz = between(rng, 300, 680)
          const stone = grain(0.06, (wave) => {
            addBody(wave, rng, { material: 'drum', hz, gain: 1, decay: 0.05, jitter: 0.05 })
          })
          put(stone, when, between(rng, 0.06, 0.2) * (1 - i / 9), pan + 0.03 * i)
          when += between(rng, 0.05, 0.22)
        }
      })
      put(chime(rng, 98, 5.5, 480), 3.4, 0.24, 0.7)
      put(chime(rng, 73.42, 5.5, 420), 11.3, 0.22, -0.8)
      put(slump(rng, 2.8, 260), 7.7, 0.35, -0.3)
    },
  },
  /** 식어 가는 큰 쇠가 낮게 울고 이따금 땅, 하고 준다. 높은 지붕이 신음한다 */
  'region.greatFoundry': {
    peakDb: -22.3,
    ground: 1.3,
    air: [
      { hz: 74, sway: 30, gain: 1.2, q: 1, gusts: 4, center: true, rest: 0.35 },
      { hz: 200, sway: 100, gain: 0.5, q: 1.2, gusts: 9, rest: 0.3 },
      { hz: 480, sway: 220, gain: 0.12, q: 1.6, gusts: 11, rest: 0.1 },
    ],
    events({ rng, scatter, put }) {
      scatter(11, (at) => {
        const decay = between(rng, 0.5, 1.5)
        const hz = between(rng, 95, 360)
        const material = nextFloat(rng) < 0.5 ? 'bar' : 'plate'
        const ping = grain(decay, (wave) =>
          addBody(wave, rng, { material, hz, gain: 1, decay, bright: 0.4, jitter: 0.03 }),
        )
        put(far(ping, 1100), at, 0.08 + 0.3 * nextFloat(rng) ** 2, between(rng, -1, 1))
      })
      scatter(3, (at) => {
        const bend = drift(rng, 2.4, 5)
        const groan = grain(2.4, (wave) =>
          addVoices(wave, rng, {
            hz: (t) => 41 + 11 * bend(t),
            gain: (t) => Math.sin((Math.PI * t) / 2.4) ** 2 * (0.4 + 0.6 * bend(t + 0.7)),
            ...{ cutoff: () => 260, count: 2, cents: 25 },
          }),
        )
        put(groan, at, 0.45, between(rng, -0.7, 0.7))
      })
      put(gate(rng, 37, 4.2), 6.3, 0.42, 0.5)
      put(slump(rng, 3, 300), 13.4, 0.36, -0.6)
    },
  },
  /** 막힌 방. 낮은 공기가 울고, 물방울이 벽마다 되울린다. 벽 너머에서 누가 쇠를 두드린다 */
  pit: {
    peakDb: -26.8,
    ground: 1.2,
    air: [
      { hz: 78, sway: 26, gain: 1.2, q: 1.3, gusts: 5, center: true, rest: 0.35 },
      { hz: 175, sway: 50, gain: 0.4, q: 1.8, gusts: 9, rest: 0.3 },
      { hz: 420, sway: 100, gain: 0.08, q: 2, gusts: 11, rest: 0.2 },
    ],
    events({ rng, scatter, put }) {
      scatter(8, (at) => {
        const wave = drop(between(rng, 310, 640), between(rng, 1.2, 1.5), 0.13)
        const size = between(rng, 0.2, 0.5)
        const pan = between(rng, -0.7, 0.7)
        put(wave, at, size, pan)
        far(wave, 1100)
        put(wave, at + between(rng, 0.09, 0.15), 0.45 * size, -pan)
        put(wave, at + between(rng, 0.24, 0.32), 0.25 * size, 0.8 * pan)
        put(wave, at + between(rng, 0.42, 0.55), 0.12 * size, -0.5 * pan)
      })
      for (const [at, gain] of [
        [2.2, 0.4],
        [3.15, 0.32],
        [4.4, 0.36],
        [10.7, 0.24],
      ]) {
        const knock = grain(0.9, (wave) => {
          addBody(wave, rng, { material: 'bar', hz: 110, gain: 1, decay: 0.8, contact: 0.005 })
          addThump(wave, { hz: 46, gain: 1.1, hold: 0.45 })
        })
        put(far(knock, 420), at, gain, 0.6)
      }
      put(slump(rng, 2.8, 300), 12.9, 0.38, -0.5)
    },
  },
  /** 바람 구간의 울부짖음. 지역의 소리 위에 겹친다 */
  windZone: {
    peakDb: -22.1,
    seconds: WIND_SECONDS,
    ground: 1.3,
    air: [
      { hz: 95, sway: 80, gain: 1.4, q: 0.8, gusts: 21, rest: 0.3 },
      { hz: 290, sway: 400, gain: 0.95, q: 1.8, gusts: 9, rest: 0.25 },
      { hz: 430, sway: 520, gain: 0.45, q: 5, gusts: 9, rest: 0.05 },
      { hz: 950, sway: 520, gain: 0.08, q: 2, gusts: 19, rest: 0.05 },
    ],
    events({ rng, scatter, put }) {
      // 찢긴 천이 펄럭인다
      scatter(5, (at) => {
        const pan = between(rng, -0.8, 0.8)
        let when = at
        for (let i = 0; i < 4 + 3 * nextFloat(rng); i++) {
          const flap = grain(0.09, (wave) =>
            addClick(wave, rng, { hz: 260, gain: 1.2, hold: 0.08 }),
          )
          put(flap, when, between(rng, 0.2, 0.55), pan)
          when += between(rng, 0.06, 0.14)
        }
      })
    },
  },
}

export function ambience(place: AmbiencePlace, rng: RngState): Clip {
  const { peakDb, ground, air, events, seconds = SECONDS } = SCENES[place]
  const deep: Air = { hz: 48, sway: 22, gain: ground, q: 1.1, gusts: 3, rest: 0.2, center: true }
  // 절반의 길이에 두 배의 Hz로 그리고 샘플 속도를 반으로 읽는다. 셈은 절반이고 결과는 같다
  const share = SAMPLE_RATE / RATE
  const seam = { peakDb: 0, lowCut: 28 * share }
  const drawn = createLoopPair(seconds / share, SEAM / share, seam, (left, right) => {
    for (const { hz, sway, gain, q, gusts, rest = 0.25, pass = 'band', center } of [deep, ...air]) {
      const [slow, quick] = [drift(rng, seconds, gusts), drift(rng, seconds, 3 * gusts + 1)]
      const blow: Curve = (t) => (0.7 * slow(t) + 0.3 * quick(t)) ** 1.5 * 1.25
      const draw = (outs: readonly Wave[], late: number) => {
        const wave = createWave((seconds + SEAM) / share)
        addNoise(wave, rng, {
          hz: (t) => share * (hz + sway * blow(share * t + late)),
          gain: (t) => gain * (rest + (1 - rest) * blow(share * t + late)),
          ...{ q, pass },
        })
        for (const out of outs) mixInto(out, wave)
      }
      if (center) draw([left, right], 0)
      else {
        // 바람은 왼쪽을 먼저 스치고 오른쪽에 닿는다
        draw([left], 0)
        draw([right], seconds - 0.4)
      }
    }
  })
  const [left, right] = drawn.channels
  if (!right) return drawn
  events({
    rng,
    scatter(count, each) {
      const step = seconds / count
      for (let i = 0; i < count; i++) each(step * (i + 0.9 * nextFloat(rng)))
    },
    put(wave, at, gain, pan = 0) {
      const [small] = halfRate(mono(wave)).channels
      placeInLoop([left, right], small, { pan, gain: 1.35 * gain, at: at % seconds, rate: RATE })
    },
  })
  let top = 0
  for (const wave of [left, right]) for (const value of wave) top = Math.max(top, Math.abs(value))
  // 튀는 일을 부드럽게 눌러 바람이 묻히지 않게 한다. 값마다 따로 셈하므로 이음매는 그대로다
  const scale = 10 ** (peakDb / 20) / Math.tanh(2)
  for (const wave of [left, right])
    for (let i = 0; i < wave.length; i++) wave[i] = scale * Math.tanh((2 * wave[i]) / top)
  return thin({ rate: RATE, channels: [left, right] }, true)
}
