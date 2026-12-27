// 직업의 고유 스킬 열둘과 새 약공격의 효과(05의 13.8절). 사건은 frame/feedback.ts가 넘기고, 남아 도는 것은 뷰에서 읽는다.
// 불은 풀무잡이, 흙과 녹은 사슬꾼, 옅은 쇳빛은 날벼림이, 땅의 금과 김은 담금장이의 것이다. 청록은 적의 예고뿐이다.
import type { Scene } from 'three'
import { DASH, FLURRY, PULL } from '../../data/jobSkills.ts'
import { JOBS, jobHead } from '../../data/jobs.ts'
import { UNIQUE } from '../../data/uniques.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { SkillId } from '../../shared/ids.ts'
import { DEFAULT_JOB, isJobSkill, type JobFieldData, type JobId } from '../../shared/jobs.ts'
import type { DeepReadonly, SimEvent } from '../../shared/types.ts'
import type { Burst } from '../frame/statusPuffs.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import { type BlessingFx, createBlessingFx } from './blessingFx.ts'
import { type BranchFx, createBranchFx } from './branchFx.ts'
import type { GlowEdge } from './glowEdge.ts'
import { createJobMarks, type JobMarkKind, type JobMarkShape } from './jobMarks.ts'
import { createJobStreaks } from './jobStreaks.ts'
import { createRingerFx } from './ringerFx.ts'
import { createSetFx, type SetFx } from './setFx.ts'
import type { Branch } from './skillMarks.ts'
import { createUniqueFx, type UniqueFx } from './uniqueFx.ts'

type Swing = Extract<SimEvent, { type: 'swingStarted' }>
type Struck = Extract<SimEvent, { type: 'skillStruck' }>
type Used = Extract<SimEvent, { type: 'skillUsed' }>
type Hit = Extract<SimEvent, { type: 'hitLanded' }>
type Ended = Extract<SimEvent, { type: 'projectileEnded' }>
type Field = DeepReadonly<JobFieldData>

/** 남아 도는 것이 켜지고 꺼지는 틱 */
const FADE = { rise: 10, fall: 24 }
/** 바닥의 자국이 남는 틱 */
const LIFE = {
  ...{ slam: 84, again: 56, steam: 70, splat: 54, burst: 66, pull: 60, dent: 46, quake: 66 },
  ...{ sweep: 30, edge: 20, fan: 60, last: 74, shock: 40, scorch: 44, dash: 50, thrust: 36 },
}
/** 손과 무기가 놓이는 높이(m) */
const HAND = 1.05
/** 불의 담. 혀의 간격(m)과 키, 다 번지는 틱 */
const WALL = { gap: 0.36, tall: 1.75, spread: 16 }
/** 불비가 내리는 동안 늘 떨어지는 것. 수, 높이, 한 번 떨어지는 초 */
const RAIN = { drops: 12, height: 8, seconds: 0.55 }
/** 추가 한 바퀴를 도는 틱(actors/rigs/chainer.ts) */
const WHIRL_TURN = 15
/** 끌려오는 사슬은 한 번에 이만큼만 그린다 */
const MOST_CHAINS = 14
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const FIRST_LIGHT = 910_010
/** 사건이 켠 빛. 서서히 켜고 끈다(틱) */
const GLOW = { rise: 8, fall: 34 }
/** 여러 번 치는 스킬. 칠 때마다 화면을 밀지 않는다 */
const REPEATS: ReadonlySet<SkillId> = new Set<SkillId>([
  ...(['skill.emberRain', 'skill.chainWhirl', 'skill.edgeFlurry', 'skill.fireWall'] as const),
  'skill.fullForge',
])
export const isRepeating = (skill: SkillId | null) => skill !== null && REPEATS.has(skill)

const jobOf = (view: RenderView): JobId => view.run?.job ?? DEFAULT_JOB
/** 0~1. 칸과 순번으로만 정해져 프레임마다 같다 */
const scatter = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}

export interface JobFx {
  /** 싸움을 바꾸는 이름쇠의 효과 */
  readonly uniques: Pick<UniqueFx, 'fired' | 'fell'>
  /** 셋째 갈래가 제 꼴로 친 것 */
  readonly branches: Pick<BranchFx, 'fired'>
  /** 벌의 효과 */
  readonly sets: Pick<SetFx, 'fired' | 'completed' | 'passed'>
  /** 바닥 없는 거푸집의 덕 */
  readonly blessings: Pick<BlessingFx, 'fired' | 'taken'>
  /** 새 직업의 휘두름. 자국은 판정 틱에 남긴다 */
  swing(event: Swing, job: JobId): void
  used(event: Used, branch: Branch, burst: Burst): void
  /** 고유 스킬이 터졌다. 화면을 미는 세기를 0~1로 돌려준다 */
  struck(event: Struck, branch: Branch, burst: Burst): number
  /** 고유 스킬이나 새 약공격이 맞았다 */
  hit(event: Hit, view: RenderView, burst: Burst): void
  ended(event: Ended, burst: Burst): void
  /** 적의 것이 남기는 바닥 자국(frame/delvePuffs.ts). splat은 그을음과 식는 쇳물, quake는 갈라진 땅이다 */
  dent(
    kind: 'splat' | 'quake',
    tick: number,
    x: number,
    z: number,
    radius: number,
    heat: number,
  ): void
  /** 적의 것이 앞으로 밀고 간 충격. shock은 부채(half는 반각), shockLane은 띠(half는 반폭)다 */
  scar(
    kind: 'shock' | 'shockLane',
    tick: number,
    at: { x: number; z: number; facing: number; long: number; half: number },
  ): void
  update(view: RenderView, alpha: number): void
  lights(out: PointLightRequest[]): void
  dispose(): void
}

