// 고개 제단과 점수로 익힌 스킬, 쓰는 물건의 파형(02의 15.2절 16·21·22·28번의 변주).
import type { FlaskKind, GrowSkillKind } from '../../data/soundCues.ts'
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { bell } from './bell.ts'
import {
  addBody,
  addNoise,
  addPartials,
  addSweep,
  addVoices,
  type Clip,
  createWave,
  finish,
  glide,
  mixInto,
  struck,
  type Wave,
} from './dsp.ts'
import {
  addBulk,
  addClick,
  addFlame,
  addScraps,
  addThump,
  between,
  drift,
  grain,
  hush,
  press,
} from './placeLayers.ts'

export interface Sketch {
  /** 보통 형과 달군 형의 초 */
  seconds: readonly [plain: number, heated: number]
  peakDb: number
  lowCut?: number
  draw: (out: Wave, rng: RngState, heated: boolean) => void
}

/** 때린 종. 공진기가 때림을, 맥놀이하는 배음이 음높이를 맡는다 */
export function addChime(
  out: Wave,
  rng: RngState,
  {
    hz,
    gain,
    decay,
    beat = 4,
    at = 0,
  }: Record<'hz' | 'gain' | 'decay', number> & {
    beat?: number
    at?: number
  },
): void {
  const strike = { material: 'bell', contact: 0.0016, jitter: 0.004, bright: 0.65 } as const
  addBody(out, rng, { ...strike, hz, gain: 0.5 * gain, decay, at })
  addPartials(out, bell(hz, 0.85 * gain, decay, beat, 0.5, at))
}

/** 걸쭉한 것이 꿀렁인다. 크기도 간격도 고르지 않다 */
function addGlugs(
  out: Wave,
  rng: RngState,
  { count, hz, lift, gain, at }: Record<'count' | 'hz' | 'lift' | 'gain' | 'at', number>,
): void {
  let when = at
  for (let i = 0; i < count; i++) {
    const low = hz * between(rng, 0.75, 1.35)
    const hold = between(rng, 0.09, 0.17)
    const glug = grain(1.1 * hold, (wave) => {
      const pour = { hz: glide(low, low * lift, 0.6 * hold), gain: struck(0.009, hold), edge: 0.8 }
      addSweep(wave, pour)
      addClick(wave, rng, { hz: 3 * low, gain: 0.4, hold: 0.025, at: 0.45 * hold })
    })
    mixInto(out, glug, gain * between(rng, 0.55, 1), when)
    when += hold * between(rng, 0.35, 0.95)
  }
}

/** 김이 샌다. 고르지 않게 끓어오른다 */
export function addSteam(
  out: Wave,
  rng: RngState,
  { hz, gain, hold, at }: Record<'hz' | 'gain' | 'hold' | 'at', number>,
): void {
  const boil = drift(rng, 1, 39)
  addNoise(out, rng, {
    hz: glide(hz, 0.55 * hz, hold),
    gain: (t) => gain * Math.min(1, t / 0.04) * struck(0.001, hold)(t) * (0.5 + 0.7 * boil(t)),
    ...{ q: 1.1, pass: 'band', at },
  })
}

