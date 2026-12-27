// 직업마다의 타격과 고유 스킬의 파형(02의 15.2절 1~3·16·21~23·25번의 변주). 큐를 늘리지 않는다.
// 풀무잡이는 불길의 '훅', 사슬꾼은 낮은 쇳덩이와 고리의 짤랑임, 날벼림이는 짧고 마른 '썩'이다. 모두 낮은 힘이 밑을 받친다.
import {
  type CueVariant,
  HIT_NOTES,
  type JobSkillKind,
  type StrikeJob,
  type StrikeTone,
} from '../../data/soundCues.ts'
import type { RngState } from '../../shared/rng.ts'
import { addForce, addStrike } from './battleLayers.ts'
import {
  addBody,
  addNoise,
  addSweep,
  type Clip,
  createWave,
  finish,
  glide,
  struck,
  type Wave,
} from './dsp.ts'
import { addChime, addSteam, drawSketch, type Sketch } from './growCues.ts'
import {
  addBulk,
  addClick,
  addFlame,
  addScraps,
  addThump,
  between,
  drift,
  hush,
  press,
} from './placeLayers.ts'

/** 사슬 고리가 잇달아 부딪는다. `to`로 갈수록 촘촘해진다 */
function addLinks(
  out: Wave,
  rng: RngState,
  {
    from,
    to,
    count,
    gain,
    hz = 520,
  }: Record<'from' | 'to' | 'count' | 'gain', number> & {
    hz?: number
  },
): void {
  for (let i = 0; i < count; i++) {
    const at = from + (to - from) * Math.sqrt((i + 0.6 * between(rng, 0, 1)) / count)
    const size = gain * between(rng, 0.5, 1)
    const link = { material: 'bar', contact: 0.0014, jitter: 0.03, bright: 0.45 } as const
    addBody(out, rng, { ...link, hz: hz * between(rng, 0.75, 1.35), gain: size, decay: 0.07, at })
    addClick(out, rng, { hz: 900, gain: 0.7 * size, hold: 0.014, at })
  }
}

/** 날이 쇠를 가른다. 짧은 긁힘 뒤에 낮은 받침 */
function addCut(out: Wave, rng: RngState, gain: number, at: number): void {
  addNoise(out, rng, {
    ...{ hz: glide(2400, 700, 0.07), gain: (t) => 3 * gain * struck(0.004, 0.09)(t) },
    ...{ q: 1.2, pass: 'band', at },
  })
  addClick(out, rng, { hz: 1500, gain: 2.4 * gain, hold: 0.02, at })
  addBulk(out, rng, { hz: 190, gain: 1.1 * gain, hold: 0.1, at })
  addThump(out, { hz: 72, gain: 0.95 * gain, hold: 0.17, at })
}

/** 불이 확 부푼다 */
function addWhoomp(out: Wave, rng: RngState, gain: number, hold: number, at = 0): void {
  const lick = drift(rng, 1, 21)
  addNoise(out, rng, {
    hz: glide(760, 190, 0.6 * hold),
    gain: (t) => 3 * gain * struck(0.014, hold)(t) * (0.55 + 0.6 * lick(t)),
    ...{ q: 0.7, pass: 'low', at },
  })
  addThump(out, { hz: 52, gain: 1.1 * gain, hold: 0.8 * hold, at })
  addBulk(out, rng, { hz: 130, gain: 1.1 * gain, hold: 0.45 * hold, at })
}