export function createJobFx(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
  edge?: GlowEdge,
): JobFx {
  const marks = createJobMarks(scene, shared, edge)
  const streaks = createJobStreaks(scene, shared, edge)
  /** 아직 판정에 이르지 않은 휘두름 */
  const swing = { at: -1, job: DEFAULT_JOB as JobId, event: null as Swing | null }
  /** 마지막에 쓴 고유 스킬과, 그 뒤로 터진 수 */
  const cast = { skill: null as SkillId | null, heated: false, count: 0, tick: 0, chains: 0 }
  const body = { x: 0, y: 0, z: 0 }
  const at: JobMarkShape = { x: 0, z: 0, facing: 0, long: 1, half: 1 }
  const place = (x: number, z: number, facing: number, long: number, half: number) => {
    at.x = x
    at.z = z
    at.facing = facing
    at.long = long
    at.half = half
    return at
  }
  /** 사건이 켠 빛 */
  const glows = Array.from({ length: 3 }, () => ({ x: 0, y: 0, z: 0, born: -1e9, power: 0 }))
  let nextGlow = 0
  const glow = (tick: number, x: number, z: number, power: number) => {
    const one = glows[nextGlow]
    nextGlow = (nextGlow + 1) % glows.length
    one.x = x
    one.y = heightAt(x, z) + 1
    one.z = z
    one.born = tick
    one.power = power
  }
  /** 이 프레임에 켤 빛. 객체를 다시 쓴다 */
  const lamps = Array.from(
    { length: 8 },
    (_, i): PointLightRequest => ({
      ...{ id: FIRST_LIGHT + i, source: 'ember', x: 0, y: 0, z: 0 },
      ...{ color: 'red', radius: 4, intensity: 0 },
    }),
  )
  let lit = 0
  const lamp = (x: number, y: number, z: number, radius: number, intensity: number) => {
    if (lit >= lamps.length || intensity <= 0.01) return
    const one = lamps[lit]
    one.x = x
    one.y = y
    one.z = z
    one.radius = radius
    one.intensity = intensity
    lit += 1
  }

  /** 앞으로 뻗는 불줄기 하나. 땅을 따라 기운다 */
  const jet = (
    tick: number,
    life: number,
    x: number,
    z: number,
    facing: number,
    long: number,
    half: number,
    heat: number,
  ) => {
    const [c, s] = [Math.cos(facing), Math.sin(facing)]
    const [ax, az, bx, bz] = [x + 0.75 * c, z + 0.75 * s, x + long * c, z + long * s]
    const [ay, by] = [heightAt(ax, az) + HAND, heightAt(bx, bz) + 0.6]
    streaks.add('jet', tick, life, ax, ay, az, bx, by, bz, half, heat)
    // 속불. 짧고 가늘고 더 뜨겁다
    const t = 0.72
    streaks.add(
      ...(['jet', tick, life, ax, ay + 0.04, az] as const),
      ...([ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t] as const),
      ...([0.5 * half, Math.min(heat + 0.5, 1.2)] as const),
    )
  }
  const uniques = createUniqueFx({ marks, streaks, heightAt, glow, jet })
  const branches = createBranchFx({ marks, streaks, heightAt, glow, jet })
  const sets = createSetFx({ marks, streaks, heightAt, glow, jet })
  const blessings = createBlessingFx({ marks, streaks, heightAt, glow, jet })
  const ringer = createRingerFx({ marks })
  /** 몸이 휘두른 높이의 휜 칼금 */
  const slash = (
    tick: number,
    life: number,
    x: number,
    z: number,
    turn: number,
    long: number,
    width: number,
    lean: number,
    heat: number,
  ) => {
    const [c, s] = [0.5 * long * Math.cos(turn), 0.5 * long * Math.sin(turn)]
    const y = heightAt(x, z) + 0.95
    streaks.add(
      ...(['slash', tick, life, x - c, y - lean, z - s] as const),
      ...([x + c, y + lean, z + s, width, heat] as const),
    )
  }
  const chainTo = (
    tick: number,
    life: number,
    from: Readonly<{ x: number; z: number }>,
    x: number,
    z: number,
    stop: number,
    heat: number,
  ) => {
    const away = Math.hypot(x - from.x, z - from.z) || 1
    const share = Math.min(stop / away, 1)
    const y = heightAt(from.x, from.z) + HAND
    const one = streaks.add(
      ...(['chain', tick, life, from.x, y, from.z, x, heightAt(x, z) + 0.7, z, 0.17] as const),
      heat,
    )
    one.cx = from.x + (x - from.x) * share
    one.cz = from.z + (z - from.z) * share
    one.cy = heightAt(one.cx, one.cz) + 0.7
    one.move = PULL.pullTicks
  }

  /** 새 약공격과 강공격이 판정에 이르렀다 */
  const land = ({ kind, step, head, reach }: Swing, job: JobId, view: RenderView, tick: number) => {
    const { x, z } = body
    const { facing, heat } = view.player
    const hot = heat / 1000
    const isHeavy = kind === 'heavy'
    const shape = isHeavy ? JOBS[job].heavy.shape : jobHead(job, head).light[step]
    if (job === 'job.bellows') {
      if (shape.kind === 'lane') {
        const long = Math.min(reach ?? shape.length, shape.length)
        const half = shape.width / 2
        const life = isHeavy ? 34 : head === 'head.twin' ? 17 : 22
        if (head === 'head.twin' && !isHeavy) {
          // 두 주둥이가 나란히 뿜는다
          for (const side of [-1, 1]) {
            const [ox, oz] = [-0.3 * side * Math.sin(facing), 0.3 * side * Math.cos(facing)]
            jet(tick, life, x + ox, z + oz, facing, long, 0.62 * half, hot)
          }
        } else jet(tick, life, x, z, facing, long, 1.15 * half, isHeavy ? hot + 0.3 : hot)
        marks.add(...lane('scorch', tick, x, z, facing, long, half), hot, isHeavy ? 1 : 0)
      } else if (shape.kind === 'sector') {
        const half = (shape.degrees * Math.PI) / 360
        const long = Math.min(reach ?? shape.radius, shape.radius)
        const count = Math.max(Math.round(shape.degrees / 20), 3)
        for (let i = 0; i < count; i++) {
          const turn = facing + half * ((2 * i + 1) / count - 1)
          const wide = (1.2 * half * long) / count
          const late = Math.abs(i - (count - 1) / 2) * 1.2
          jet(tick + late, 22, x, z, turn, long * (0.94 + 0.06 * scatter(tick + i, 1)), wide, hot)
          marks.add(...lane('scorch', tick + late, x, z, turn, long, wide), hot, 0)
        }
      }
      return
    }
    if (job === 'job.chain') {
      if (isHeavy) {
        const long = shape.kind === 'circle' ? shape.radius : 5
        marks.add('quake', tick, LIFE.quake, place(x, z, facing, long, Math.PI), hot, 0)
        return
      }
      if (shape.kind !== 'sector') return
      const half = Math.min((shape.degrees * Math.PI) / 360, Math.PI)
      const way = step === 1 ? 2 : 1
      const where = place(x, z, facing, shape.radius, half)
      marks.add('chainSweep', tick, LIFE.sweep, where, hot, way)
      // 추가 끝나는 자리의 땅을 때린다. 세게 휘두른 셋째 타는 앞에, 나머지는 도는 쪽의 끝에 떨어진다
      const turn = step === 2 ? 0 : (way === 2 ? 0.55 : -0.55) * Math.min(half, 1.6)
      const [c, s] = [Math.cos(facing + turn), Math.sin(facing + turn)]
      const [px, pz] = [x + 0.92 * shape.radius * c, z + 0.92 * shape.radius * s]
      const big =
        (head === 'head.broad' ? 1.5 : head === 'head.twin' ? 1 : 1.2) + 0.3 * +(step === 2)
      marks.add('dent', tick + 1, LIFE.dent, place(px, pz, facing, big, Math.PI), hot, 0)
      return
    }
    if (isHeavy) {
      const [long, wide] = shape.kind === 'lane' ? [shape.length, shape.width] : [5.5, 1.8]
      marks.add('thrust', tick, LIFE.thrust, place(x, z, facing, long, wide / 2), hot, 0)
      cutAlong(tick, 16, x, z, facing, long, 0.45, hot)
      return
    }
    if (shape.kind !== 'sector') return
    const half = Math.min((shape.degrees * Math.PI) / 360, Math.PI)
    const way = step === 1 ? 2 : 1
    marks.add('edgeSweep', tick, LIFE.edge, place(x, z, facing, shape.radius, half), hot, way)
  }
  const lane = (
    kind: JobMarkKind,
    tick: number,
    x: number,
    z: number,
    facing: number,
    long: number,
    half: number,
  ) => [kind, tick, LIFE.scorch, place(x, z, facing, long, half)] as const
  /** 몸이 지나간 곧은 금 */
  const cutAlong = (
    tick: number,
    life: number,
    x: number,
    z: number,
    facing: number,
    long: number,
    width: number,
    heat: number,
  ) => {
    const [bx, bz] = [x + long * Math.cos(facing), z + long * Math.sin(facing)]
    const [ay, by] = [heightAt(x, z) + 0.95, heightAt(bx, bz) + 0.95]
    streaks.add('cut', tick, life, x, ay, z, bx, by, bz, width, heat)
  }

  const showOf = ({ left, total }: Field, alpha: number) =>
    Math.min((total - left + alpha) / FADE.rise, Math.max(left - alpha, 0) / FADE.fall, 1)

  /** 밀려가는 담이 놓인 자리 */
  const walked = { gen: -1, x: 0, z: 0 }
  const drawWall = (field: Field, now: number, show: number, index: number) => {
    const { x, z, facing, radius, heated, branch, total, left } = field
    const isRing = branch === 'b'
    const hot = heated ? 1 : 0
    const seed = field.gen % 97
    const age = 1 - left / total
    const [c, s] = [Math.cos(facing), Math.sin(facing)]
    if (isRing) marks.put('wallRing', place(x, z, 0, radius, Math.PI), age, show, hot, seed, 2)
    else {
      const where = place(x - radius * c, z - radius * s, facing, 2 * radius, 0.8)
      marks.put('wall', where, age, show, hot, seed, branch === 'a' ? 1 : 0)
    }
    // 밀려가는 담은 나아가는 쪽으로 불길이 눕고 뒤에 숯 띠가 남는다
    let [leanX, leanZ] = [0, 0]
    if (branch === 'c') {
      if (walked.gen !== field.gen) Object.assign(walked, { gen: field.gen, x, z })
      const [gx, gz] = [x - walked.x, z - walked.z]
      const gone = Math.hypot(gx, gz)
      if (gone > 0.4) {
        leanX = (0.8 * gx) / gone
        leanZ = (0.8 * gz) / gone
        const long = Math.min(gone, 4.5)
        const [bx, bz] = [x - (long * gx) / gone, z - (long * gz) / gone]
        const trail = place(bx, bz, Math.atan2(gz, gx), long, radius)
        marks.put('charred', trail, 0.22, show, hot, seed, 0)
      }
    }
    const around = isRing ? 2 * Math.PI * radius : 2 * radius
    const count = Math.round(around / WALL.gap)
    const lived = total - left
    for (let i = 0; i < count; i++) {
      const t = (i + 0.15 + 0.7 * scatter(i, seed)) / count
      // 가운데에서 양 끝으로 번진다
      const late = isRing ? t : Math.abs(2 * t - 1)
      const up = Math.min(Math.max((lived - WALL.spread * late) / 12, 0), 1)
      if (up === 0) continue
      const across = (scatter(i, seed + 3) - 0.5) * 1
      let [px, pz] = [0, 0]
      if (isRing) {
        const turn = 2 * Math.PI * t
        px = x + (radius + across) * Math.cos(turn)
        pz = z + (radius + across) * Math.sin(turn)
      } else {
        const along = (2 * t - 1) * radius
        px = x + along * c - across * s
        pz = z + along * s + across * c
      }
      // 셋에 하나는 높이 솟는다. 고르면 울타리로 보인다
      const big = i % 3 === 0 ? 1 : 0.62
      const sway = 0.88 + 0.12 * Math.sin(now * 0.16 + 7 * scatter(i, seed + 5))
      const tall = WALL.tall * (heated ? 1.25 : 1) * big * (0.75 + 0.4 * scatter(i, seed + 7))
      const y = heightAt(px, pz) - 0.04
      const height = tall * sway * up * (0.4 + 0.6 * show)
      const wide = 0.42 * big + 0.12
      streaks.put(
        ...(['flame', px, y, pz, px + leanX, y + height, pz + leanZ, wide, 0] as const),
        ...([scatter(i, seed + 9), hot, show * 0.92] as const),
      )
    }
    const y = heightAt(x, z) + 0.9
    if (index > 1) return
    if (isRing) return lamp(x, y, z, radius + 3, 0.8 * show)
    lamp(x - 0.5 * radius * c, y, z - 0.5 * radius * s, 4.6, 0.7 * show)
    lamp(x + 0.5 * radius * c, y, z + 0.5 * radius * s, 4.6, 0.7 * show)
  }

  const drawRain = (field: Field, now: number, show: number) => {
    const { x, z, radius, heated, branch, total, left, gen } = field
    const hot = heated ? 1 : 0
    const kind = branch === 'a' ? 1 : branch === 'b' ? 2 : 0
    marks.put(
      ...(['rain', place(x, z, 0, radius, Math.PI), 1 - left / total, show] as const),
      ...([heated ? 1 : 0, gen % 97, kind] as const),
    )
    if (branch === 'c') {
      // 따라오는 비의 테. 움직이는 동안에도 어디까지 내리는지 읽힌다
      for (let i = 0; i < 3; i++) {
        const turn = 0.02 * now + (i * 2 * Math.PI) / 3
        const [ax, az] = [x + radius * Math.cos(turn), z + radius * Math.sin(turn)]
        const [bx, bz] = [x + radius * Math.cos(turn + 0.5), z + radius * Math.sin(turn + 0.5)]
        const [ay, by] = [heightAt(ax, az) + 0.25, heightAt(bx, bz) + 0.25]
        streaks.put('ember', ax, ay, az, bx, by, bz, 0.16, 0, scatter(i, 3), hot, 0.8 * show)
      }
    }
    // 판정과 상관없이 하늘에서 듣는 불티. 그 자리에 무엇이 오는지 미리 알린다
    for (let i = 0; i < RAIN.drops; i++) {
      const clock = now / TICKS_PER_SEC / RAIN.seconds + scatter(i, gen)
      const turn = Math.floor(clock)
      const t = clock - turn
      const away = radius * Math.sqrt(scatter(i + 17 * turn, gen + 1))
      const angle = 2 * Math.PI * scatter(i + 17 * turn, gen + 2)
      const [px, pz] = [x + away * Math.cos(angle), z + away * Math.sin(angle)]
      const y = heightAt(px, pz) + RAIN.height * (1 - t)
      const long = branch === 'b' ? 1.7 : 1.3
      streaks.put(
        ...(['ember', px + 0.3 * long, y + long, pz - 0.2 * long, px, y, pz, 0.13] as const),
        ...([0, scatter(i, 5), heated ? 1 : 0, show * Math.min(4 * t, 1)] as const),
      )
    }
    lamp(x, heightAt(x, z) + 1.6, z, radius + 1.5, 0.55 * show)
  }

  /** 몸을 따라 도는 셋 */
  const drawAround = (field: Field, now: number, show: number, facing: number) => {
    const { skill, radius, heated, branch, total, left, gen } = field
    const kind = branch === 'a' ? 1 : branch === 'b' ? 2 : 0
    const age = 1 - left / total
    const hot = heated ? 1 : 0
    const { x, y, z } = body
    if (skill === 'skill.fullForge') {
      marks.put('forge', place(x, z, 0, 2, Math.PI), age, show, hot, gen % 97, kind)
      // 어깨에서 이는 불길
      // 타오르는 화덕은 늘어난 시간만큼 불길이 크다
      const grown = branch === 'c' ? Math.min(total / 600, 1) : 0
      for (let i = 0; i < 5 + Math.round(5 * grown); i++) {
        const turn = i * GOLDEN + 0.05 * now
        const [px, pz] = [x + 0.5 * Math.cos(turn), z + 0.5 * Math.sin(turn)]
        const tall = 0.7 + 0.6 * grown + 0.35 * Math.sin(now * 0.13 + 2 * i)
        const at = [px, y + 0.35, pz, px, y + 0.35 + tall, pz] as const
        streaks.put('flame', ...at, 0.2, 0, scatter(i, 3), hot, 0.55 * show)
      }
      return lamp(x, y + 1.2, z, 4.4, 0.6 * show)
    }
    if (skill === 'skill.chainWhirl') {
      marks.put('whirl', place(x, z, facing, radius, Math.PI), age, show, hot, gen % 97, kind)
      const count = branch === 'a' ? 5 : 3
      for (let i = 0; i < count; i++) {
        const isInner = i >= 3
        const away = radius * (isInner ? 0.62 : 0.8 + 0.06 * i)
        // 추와 같은 쪽, 같은 빠르기로 돈다
        const turn =
          facing - (2 * Math.PI * now) / WHIRL_TURN + (i * 2 * Math.PI) / (isInner ? 2 : 3)
        const [a, b] = [turn + 1.05, turn]
        const up = y + 0.55 + 0.35 * i * (isInner ? 0.4 : 1)
        // 감아 돌리기의 바람은 안으로 감긴다
        const into = branch === 'b' ? 0.62 : 1
        streaks.put(
          'wind',
          ...([x + away * Math.cos(a), up, z + away * Math.sin(a)] as const),
          ...([x + into * away * Math.cos(b), up, z + into * away * Math.sin(b)] as const),
          ...([0.75, 0.35, scatter(i, 11), hot, show] as const),
        )
      }
      return
    }
    marks.put('flurry', place(x, z, 0, 0.6 * radius, Math.PI), age, show, hot, gen % 97, kind)
  }

  const drawFields = (view: RenderView, now: number, worldNow: number) => {
    const fields = view.jobFields
    if (!fields) return
    let walls = 0
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i]
      if (!field.alive) continue
      const show = showOf(field, 0)
      if (show <= 0 || (field.unique && uniques.field(field, show))) continue
      if (field.skill === 'skill.fireWall') drawWall(field, worldNow, show, walls++)
      else if (field.skill === 'skill.emberRain') drawRain(field, worldNow, show)
      else if (field.skill === 'skill.ironBind') {
        const kind = field.branch === 'a' ? 1 : field.branch === 'b' ? 2 : 0
        const where = place(field.x, field.z, 0.4, field.radius, Math.PI)
        const age = 1 - field.left / field.total
        const seen = Math.min(field.left / 14, 1)
        marks.put('net', where, age, seen, field.heated ? 0.8 : 0, field.gen % 97, kind)
      } else drawAround(field, now, show, view.player.facing)
    }
  }

  const drawShots = ({ projectiles, time, run }: RenderView, alpha: number, now: number) => {
    const t = (time.worldTickAge + alpha) / time.worldTickSpan
    for (let i = 0; i < projectiles.length; i++) {
      const { alive, id, x, y, z, px, py, pz, facing, split } = projectiles[i]
      if (!alive || !isJobSkill(id)) continue
      const [sx, sy, sz] = [px + (x - px) * t, py + (y - py) * t, pz + (z - pz) * t]
      const [c, s] = [Math.cos(facing), Math.sin(facing)]
      const hot = cast.heated ? 1 : 0
      const pick = run?.growth?.branches?.[id]
      const seed = scatter(i, 21)
      if (id === 'skill.fireball') {
        // 세 덩이는 작고, 꿰뚫는 덩이는 길고 가늘다
        const width = (split || pick === 'a' ? 0.5 : pick === 'b' ? 0.48 : 0.72) * (hot ? 1.2 : 1)
        const long = split ? 1.5 : pick === 'a' ? 1.9 : pick === 'b' ? 4.6 : 2.8
        const head = [sx + 0.6 * width * c, sy, sz + 0.6 * width * s] as const
        const tail = [sx - long * c, sy + 0.25, sz - long * s] as const
        streaks.put('fireball', ...tail, ...head, width, 0, seed, hot, 1)
        if (pick === 'b' && !split) {
          const [bx, bz] = [sx - 0.5 * long * c, sz - 0.5 * long * s]
          streaks.put('fireball', bx, sy, bz, ...head, 0.6 * width, 0, 1 - seed, 1, 1)
        }
        if (!split) lamp(sx, sy, sz, 3.6, pick === 'a' ? 0.45 : 0.75)
      } else {
        const long = split ? 0.9 : pick === 'b' ? 1.7 : 1.3
        streaks.put(
          ...(['blade', sx - long * c, sy, sz - long * s] as const),
          ...([sx + 0.3 * c, sy, sz + 0.3 * s, 0.17, 0, seed, hot, 1] as const),
        )
        if (pick === 'b' && !split) {
          // 돌아오는 날은 돌며 난다. 둘레에 휜 바람이 하나 더 있다
          const turn = 0.6 * now + 6 * seed
          const [ox, oz] = [0.5 * Math.cos(turn), 0.5 * Math.sin(turn)]
          streaks.put(
            ...(['slash', sx - ox, sy, sz - oz, sx + ox, sy, sz + oz] as const),
            ...([0.3, 0.25, seed, hot, 0.8] as const),
          )
        }
      }
    }
  }

  let last = Number.NEGATIVE_INFINITY
  return {
    uniques,
    branches,
    sets,
    blessings,
    dent(kind, tick, x, z, radius, heat) {
      marks.add(kind, tick, LIFE[kind], place(x, z, 0, radius, Math.PI), heat, 0)
    },
    scar(kind, tick, { x, z, facing, long, half }) {
      marks.add(kind, tick, LIFE.shock, place(x, z, facing, long, half), 0, 0)
    },
    swing(event, job) {
      swing.event = job === DEFAULT_JOB ? null : event
      swing.job = job
      swing.at = event.tick + event.hitTicks
    },
    used({ skill, heated, tick, x, z, facing }, branch, burst) {
      swing.event = null
      cast.skill = skill
      cast.heated = heated
      cast.count = 0
      cast.chains = 0
      cast.tick = tick
      if (skill === 'skill.leapSlam') {
        // 박차고 오른 자리
        const y = heightAt(x, z)
        burst('dust', tick + 5, x, y + 0.1, z, 1.2, 10, 40)
        burst('rustChip', tick + 5, x, y + 0.1, z, 0.7, 5, 30)
      } else if (skill === 'skill.edgeDash' && branch !== 1) {
        burst('dust', tick + 3, x - 0.3 * Math.cos(facing), heightAt(x, z) + 0.1, z, 0.8, 5, 30)
      }
    },
    struck({ skill, shape, tick, x, z, facing }, branch, burst) {
      if (cast.skill === skill) cast.count += 1
      const nth = cast.skill === skill ? cast.count : 2
      const hot = cast.skill === skill && cast.heated ? 1 : 0
      const y = heightAt(x, z)
      const radius = shape.kind === 'lane' ? shape.length : shape.radius
      const whole = place(x, z, facing, radius, Math.PI)
      switch (skill) {
        case 'skill.leapSlam': {
          const isAgain = nth > 1
          const life = isAgain ? LIFE.again : LIFE.slam
          marks.add('slam', tick, life, whole, hot, isAgain ? 3 : branch)
          burst('dust', tick, x, y + 0.12, z, 0.95 * radius, isAgain ? 12 : 26, 50)
          if (isAgain) return 0.3
          burst('rustChip', tick, x, y + 0.2, z, 0.6 * radius, 16, 46, 1.5)
          burst('smoke', tick + 3, x, y + 0.2, z, 0.35 * radius, 5, 64)
          if (hot) burst('flame', tick, x, y + 0.2, z, 0.5 * radius, 14, 40, 1.3)
          if (hot) glow(tick, x, z, 0.9)
          return 1
        }
        case 'skill.steamBurst':
          marks.add('steam', tick, LIFE.steam, whole, hot, branch)
          burst('steam', tick, x, y + 0.2, z, radius, 34, 64)
          burst('steam', tick, x, y + 0.9, z, 0.45 * radius, 10, 54)
          if (branch === 1) burst('spark', tick + 6, x, y + 0.8, z, 1.4, 12, 48)
          if (branch === 2) burst('ash', tick, x, y + 1, z, 0.8 * radius, 30, 70, 2)
          if (hot) burst('flame', tick, x, y + 0.2, z, 0.7 * radius, 16, 40)
          return 0.4
        case 'skill.fullForge':
          if (shape.kind === 'circle') {
            marks.add('quake', tick, 50, whole, 1, 0)
            burst('spark', tick, x, y + 0.6, z, 1.6, 26, 46)
            burst('flame', tick, x, y + 0.2, z, 1.4, 14, 44, 1.4)
            return 0.4
          }
          if (shape.kind === 'lane') {
            const where = place(x, z, facing, shape.length, shape.width / 2)
            marks.add('shockLane', tick, LIFE.shock, where, hot, 0)
          } else {
            const half = (shape.degrees * Math.PI) / 360
            marks.add('shock', tick, LIFE.shock, place(x, z, facing, radius, half), hot, 0)
          }
          for (let i = 1; i < 4; i++) {
            const far = (i * radius) / 3.4
            const [px, pz] = [x + far * Math.cos(facing), z + far * Math.sin(facing)]
            burst('dust', tick + 3 * i, px, heightAt(px, pz) + 0.1, pz, 0.8, 3, 34)
          }
          return 0
        case 'skill.fireball':
          marks.add('splat', tick, LIFE.burst, whole, hot, branch)
          if (radius === UNIQUE.splitCoal.radius) {
            // 갈라진 작은 덩이. 넷이 잇달아 터진다
            burst('flame', tick, x, y + 0.4, z, 0.6 * radius, 8, 34, 1.5)
            burst('spark', tick, x, y + 0.5, z, radius, 8, 34)
            return 0
          }
          burst('flame', tick, x, y + 0.5, z, 0.62 * radius, branch === 1 ? 10 : 20, 38, 1.7)
          burst('spark', tick, x, y + 0.6, z, radius, branch === 1 ? 10 : 22, 40)
          burst('smoke', tick + 4, x, y + 0.6, z, 0.5 * radius, branch === 1 ? 3 : 6, 66)
          glow(tick, x, z, branch === 1 ? 0.6 : 1)
          return branch === 1 ? 0.2 : 0.4
        case 'skill.fireWall':
          if (shape.kind === 'circle') burst('spark', tick, x, y + 0.3, z, radius, 20, 40)
          else {
            const half = 0.5 * radius
            const [px, pz] = [x + half * Math.cos(facing), z + half * Math.sin(facing)]
            burst('spark', tick, px, heightAt(px, pz) + 0.3, pz, half, 18, 40)
          }
          return 0.2
        case 'skill.emberRain':
          if (nth === 1) return 0
          marks.add('splat', tick, LIFE.splat, whole, hot, 0)
          streaks.add('ember', tick, 20, x + 2, y + 7, z - 1.4, x, y + 0.1, z, 0.34, hot)
          burst('spark', tick, x, y + 0.3, z, 0.8 * radius, 9, 32)
          burst('flame', tick, x, y + 0.2, z, 0.5 * radius, 6, 32, 1.4)
          return 0
        case 'skill.chainWhirl':
          if (nth % 2 === 1) burst('dust', tick, x, y + 0.1, z, 0.95 * radius, 8, 36)
          return 0
        case 'skill.weightPull': {
          if (nth > 1) {
            // 부딪힘. 끌려온 것들이 한자리에서 맞부딪는다
            marks.add('quake', tick, LIFE.quake, whole, hot, 0)
            burst('rustChip', tick, x, y + 0.7, z, radius, 16, 44, 1.5)
            burst('dust', tick, x, y + 0.1, z, radius, 14, 46)
            return 0.8
          }
          const half = shape.kind === 'sector' ? (shape.degrees * Math.PI) / 360 : Math.PI
          marks.add('pull', tick, LIFE.pull, place(x, z, facing, radius, half), hot, branch)
          // 맞은 적이 적어도 사슬이 부채로 뻗었다 감기는 것이 보인다
          const count = half > 3 ? 9 : 5
          for (let i = 0; i < count; i++) {
            const turn = facing + half * ((2 * i + 1) / count - 1)
            const far = radius * (0.86 + 0.14 * scatter(tick + i, 4))
            const [px, pz] = [x + far * Math.cos(turn), z + far * Math.sin(turn)]
            chainTo(tick, 22, body, px, pz, 1.4, hot)
          }
          burst('dust', tick + 4, x, y + 0.1, z, PULL.stop, 12, 44)
          return 0.5
        }
        case 'skill.ironBind':
          if (nth > 1) {
            marks.add('quake', tick, LIFE.quake, whole, 1, 0)
            burst('flame', tick, x, y + 0.3, z, 0.7 * radius, 18, 40, 1.5)
            burst('rustChip', tick, x, y + 0.4, z, 0.9 * radius, 22, 50, 1.6)
            burst('dust', tick, x, y + 0.1, z, radius, 18, 50)
            glow(tick, x, z, 0.9)
            return 0.8
          }
          burst('dust', tick + 2, x, y + 0.1, z, radius, 18, 44)
          burst('rustChip', tick + 2, x, y + 0.3, z, 0.95 * radius, 10, 36, 1.4)
          // 덮일 때 위에서 드리운 줄이 함께 내려앉는다
          for (let i = 0; i < 8; i++) {
            const turn = (i * Math.PI) / 4 + 0.2
            const [px, pz] = [x + radius * Math.cos(turn), z + radius * Math.sin(turn)]
            const side = [px, heightAt(px, pz) + 0.1, pz] as const
            streaks.add('chain', tick, 16, x, y + 2, z, ...side, 0.13, hot).move = 0
          }
          return 0.4
        case 'skill.edgeDash': {
          const [long, half] = shape.kind === 'lane' ? [shape.length, shape.width / 2] : [7, 1]
          const where = place(x, z, facing, long, half)
          if (nth > 1) {
            // 남은 날이 다시 벤다
            marks.add('dash', tick, LIFE.dash, where, 1, 0)
            cutAlong(tick, 20, x, z, facing, long, 0.8, 0.7)
            const [px, pz] = [x + 0.5 * long * Math.cos(facing), z + 0.5 * long * Math.sin(facing)]
            burst('spark', tick, px, heightAt(px, pz) + 0.5, pz, 0.45 * long, 16, 34)
            return 0.2
          }
          const life = branch === 2 ? DASH.edge.delay + 6 : LIFE.dash
          marks.add('dash', tick, life, where, hot, branch)
          cutAlong(tick, 24, x, z, facing, long, 0.62, hot)
          if (branch === 1) {
            const [px, pz] = [x + long * Math.cos(facing), z + long * Math.sin(facing)]
            slash(tick + 3, 24, px, pz, facing + 1.9, 2.2, 0.6, 0.35, hot)
          }
          return 0.3
        }
        case 'skill.bladeFan': {
          const half = shape.kind === 'sector' ? (shape.degrees * Math.PI) / 360 : Math.PI
          const life = branch === 2 ? 74 : LIFE.fan
          marks.add('fan', tick, life, place(x, z, facing, radius, half), hot, branch)
          burst('spark', tick, x, y + 1, z, 1, 8, 24)
          return 0.2
        }
        case 'skill.edgeFlurry': {
          const isLast = nth > 1 && branch === 2 && radius === FLURRY.last.radius
          if (isLast) {
            marks.add('last', tick, LIFE.last, whole, hot, 0)
            for (let i = 0; i < 4; i++) {
              slash(tick + i, 26, x, z, facing + (i * Math.PI) / 4, 1.7 * radius, 1.1, 0.3, hot)
            }
            burst('rustChip', tick, x, y + 0.6, z, 0.8 * radius, 18, 44, 1.4)
            burst('dust', tick, x, y + 0.1, z, radius, 14, 44)
            return 0.8
          }
          const turn = GOLDEN * nth + facing
          const [px, pz] = [x + 0.5 * Math.cos(facing), z + 0.5 * Math.sin(facing)]
          const lean = nth % 2 === 0 ? 0.45 : -0.45
          slash(tick, 20, px, pz, turn, 3.4, 0.85, lean, hot)
          if (branch === 1) slash(tick + 2, 18, px, pz, turn + 1.4, 2.6, 0.6, -lean, hot)
          return 0
        }
      }
      return 0
    },
    hit({ source, tick, x, z }, view, burst) {
      const y = heightAt(x, z)
      if (source === 'skill') {
        if (cast.skill === 'skill.weightPull' && cast.count === 0 && cast.chains < MOST_CHAINS) {
          cast.chains += 1
          chainTo(tick, 24, view.player, x, z, PULL.stop, cast.heated ? 1 : 0)
        } else if (cast.skill === 'skill.steamBurst' && cast.chains < MOST_CHAINS) {
          // 맞은 적의 김이 몸으로 돌아온다
          cast.chains += 1
          const { player } = view
          const up = heightAt(player.x, player.z) + 1.1
          const wisp = streaks.add('wind', tick + 4, 34, x, y + 1, z, x, y + 1, z, 0.4, 0.25)
          wisp.cx = player.x
          wisp.cy = up
          wisp.cz = player.z
          wisp.move = 22
        }
        return
      }
      if (source !== 'light') return
      const job = jobOf(view)
      if (job === 'job.chain') {
        // 추가 몸에 박힌다. 녹이 크게 튄다
        burst('rustChip', tick, x, y + 0.9, z, 1.1, 5, 32, 1.7)
        burst('dust', tick, x, y + 0.1, z, 0.8, 3, 30)
      } else if (job === 'job.bellows') burst('flame', tick, x, y + 0.7, z, 0.4, 3, 28, 1.3)
    },
    ended({ attack, tick, x, z }, burst) {
      if (attack !== 'skill.bladeFan') return
      burst('spark', tick, x, heightAt(x, z) + 0.8, z, 0.4, 2, 18)
    },
    update(view, alpha) {
      const { player, time } = view
      const now = time.tick + alpha
      const worldNow =
        time.tick - time.worldTickAge + (time.worldTickAge + alpha) / time.worldTickSpan
      body.x = player.px + (player.x - player.px) * alpha
      body.z = player.pz + (player.z - player.pz) * alpha
      body.y = heightAt(body.x, body.z)
      if (now < last) swing.event = null
      last = now
      if (swing.event && now >= swing.at) {
        const { event, job } = swing
        swing.event = null
        // 구르거나 맞아 끊긴 휘두름은 자국이 없다
        const { motion } = player
        if (motion.startsWith('light') || motion === 'heavy') land(event, job, view, swing.at)
      }
      lit = 0
      marks.begin(now, now / TICKS_PER_SEC)
      streaks.begin(now)
      for (const { x, y, z, born, power } of glows) {
        const age = now - born
        if (age < 0 || age > GLOW.rise + GLOW.fall) continue
        const level = age < GLOW.rise ? age / GLOW.rise : 1 - (age - GLOW.rise) / GLOW.fall
        lamp(x, y, z, 5, power * level)
      }
      uniques.hold(view, now, body.x, body.z)
      if (player.alive) {
        drawFields(view, now, worldNow)
        branches.draw(view, now, body.x, body.z)
        sets.hold(view, now)
        blessings.hold(view, now, body.x, body.z)
        ringer.hold(view)
      }
      drawShots(view, alpha, now)
      marks.finish()
      streaks.finish()
    },
    lights(out) {
      for (let i = 0; i < lit; i++) out.push(lamps[i])
    },
    dispose() {
      marks.dispose()
      streaks.dispose()
    },
  }
}