const SKILLS: Record<GrowSkillKind, Sketch> = {
  /** 말뚝이 돌바닥에 박힌다. 밑에서 쿵, 위에서 짧게 울고 돌 부스러기가 튄다 */
  stake: {
    ...{ seconds: [0.68, 0.88], peakDb: -6.6 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 1400, gain: 4, hold: 0.036 })
      addThump(out, { hz: 50, gain: 0.95, hold: heated ? 0.68 : 0.52 })
      addBulk(out, rng, { hz: 140, gain: 1.5, hold: 0.28 })
      const shaft = { material: 'bar', contact: 0.0012, jitter: 0.01, bright: 0.6 } as const
      addBody(out, rng, { ...shaft, hz: 196, gain: 0.8, decay: 0.3 })
      addChime(out, rng, { hz: 220, gain: 0.75, decay: 0.6, at: 0.012 })
      const stone = { material: 'drum', spread: 0.22, decay: 0.07 } as const
      addScraps(out, rng, { ...stone, count: 8, hz: 360, gain: 0.7, at: 0.03 })
      if (!heated) return
      addChime(out, rng, { hz: 110, gain: 0.9, decay: 0.9, at: 0.012 })
      addFlame(out, rng, { gain: 1.4, hold: 0.7 })
    },
  },
  /** 박힌 말뚝이 받아 운다. 맥놀이가 빠른 한 음이다 */
  stakeRing: {
    ...{ seconds: [0.56, 0.74], peakDb: -9.4 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 1000, gain: 1, hold: 0.024 })
      addThump(out, { hz: 58, gain: 0.6, hold: 0.36 })
      addBulk(out, rng, { hz: 160, gain: 0.6, hold: 0.18 })
      addChime(out, rng, { hz: 220, gain: 1, decay: 0.7, beat: 7 })
      addChime(out, rng, { hz: 440, gain: 0.3, decay: 0.4, beat: 9 })
      addNoise(out, rng, {
        ...{ hz: glide(600, 170, 0.3), gain: struck(0.02, 0.4), q: 0.9, pass: 'band' },
      })
      if (!heated) return
      addChime(out, rng, { hz: 110, gain: 0.9, decay: 0.9, beat: 5 })
      addFlame(out, rng, { gain: 0.7, hold: 0.5 })
    },
  },
  /** 메를 앞세워 달린다. 발 구르는 쿵쿵이 촘촘해지고 쇠가 바닥을 긁다 들이받는다 */
  rush: {
    ...{ seconds: [0.74, 0.89], peakDb: -6.2 },
    draw(out, rng, heated) {
      for (const [i, at] of [0, 0.125, 0.225].entries()) {
        addThump(out, { hz: 60, gain: 0.55 + 0.1 * i, hold: 0.18, at })
        addBulk(out, rng, { hz: 150, gain: 0.7, hold: 0.12, at })
        addClick(out, rng, { hz: 520, gain: 0.9, hold: 0.03, at })
      }
      const grit = drift(rng, 0.32, 29)
      addNoise(out, rng, {
        hz: glide(260, 850, 0.3),
        gain: (t) => (t < 0.31 ? 3.4 * (t / 0.31) * grit(t) : 0),
        ...{ q: 1, pass: 'band' },
      })
      // 들이받기 직전에 숨이 멎는다
      const at = 0.318
      hush(out, at)
      addThump(out, { hz: 46, gain: 1.25, hold: 0.62, at })
      addBulk(out, rng, { hz: 140, gain: 1.8, hold: 0.32, at })
      addClick(out, rng, { hz: 1400, gain: 4, hold: 0.04, at })
      addBody(out, rng, {
        ...{ material: 'plate', hz: 146.83, gain: 1.4, decay: 0.42, bright: 0.65, jitter: 0.03 },
        at,
      })
      if (heated) addFlame(out, rng, { hz: 330, gain: 2.6, hold: 1, at: 0.03 })
    },
  },
  /** 못이 쇠를 뚫는다. 딱 한 점이고, 못대가 떨고 부스러기가 샌다 */
  nail: {
    ...{ seconds: [0.52, 0.68], peakDb: -5.6 },
    draw(out, rng, heated) {
      const drive = (at: number, gain: number) => {
        addClick(out, rng, { hz: 1700, gain: 4.6 * gain, hold: 0.03, at })
        addThump(out, { hz: 60, gain: 1.2 * gain, hold: 0.4, at })
        addBulk(out, rng, { hz: 165, gain: 1.2 * gain, hold: 0.2, at })
        const shaft = { material: 'bar', contact: 0.0007, jitter: 0.012, bright: 0.6 } as const
        addBody(out, rng, { ...shaft, hz: 261.63, gain, decay: 0.36, at })
        addBody(out, rng, { material: 'plate', hz: 131, gain: 0.7 * gain, decay: 0.24, at })
      }
      drive(0, 1)
      if (heated) {
        hush(out, 0.1, 0.012)
        drive(0.1, 1.2)
        addFlame(out, rng, { gain: 1.2, hold: 0.5, at: 0.1 })
      }
      const chips = { count: heated ? 9 : 6, spread: 0.2, hz: 580, gain: 0.3, decay: 0.07 }
      addScraps(out, rng, { ...chips, at: 0.04 })
    },
  },
  /** 걸쭉한 쇳물이 철퍼덕 떨어지고 바닥이 지글거린다 */
  slag: {
    ...{ seconds: [0.7, 0.88], peakDb: -8.4 },
    draw(out, rng, heated) {
      addThump(out, { hz: 48, gain: 0.95, hold: heated ? 0.62 : 0.5 })
      addBulk(out, rng, { hz: 135, gain: 1.5, hold: 0.3 })
      addClick(out, rng, { hz: 700, gain: 3.8, hold: 0.06, q: 0.6 })
      addNoise(out, rng, {
        ...{ hz: glide(600, 150, 0.22), gain: (t) => 2.6 * struck(0.006, 0.28)(t), q: 0.7 },
        pass: 'low',
      })
      addGlugs(out, rng, { count: 7, hz: 92, lift: 2.1, gain: 0.7, at: 0.05 })
      addSteam(out, rng, { hz: 1100, gain: heated ? 1.9 : 1.4, hold: 0.8, at: 0.05 })
      if (heated) addFlame(out, rng, { gain: 2, hold: 1 })
    },
  },
  /** 물이 확 퍼지고 방울이 듣는다. 달구면 김이 길게 샌다 */
  splash: {
    ...{ seconds: [0.54, 0.64], peakDb: -11.2, lowCut: 45 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 620, gain: 1.8, hold: 0.06, q: 0.6 })
      addThump(out, { hz: 104, gain: 0.55, hold: 0.24 })
      addBulk(out, rng, { hz: 175, gain: 0.9, hold: 0.2 })
      const sheet = drift(rng, 0.4, 17)
      addNoise(out, rng, {
        hz: glide(1050, 300, 0.26),
        gain: (t) => 3 * struck(0.008, 0.36)(t) * (0.5 + 0.7 * sheet(t)),
        ...{ q: 0.9, pass: 'band' },
      })
      for (let i = 0; i < 13; i++) {
        const hz = between(rng, 270, 720)
        const drop = grain(0.09, (wave) => {
          addSweep(wave, { hz: glide(hz, 1.5 * hz, 0.05), gain: struck(0.003, 0.08), edge: 0.3 })
        })
        mixInto(out, drop, between(rng, 0.15, 0.55), 0.07 + 0.34 * nextFloat(rng) ** 1.3)
      }
      if (heated) addSteam(out, rng, { hz: 1300, gain: 1.5, hold: 0.9, at: 0.03 })
    },
  },
  /** 불씨가 몸을 감아 오른다. 때리지 않고 부푼다 */
  cloak: {
    ...{ seconds: [0.72, 0.9], peakDb: -8.2 },
    draw(out, rng, heated) {
      const rise = (t: number) => Math.min(1, t / 0.16) ** 1.4 * struck(0.001, 1.1)(t)
      const lick = drift(rng, 1, 23)
      addNoise(out, rng, {
        hz: (t) => 190 + 400 * Math.min(1, t / 0.4) * (0.6 + 0.6 * lick(t)),
        gain: (t) => 2.8 * rise(t) * (0.4 + 0.8 * lick(t + 0.4)),
        ...{ q: 0.7, pass: 'band' },
      })
      addVoices(out, rng, {
        hz: glide(43.65, 87.31, 0.3),
        gain: (t) => 0.6 * rise(t),
        ...{ cutoff: glide(220, 760, 0.35), cents: 18 },
      })
      addScraps(out, rng, { count: 9, spread: 0.5, hz: 520, gain: 0.18, decay: 0.05, at: 0.05 })
      addThump(out, { hz: 55, gain: 0.5, hold: 0.5, at: 0.1 })
      addChime(out, rng, { hz: 174.61, gain: 0.35, decay: 0.9, beat: 3, at: 0.13 })
      if (!heated) return
      addChime(out, rng, { hz: 87.31, gain: 0.4, decay: 1, beat: 3, at: 0.13 })
      addFlame(out, rng, { gain: 1.4, hold: 1.1, at: 0.04 })
    },
  },
  /** 식은 날을 한 번 더 두드린다. 두 음이 맞물려 맑아진다 */
  temper: {
    ...{ seconds: [0.7, 0.92], peakDb: -7.6 },
    draw(out, rng, heated) {
      const notes = heated ? [220, 293.66, 440] : [220, 293.66]
      for (const [i, hz] of notes.entries()) {
        const at = 0.13 * i
        if (i) hush(out, at, 0.01)
        addClick(out, rng, { hz: 1500, gain: 1.8, hold: 0.024, at })
        addBulk(out, rng, { hz: 150, gain: 0.9, hold: 0.18, at })
        const blade = { material: 'bar', contact: 0.0009, jitter: 0.004, bright: 0.5 } as const
        addBody(out, rng, { ...blade, hz, gain: 0.5, decay: 0.4, at })
        addChime(out, rng, { hz, gain: 0.8, decay: 0.6 + 0.1 * i, beat: 5, at })
        addThump(out, { hz: 60, gain: 0.8, hold: 0.32, at })
      }
      if (heated) addFlame(out, rng, { gain: 0.7, hold: 0.6 })
    },
  },
}