const SKETCHES: Record<JobSkillKind, Sketch> = {
  /** 온몸으로 떨어져 땅이 갈라진다 */
  slam: {
    ...{ seconds: [0.8, 0.89], peakDb: -5.4 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 1200, gain: 4.4, hold: 0.045 })
      addThump(out, { hz: 42, gain: 1.7, hold: 0.7 })
      addBulk(out, rng, { hz: 118, gain: 2.2, hold: 0.36 })
      addBody(out, rng, { material: 'plate', hz: 110, gain: 1.5, decay: 0.5, jitter: 0.03 })
      const stone = { material: 'drum', spread: 0.42, decay: 0.08 } as const
      addScraps(out, rng, { ...stone, count: 16, hz: 300, gain: 0.95, at: 0.05 })
      if (heated) addFlame(out, rng, { hz: 320, gain: 2.2, hold: 0.8, at: 0.02 })
    },
  },
  /** 갈라진 땅이 다시 운다 */
  slamAgain: {
    ...{ seconds: [0.6, 0.7], peakDb: -8.4 },
    draw(out, rng, heated) {
      addThump(out, { hz: 48, gain: 1.4, hold: 0.5 })
      addBulk(out, rng, { hz: 125, gain: 1.1, hold: 0.26 })
      addChime(out, rng, { hz: 110, gain: 0.7, decay: 0.6, beat: 6 })
      const stone = { material: 'drum', spread: 0.3, decay: 0.07 } as const
      addScraps(out, rng, { ...stone, count: 8, hz: 330, gain: 0.6, at: 0.03 })
      if (heated) addFlame(out, rng, { gain: 1.2, hold: 0.5 })
    },
  },
  /** 뚜껑이 튀고 김이 온 둘레로 터진다 */
  steam: {
    ...{ seconds: [0.82, 0.9], peakDb: -6.8 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 900, gain: 3, hold: 0.04 })
      addThump(out, { hz: 50, gain: 1.5, hold: 0.5 })
      addBulk(out, rng, { hz: 140, gain: 1.5, hold: 0.26 })
      addBody(out, rng, { material: 'plate', hz: 196, gain: 0.9, decay: 0.26, jitter: 0.03 })
      addSteam(out, rng, { hz: 1250, gain: 2.5, hold: 0.95, at: 0.01 })
      if (heated) addFlame(out, rng, { gain: 1.8, hold: 0.7, at: 0.02 })
    },
  },
  /** 메머리에 불이 들어앉는다. 낮은 종이 밑에서 버틴다 */
  forge: {
    ...{ seconds: [0.98, 1.08], peakDb: -6.6 },
    draw(out, rng, heated) {
      addThump(out, { hz: 46, gain: 1.3, hold: 0.8 })
      addClick(out, rng, { hz: 1100, gain: 2.2, hold: 0.03 })
      addChime(out, rng, { hz: 110, gain: 1.1, decay: 1, beat: 3 })
      addChime(out, rng, { hz: 164.81, gain: 0.7, decay: 0.8, beat: 4, at: 0.02 })
      addFlame(out, rng, { hz: 300, gain: heated ? 3 : 2.1, hold: 0.9, at: 0.03 })
    },
  },
  /** 메를 휘두를 때마다 앞으로 밀려 나가는 떨림 */
  shock: {
    ...{ seconds: [0.42, 0.5], peakDb: -8.3 },
    draw(out, rng, heated) {
      addThump(out, { hz: 56, gain: 1.2, hold: 0.3 })
      addNoise(out, rng, {
        ...{ hz: glide(620, 160, 0.24), gain: (t) => 2 * struck(0.02, 0.32)(t) },
        ...{ q: 0.8, pass: 'low' },
      })
      addChime(out, rng, { hz: 146.83, gain: 0.45, decay: 0.3, beat: 7 })
      if (heated) addFlame(out, rng, { gain: 0.9, hold: 0.3 })
    },
  },
  /** 불덩이가 떠난다 */
  fireball: {
    ...{ seconds: [0.42, 0.5], peakDb: -10.4 },
    draw(out, rng, heated) {
      addWhoomp(out, rng, 0.8, 0.34)
      addSweep(out, { hz: glide(150, 330, 0.3), gain: struck(0.03, 0.34), edge: 0.8 })
      addScraps(out, rng, { count: 5, spread: 0.2, hz: 620, gain: 0.16, decay: 0.05, at: 0.05 })
      if (heated) addFlame(out, rng, { gain: 1.4, hold: 0.4 })
    },
  },
  /** 불덩이가 터진다 */
  fireBurst: {
    ...{ seconds: [0.74, 0.88], peakDb: -6.6 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 1000, gain: 3.4, hold: 0.05 })
      addWhoomp(out, rng, 1.2, 0.66)
      addForce(out, { from: 170, to: 46, gain: 1, decay: 0.4 })
      addFlame(out, rng, { hz: 340, gain: heated ? 2.8 : 1.9, hold: 0.8, at: 0.03 })
      const coal = { material: 'drum', spread: 0.34, decay: 0.06 } as const
      addScraps(out, rng, { ...coal, count: 9, hz: 380, gain: 0.5, at: 0.06 })
    },
  },
  /** 불길이 땅을 따라 번져 선다 */
  wall: {
    ...{ seconds: [0.8, 0.9], peakDb: -7.4 },
    draw(out, rng, heated) {
      addWhoomp(out, rng, 0.8, 0.4)
      addWhoomp(out, rng, 0.75, 0.42, 0.11)
      addWhoomp(out, rng, 0.8, 0.5, 0.24)
      addFlame(out, rng, { hz: 300, gain: heated ? 2.6 : 1.7, hold: 0.9, at: 0.05 })
    },
  },
  /** 하늘에서 불씨가 모여 내려온다 */
  rain: {
    ...{ seconds: [0.58, 0.64], peakDb: -10.6 },
    draw(out, rng, heated) {
      addSweep(out, { hz: glide(420, 130, 0.5), gain: struck(0.12, 0.5), edge: 0.7 })
      addFlame(out, rng, { hz: 420, gain: heated ? 2.2 : 1.6, hold: 0.55 })
      addThump(out, { hz: 58, gain: 0.8, hold: 0.4, at: 0.06 })
      addScraps(out, rng, { count: 12, spread: 0.45, hz: 560, gain: 0.22, decay: 0.05 })
    },
  },
  /** 불비 한 덩이. 잇달아 떨어지므로 짧고 낮다 */
  drop: {
    ...{ seconds: [0.36, 0.42], peakDb: -9.8 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 800, gain: 2.2, hold: 0.035 })
      addWhoomp(out, rng, 0.9, 0.28)
      addScraps(out, rng, { count: 4, spread: 0.14, hz: 420, gain: 0.3, decay: 0.05, at: 0.03 })
      if (heated) addFlame(out, rng, { gain: 1.2, hold: 0.32 })
    },
  },
  /** 추가 한 바퀴 돈다. 낮은 바람과 고리의 짤랑임 */
  whirl: {
    ...{ seconds: [0.36, 0.42], peakDb: -10.4 },
    draw(out, rng, heated) {
      const long = 0.34
      const swell = (t: number) => Math.sin(Math.PI * Math.min(t / long, 1)) ** 1.6
      addNoise(out, rng, {
        hz: (t) => 210 + 330 * swell(t),
        gain: (t) => 2.4 * swell(t),
        ...{ q: 0.9, pass: 'band' },
      })
      addThump(out, { hz: 62, gain: 0.9, hold: 0.24, at: 0.1 })
      addLinks(out, rng, { from: 0.03, to: 0.28, count: 6, gain: 0.5 })
      if (heated) addFlame(out, rng, { gain: 1.1, hold: 0.3 })
    },
  },
  /** 사슬이 풀려 나갔다가 묵직하게 당겨진다 */
  haul: {
    ...{ seconds: [0.78, 0.86], peakDb: -8.4 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 1000, gain: 2, hold: 0.03 })
      addThump(out, { hz: 66, gain: 0.9, hold: 0.22 })
      addLinks(out, rng, { from: 0.02, to: 0.42, count: 15, gain: 0.75 })
      hush(out, 0.44, 0.012)
      addThump(out, { hz: 44, gain: 1.6, hold: 0.34, at: 0.44 })
      addBulk(out, rng, { hz: 125, gain: 1.7, hold: 0.24, at: 0.44 })
      addBody(out, rng, { material: 'plate', hz: 147, gain: 1.1, decay: 0.24, at: 0.44 })
      if (heated) addFlame(out, rng, { gain: 1.6, hold: 0.6, at: 0.05 })
    },
  },
  /** 쇠그물이 땅을 덮고 둘레의 추가 박힌다 */
  net: {
    ...{ seconds: [0.72, 0.8], peakDb: -8.2 },
    draw(out, rng, heated) {
      addThump(out, { hz: 50, gain: 1.3, hold: 0.42 })
      addBulk(out, rng, { hz: 150, gain: 1.4, hold: 0.22 })
      addLinks(out, rng, { from: 0, to: 0.2, count: 14, gain: 0.8, hz: 460 })
      for (const at of [0.12, 0.17, 0.25]) {
        addThump(out, { hz: 70, gain: 0.7, hold: 0.18, at })
        addClick(out, rng, { hz: 700, gain: 1.3, hold: 0.03, at })
      }
      if (heated) addFlame(out, rng, { gain: 1.5, hold: 0.6 })
    },
  },
  /** 끌려온 것들이 맞부딪거나 그물이 터진다 */
  crash: {
    ...{ seconds: [0.74, 0.86], peakDb: -5.8 },
    draw(out, rng, heated) {
      addClick(out, rng, { hz: 1300, gain: 4.2, hold: 0.04 })
      addThump(out, { hz: 45, gain: 1.6, hold: 0.56 })
      addBulk(out, rng, { hz: 130, gain: 2, hold: 0.3 })
      for (const [hz, at] of [
        [139, 0],
        [186, 0.022],
        [233, 0.05],
      ]) {
        addBody(out, rng, { material: 'plate', hz, gain: 1.1, decay: 0.3, jitter: 0.04, at })
      }
      addLinks(out, rng, { from: 0.05, to: 0.4, count: 9, gain: 0.4 })
      if (heated) addFlame(out, rng, { hz: 330, gain: 2, hold: 0.7 })
    },
  },
  /** 한 줄로 베어 지난다. 바람이 먼저 가고 쇠가 갈린다 */
  dash: {
    ...{ seconds: [0.44, 0.52], peakDb: -9.2 },
    draw(out, rng, heated) {
      addCut(out, rng, 1.1, 0)
      const blade = { material: 'bar', contact: 0.0009, jitter: 0.006, bright: 0.45 } as const
      addBody(out, rng, { ...blade, hz: 293.66, gain: 0.6, decay: 0.28, at: 0.01 })
      addNoise(out, rng, {
        ...{ hz: glide(900, 260, 0.3), gain: (t) => 1.3 * struck(0.01, 0.34)(t) },
        ...{ q: 0.9, pass: 'band' },
      })
      if (heated) addFlame(out, rng, { gain: 1.2, hold: 0.4 })
    },
  },
  /** 날 열둘이 손을 떠난다 */
  fan: {
    ...{ seconds: [0.46, 0.54], peakDb: -9.6 },
    draw(out, rng, heated) {
      for (let i = 0; i < 6; i++) {
        const at = 0.022 * i + between(rng, 0, 0.008)
        addClick(out, rng, { hz: 1500, gain: 1.1, hold: 0.018, at })
        const blade = { material: 'bar', contact: 0.0012, jitter: 0.02, bright: 0.4 } as const
        addBody(out, rng, { ...blade, hz: 330 + 24 * i, gain: 0.35, decay: 0.1, at })
      }
      addNoise(out, rng, {
        ...{ hz: glide(1100, 330, 0.3), gain: (t) => 1.9 * struck(0.02, 0.34)(t) },
        ...{ q: 0.9, pass: 'band' },
      })
      addThump(out, { hz: 68, gain: 1.1, hold: 0.26 })
      addBulk(out, rng, { hz: 170, gain: 0.8, hold: 0.14 })
      if (heated) addFlame(out, rng, { gain: 1.2, hold: 0.4 })
    },
  },
  /** 열두 번 가운데 한 번. 잇달아 울리므로 아주 짧다 */
  cut: {
    ...{ seconds: [0.26, 0.3], peakDb: -10.6 },
    draw(out, rng, heated) {
      addCut(out, rng, 1, 0)
      if (heated) addFlame(out, rng, { gain: 0.8, hold: 0.22 })
    },
  },
  /** 마지막 한 번. 세 번 갈리며 땅을 때린다 */
  lastCut: {
    ...{ seconds: [0.72, 0.84], peakDb: -5.6 },
    draw(out, rng, heated) {
      addCut(out, rng, 0.8, 0)
      addCut(out, rng, 0.9, 0.045)
      hush(out, 0.1, 0.012)
      addCut(out, rng, 1.6, 0.1)
      addThump(out, { hz: 45, gain: 1.7, hold: 0.52, at: 0.1 })
      addBulk(out, rng, { hz: 128, gain: 1.8, hold: 0.28, at: 0.1 })
      addChime(out, rng, { hz: 146.83, gain: 0.8, decay: 0.6, beat: 5, at: 0.1 })
      if (heated) addFlame(out, rng, { gain: 1.8, hold: 0.6, at: 0.1 })
    },
  },
}

