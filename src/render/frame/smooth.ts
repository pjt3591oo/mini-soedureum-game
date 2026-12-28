// 뷰의 목표값을 화면의 값으로 따라가게 한다(05의 6.1절, 9.2절).
import { BELL_LIGHT, LAMP_LIGHT, MOON_LIGHT } from '../materials/palette.ts'
import { hexToLinear, normalizeLuminance, type Rgb } from '../post/toneMap.ts'

/** 빛 없는 돌 지면의 장면 선형 밝기 */
export const E0 = 0.025
/** 알베도를 곱하기 전의 빛 단위 */
export const I0 = E0 / 0.11

/** 환경광과 달빛에 곱하는 배율, 안개, 환경광 색. 색은 지역의 하늘빛(light/regionAir.ts) 위에 곱하는 색조라 걷힐수록 푸른 기가 빠진다. 값은 [미수복, 수복]이다(05의 9.1절) */
const SOOT = [
  { scale: [2.1, 2.3], fogStart: [10, 12], fogMax: [0.5, 0.4], ambient: hexToLinear('#8A8A8A') },
  { scale: [1.95, 2.15], fogStart: [8.5, 10], fogMax: [0.6, 0.5], ambient: hexToLinear('#858789') },
  { scale: [1.8, 1.98], fogStart: [7, 8.5], fogMax: [0.7, 0.6], ambient: hexToLinear('#80858A') },
  { scale: [1.65, 1.82], fogStart: [5, 6.5], fogMax: [0.8, 0.7], ambient: hexToLinear('#7B828A') },
] as const
const READABLE_SCALE = 2.6

const FOLLOW_SECONDS = 0.12
const STAGE_SECONDS = 4
const DISTRICT_SECONDS = 1.5
/** 배율, 안개 시작, 안개 최대량, 환경광 색 셋 */
const AIR_VALUES = 6

export interface FrameTarget {
  /** 0~100 */
  heat: number
  lightRadius: number
  sootStage: 0 | 1 | 2 | 3
  restored: boolean
  readable: boolean
}

export interface Smooth {
  /** 화면의 열기(0~100)와 종메 빛 반경 */
  readonly heat: number
  readonly radius: number
  readonly fogStart: number
  readonly fogMax: number
  /** 05의 5.1절의 빛 크기 */
  readonly bell: Float32Array<ArrayBuffer>
  readonly ambient: Float32Array<ArrayBuffer>
  readonly moon: Float32Array<ArrayBuffer>
  /** 목표를 따라간다. 처음 부르거나 `snap`이면 곧바로 맞춘다 */
  /** `now`는 세계의 시각(초)이다 */
  update(target: Readonly<FrameTarget>, now: number, snap: boolean): void
  /** 담금의 암전(05의 15.3절). `start`초에 시작해 `duration`초에 걸쳐 곧게 내려간다 */
  quench(start: number, duration: number): void
}

/** 휘도가 1인 종메 빛색을 `out`에 쓴다. 네 색을 선형 공간에서 직선으로 잇는다 */
export function writeBellColor(heat: number, out: Float32Array): void {
  let i = 0
  while (i < BELL_LIGHT.length - 2 && heat > BELL_LIGHT[i + 1].heat) i += 1
  const from = BELL_LIGHT[i]
  const to = BELL_LIGHT[i + 1]
  const t = Math.min(Math.max((heat - from.heat) / (to.heat - from.heat), 0), 1)
  for (let c = 0; c < 3; c++) out[c] = from.color[c] + (to.color[c] - from.color[c]) * t
  scaleToLuminance(out, 1)
}

function scaleToLuminance(color: Float32Array, want: number): void {
  const scale = want / (0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2])
  for (let c = 0; c < 3; c++) color[c] *= scale
}

const MOON = normalizeLuminance(MOON_LIGHT)
/** 가로등과 고정 불의 E0 배수에 곱하는 색 */
export const LAMP_COLOR = normalizeLuminance(LAMP_LIGHT).map((c) => I0 * c) as unknown as Rgb

export function createSmooth(): Smooth {
  const bell = new Float32Array(3)
  const ambient = new Float32Array(3)
  const moon = new Float32Array(3)
  const air = new Float32Array(AIR_VALUES)
  const from = new Float32Array(AIR_VALUES)
  const goal = new Float32Array(AIR_VALUES)
  let heat = 0
  let radius = 0
  let started = false
  let stage = -1
  let restored = false
  let elapsed = 0
  let duration = 0
  let last = 0
  const drop = { heat: 0, radius: 0, start: 0, duration: 0 }

  const setGoal = (target: Readonly<FrameTarget>) => {
    const soot = SOOT[target.sootStage]
    const side = target.restored ? 1 : 0
    goal[0] = soot.scale[side]
    goal[1] = soot.fogStart[side]
    goal[2] = soot.fogMax[side]
    for (let c = 0; c < 3; c++) goal[3 + c] = soot.ambient[c]
  }

  return {
    get heat() {
      return heat
    },
    get radius() {
      return radius
    },
    get fogStart() {
      return air[1]
    },
    get fogMax() {
      return air[2]
    },
    bell,
    ambient,
    moon,
    update(target, now, snap) {
      const seconds = started ? Math.max(now - last, 0) : 0
      last = now
      const jump = snap || !started
      const follow = jump ? 1 : 1 - Math.exp(-seconds / FOLLOW_SECONDS)
      if (jump) drop.duration = 0
      const dropped = now - drop.start
      if (dropped < drop.duration) {
        // 내려가기만 한다. 그 사이 목표가 올라도 다시 밝아지지 않는다
        const t = Math.max(dropped, 0) / drop.duration
        heat = Math.min(heat, drop.heat + (target.heat - drop.heat) * t)
        radius = Math.min(radius, drop.radius + (target.lightRadius - drop.radius) * t)
      } else if (drop.duration > 0) {
        drop.duration = 0
        heat = Math.min(heat, target.heat)
        radius = Math.min(radius, target.lightRadius)
      } else {
        heat += (target.heat - heat) * follow
        radius += (target.lightRadius - radius) * follow
      }

      if (stage !== target.sootStage || restored !== target.restored) {
        // 지금 화면의 값에서 다시 출발한다. 경계를 오가도 튀지 않는다
        duration = stage !== target.sootStage ? STAGE_SECONDS : DISTRICT_SECONDS
        stage = target.sootStage
        restored = target.restored
        elapsed = 0
        from.set(air)
        setGoal(target)
      }
      started = true
      elapsed = jump ? duration : Math.min(elapsed + seconds, duration)
      const t = duration > 0 ? elapsed / duration : 1
      for (let i = 0; i < AIR_VALUES; i++) air[i] = from[i] + (goal[i] - from[i]) * t

      const scale = target.readable ? READABLE_SCALE : air[0]
      for (let c = 0; c < 3; c++) {
        ambient[c] = air[3 + c]
        moon[c] = I0 * 0.25 * scale * MOON[c]
      }
      scaleToLuminance(ambient, I0 * 0.75 * scale)
      writeBellColor(heat, bell)
      for (let c = 0; c < 3; c++) bell[c] *= I0
    },
    quench(start, duration) {
      Object.assign(drop, { heat, radius, start, duration })
    },
  }
}