export function drawSketch(
  { seconds, peakDb, lowCut = 32, draw }: Sketch,
  heated: boolean,
  rng: RngState,
): Wave | Clip {
  const out = createWave(seconds[heated ? 1 : 0])
  draw(out, rng, heated)
  press(out, 0.25, 3.4)
  return finish(out, { peakDb: peakDb + (heated ? 1 : 0), drive: 3.4, lowCut, fadeOut: 0.12 })
}

export const skillStrike = (kind: GrowSkillKind, heated: boolean, rng: RngState): Wave | Clip =>
  drawSketch(SKILLS[kind], heated, rng)

type GoodKind = Exclude<FlaskKind, 'use' | 'charge'>

interface Rub {
  from: number
  to: number
  gain: number
  long: number
  /** 1초에 걸렸다 미끄러지는 수. 간격은 고르지 않다 */
  grit: number
  at?: number
}

/** 문지르고 긁는 결. 살갗과 헝겊은 `grit`이 낮고 숫돌은 높다 */
function rub(out: Wave, rng: RngState, { from, to, gain, long, grit, at = 0 }: Rub): void {
  const catches = drift(rng, long, Math.max(3, Math.round(grit * long)))
  const wave = grain(long, (each) =>
    addNoise(each, rng, {
      hz: glide(from, to, long),
      gain: (t) => gain * Math.sin((Math.PI * t) / long) ** 0.8 * (0.25 + 0.95 * catches(t)),
      ...{ q: 1.1, pass: 'band' },
    }),
  )
  mixInto(out, wave, 1, at)
}