export const jobSkillStrike = (kind: JobSkillKind, heated: boolean, rng: RngState): Wave | Clip =>
  drawSketch(SKETCHES[kind], heated, rng)

type Blow = Extract<CueVariant, { blow: StrikeJob }>
const TONES: Record<StrikeTone, number> = { cold: 0, hot: 1, critical: 2 }

/** 세 직업의 약공격과 강공격이 맞은 소리. 음은 담금장이와 같은 음계다 */
export function jobBlow({ cue, blow, note, tone }: Blow, rng: RngState): Wave | Clip {
  const step = TONES[tone]
  const isHeavy = cue === 'cue.heavyHit'
  const hz = HIT_NOTES[note]
  const lift = (hz / HIT_NOTES[0]) ** 0.7
  if (isHeavy) {
    const out = createWave(0.86 + 0.12 * step)
    addStrike(out, rng, { hz: 1050, gain: 3, ms: 13 })
    addForce(out, { from: 165, to: 48, gain: 1.6, decay: 0.55, hold: 0.06, drive: 3 })
    addBulk(out, rng, { hz: 125, gain: 1.6, hold: 0.32 })
    const low = { material: 'bell', contact: 0.003, jitter: 0.005, bright: 0.4 } as const
    addBody(out, rng, { ...low, hz: hz / 2, gain: 1, decay: 0.8 })
    if (blow === 'bellows') {
      addWhoomp(out, rng, 1.3, 0.75)
      addFlame(out, rng, { hz: 320, gain: 2 + step, hold: 0.8, at: 0.02 })
    } else if (blow === 'chain') {
      addBody(out, rng, { material: 'plate', hz: 118, gain: 2, decay: 0.42, jitter: 0.03 })
      addLinks(out, rng, { from: 0.05, to: 0.5, count: 12, gain: 0.7 })
      const stone = { material: 'drum', spread: 0.36, decay: 0.07 } as const
      addScraps(out, rng, { ...stone, count: 10, hz: 320, gain: 0.8, at: 0.04 })
    } else {
      addCut(out, rng, 1.3, 0)
      addCut(out, rng, 1.3, 0.05)
      const blade = { material: 'bar', contact: 0.0009, jitter: 0.005, bright: 0.45 } as const
      addBody(out, rng, { ...blade, hz, gain: 0.9 * lift, decay: 0.4, at: 0.05 })
    }
    if (step && blow !== 'bellows') addFlame(out, rng, { gain: 1.2, hold: 0.6 })
    press(out, 0.3, 3)
    return finish(out, { peakDb: -4.9 + 0.35 * step, drive: 3.2, lowCut: 34, fadeOut: 0.16 })
  }
  const long = { bellows: 0.3, chain: 0.32, edge: 0.2 }[blow]
  const out = createWave(long + 0.03 * step)
  if (blow === 'bellows') {
    addClick(out, rng, { hz: 850, gain: 1.6, hold: 0.03 })
    addWhoomp(out, rng, 0.95, 0.24)
    addBody(out, rng, { material: 'bar', hz: hz / 2, gain: 0.7 * lift, decay: 0.16, bright: 0.25 })
    addFlame(out, rng, { hz: 420, gain: 1.1 + 0.6 * step, hold: 0.26 })
  } else if (blow === 'chain') {
    addStrike(out, rng, { hz: 950, gain: 2, ms: 13 })
    addForce(out, { from: 185, to: 60, gain: 1.2, decay: 0.17 })
    addBody(out, rng, { material: 'plate', hz: 150, gain: 1.4, decay: 0.15, jitter: 0.03 })
    addBody(out, rng, { material: 'bar', hz, gain: 0.8 * lift, decay: 0.18, bright: 0.35 })
    addLinks(out, rng, { from: 0.03, to: 0.2, count: 5, gain: 0.45 })
  } else {
    addCut(out, rng, 0.9, 0)
    // 다른 손의 날이 바로 뒤따른다
    addCut(out, rng, 0.55, between(rng, 0.03, 0.038))
    addBody(out, rng, { material: 'bar', hz, gain: 0.7 * lift, decay: 0.1, bright: 0.4 })
  }
  if (step && blow !== 'bellows') addFlame(out, rng, { gain: 0.5 + 0.3 * step, hold: 0.2 })
  if (tone === 'critical') {
    addClick(out, rng, { hz: 1700, gain: 2.4, hold: 0.02, at: 0.012 })
    addScraps(out, rng, { count: 6, spread: 0.12, hz: 600, gain: 0.5, decay: 0.05, at: 0.02 })
  }
  press(out, 0.3, 2.4)
  // 불줄기와 끌날은 잇달아 울려 조금 작다
  const peakDb = (blow === 'chain' ? -7.8 : -8.8) + 0.8 * step
  return finish(out, { peakDb, drive: 2.4, lowCut: 45, fadeOut: 0.05 })
}