const GOODS: Record<GoodKind, { seconds: number; draw: (out: Wave, rng: RngState) => void }> = {
  /** 뚜껑을 열고 되직한 고약을 두 번 문질러 바른다 */
  salve: {
    seconds: 0.52,
    draw(out, rng) {
      addBody(out, rng, { material: 'plate', hz: 290, gain: 0.6, decay: 0.12, jitter: 0.03 })
      addClick(out, rng, { hz: 900, gain: 0.5, hold: 0.014 })
      rub(out, rng, { from: 250, to: 470, gain: 2.1, long: 0.18, grit: 60, at: 0.06 })
      rub(out, rng, { from: 280, to: 520, gain: 1.8, long: 0.21, grit: 55, at: 0.27 })
      addGlugs(out, rng, { count: 2, hz: 180, lift: 1.4, gain: 0.35, at: 0.1 })
    },
  },
  /** 덩이가 바스러지며 확 붙는다 */
  ember: {
    seconds: 0.52,
    draw(out, rng) {
      addClick(out, rng, { hz: 1000, gain: 1.8, hold: 0.03 })
      const lump = { material: 'drum', spread: 0.13, decay: 0.06 } as const
      addScraps(out, rng, { ...lump, count: 11, hz: 330, gain: 0.6 })
      addFlame(out, rng, { hz: 330, gain: 2.6, hold: 0.55, at: 0.07 })
      addThump(out, { hz: 70, gain: 0.8, hold: 0.3, at: 0.07 })
      addChime(out, rng, { hz: 220, gain: 0.25, decay: 0.4, at: 0.09 })
    },
  },
  /** 마개가 빠지고 걸쭉한 기름이 꿀렁이며 나온다 */
  oil: {
    seconds: 0.56,
    draw(out, rng) {
      addClick(out, rng, { hz: 640, gain: 0.6, hold: 0.03 })
      addBody(out, rng, { material: 'drum', hz: 190, gain: 0.8, decay: 0.09 })
      addGlugs(out, rng, { count: 5, hz: 165, lift: 1.7, gain: 1, at: 0.05 })
      rub(out, rng, { from: 440, to: 280, gain: 0.7, long: 0.4, grit: 30, at: 0.08 })
    },
  },
  /** 젖은 헝겊을 비틀어 짠다. 물이 방울져 듣는다 */
  cloth: {
    seconds: 0.58,
    draw(out, rng) {
      rub(out, rng, { from: 680, to: 330, gain: 2, long: 0.3, grit: 95 })
      for (const at of [0.2, 0.26, 0.36, 0.41]) {
        const hz = between(rng, 330, 580)
        const drop = grain(0.1, (wave) =>
          addSweep(wave, { hz: glide(hz, 1.5 * hz, 0.05), gain: struck(0.003, 0.09), edge: 0.3 }),
        )
        mixInto(out, drop, between(rng, 0.45, 0.9), at + between(rng, 0, 0.02))
      }
    },
  },
  /** 숫돌에 두 번 밀고 날이 운다 */
  whetstone: {
    seconds: 0.62,
    draw(out, rng) {
      rub(out, rng, { from: 620, to: 1050, gain: 2.2, long: 0.16, grit: 150 })
      rub(out, rng, { from: 680, to: 1180, gain: 2.2, long: 0.18, grit: 160, at: 0.2 })
      const blade = { material: 'bar', contact: 0.0012, jitter: 0.004, bright: 0.4 } as const
      addBody(out, rng, { ...blade, hz: 349.23, gain: 1.1, decay: 0.4, at: 0.35 })
      addThump(out, { hz: 80, gain: 0.6, hold: 0.18, at: 0.35 })
      addClick(out, rng, { hz: 1300, gain: 0.8, hold: 0.012, at: 0.35 })
    },
  },
  /** 재를 뿌리고 물에 씻는다 */
  ash: {
    seconds: 0.56,
    draw(out, rng) {
      for (let i = 0; i < 24; i++) {
        const at = 0.24 * nextFloat(rng) ** 1.2
        const size = between(rng, 0.3, 1.3)
        addClick(out, rng, { hz: between(rng, 480, 1400), gain: size, hold: 0.03, at })
      }
      rub(out, rng, { from: 560, to: 280, gain: 1.8, long: 0.28, grit: 40, at: 0.22 })
      addGlugs(out, rng, { count: 3, hz: 220, lift: 1.5, gain: 0.5, at: 0.26 })
    },
  },
  /** 기름을 따르고 심지에 불이 옮는다. 유리 등갓이 두 음으로 밝아진다 */
  lamp: {
    seconds: 0.62,
    draw(out, rng) {
      addGlugs(out, rng, { count: 2, hz: 200, lift: 1.7, gain: 0.8, at: 0 })
      addFlame(out, rng, { hz: 340, gain: 2, hold: 0.35, at: 0.15 })
      const glass = { material: 'plate', contact: 0.0012, jitter: 0.004, bright: 0.35 } as const
      addBody(out, rng, { ...glass, hz: 261.63, gain: 0.6, decay: 0.4, at: 0.24 })
      addBody(out, rng, { ...glass, hz: 349.23, gain: 0.8, decay: 0.5, at: 0.34 })
    },
  },
  /** 꼰 끈이 드득드득 팽팽히 당겨지고 매듭이 걸린다 */
  cord: {
    seconds: 0.5,
    draw(out, rng) {
      rub(out, rng, { from: 260, to: 600, gain: 2, long: 0.3, grit: 110 })
      let at = 0.02
      while (at < 0.27) {
        const strand = { material: 'drum', decay: 0.05, bright: 0.45, jitter: 0.04 } as const
        addBody(out, rng, { ...strand, hz: 190 + 480 * at, gain: 0.3 + 1.5 * at, at })
        at += between(rng, 0.018, 0.045)
      }
      addClick(out, rng, { hz: 850, gain: 1.7, hold: 0.034, at: 0.3 })
      addBody(out, rng, { material: 'drum', hz: 175, gain: 1.4, decay: 0.2, at: 0.3 })
      addThump(out, { hz: 72, gain: 1, hold: 0.2, at: 0.3 })
    },
  },
}

export function goodUse(kind: GoodKind, rng: RngState): Wave | Clip {
  const { seconds, draw } = GOODS[kind]
  const out = createWave(seconds)
  // 허리춤의 가죽 주머니를 연다
  addBulk(out, rng, { hz: 135, gain: 0.8, hold: 0.13 })
  draw(out, rng)
  press(out, 0.25, 1.6)
  return finish(out, { peakDb: -11, drive: 1.7, lowCut: 60, fadeOut: 0.09 })
}
