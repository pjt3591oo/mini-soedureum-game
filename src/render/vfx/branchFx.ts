// 셋째 갈래 스물넷의 효과(05의 13.8절). 고유 스킬의 자국과 띠(jobMarks, jobStreaks)에 함께 그려 드로우콜이 늘지 않는다.
// 남아 도는 것은 뷰의 `branchFields`에서 자리를 읽는다. 그림이 자리를 지어내지 않으므로 도는 것이 닿는 곳이 곧 판정이다.
import { BRANCH_C } from '../../data/branches.ts'
import type { SkillId } from '../../shared/ids.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { BranchFieldView } from '../../sim/view.ts'
import type { Burst } from '../frame/statusPuffs.ts'
import type { RenderView } from '../types.ts'
import type { JobMarkKind, JobMarkShape } from './jobMarks.ts'
import type { UniqueKit } from './uniqueFx.ts'

type Fired = Extract<SimEvent, { type: 'branchFired' }>
type Field = BranchFieldView

/** 자국이 남는 틱 */
const LIFE = { crater: 80, quake: 62, splat: 58, call: 44, pull: 50, burst: 46, seam: 40, dash: 46 }
/** 추가 한 바퀴를 도는 틱(actors/rigs/chainer.ts) */
const WHIRL_TURN = 15
/** 그물의 줄을 잇는 수와, 다시 잇기까지의 틱 */
const TIES = { most: 7, gap: 9 }
/** 빛을 다시 켜기까지의 틱. 잇달아 터져도 깜빡이지 않는다 */
const GLOW_GAP = 40
const TAU = 2 * Math.PI

/** 0~1. 칸과 순번으로만 정해져 프레임마다 같다 */
const scatter = (i: number, salt: number) => {
  const v = Math.sin(i * 73.3 + salt * 191.9) * 43758.5453
  return v - Math.floor(v)
}

/** 뷰의 칸 하나가 앞 세계 틱에 있던 자리. 뷰는 앞의 것을 주지 않는다 */
interface Trace {
  gen: number
  tick: number
  x: number
  z: number
  facing: number
  fromX: number
  fromZ: number
  fromFacing: number
}

export interface BranchFx {
  /** 효과를 그리고 화면을 미는 세기(0~1)를 돌려준다 */
  fired(event: Fired, view: RenderView, burst: Burst): number
  /** 땅과 몸에 남은 것을 매 프레임 그린다. `x`, `z`는 그려지는 몸의 자리다 */
  draw(view: RenderView, now: number, x: number, z: number): void
}

export function createBranchFx({ marks, streaks, heightAt, glow }: UniqueKit): BranchFx {
  const traces: Trace[] = []
  let tied = -1e9
  let glowed = -1e9
  const at: JobMarkShape = { x: 0, z: 0, facing: 0, long: 1, half: 1 }
  const place = (x: number, z: number, facing: number, long: number, half = Math.PI) => {
    at.x = x
    at.z = z
    at.facing = facing
    at.long = long
    at.half = half
    return at
  }
  const mark = (
    kind: JobMarkKind,
    tick: number,
    life: number,
    where: JobMarkShape,
    heat = 0,
    branch = 0,
  ) => marks.add(kind, tick, life, where, heat, branch)
  const shine = (tick: number, x: number, z: number, power: number) => {
    if (tick >= glowed && tick - glowed < GLOW_GAP) return
    glowed = tick
    glow(tick, x, z, power)
  }
  /** 땅 위 `up` m의 두 점을 잇는 띠를 남긴다 */
  const line = (
    kind: 'chain' | 'cut' | 'molten' | 'wind',
    tick: number,
    life: number,
    a: Readonly<{ x: number; z: number }>,
    b: Readonly<{ x: number; z: number }>,
    width: number,
    heat: number,
    [upA, upB]: readonly [number, number] = [1, 0.8],
  ) =>
    streaks.add(
      ...([kind, tick, life, a.x, heightAt(a.x, a.z) + upA, a.z] as const),
      ...([b.x, heightAt(b.x, b.z) + upB, b.z, width, heat] as const),
    )

  /** 앞 세계 틱과 지금 사이의 자리와 각 */
  const trace = (index: number, field: Field, worldTick: number, t: number) => {
    const { gen, x, z, facing } = field
    let one = traces[index]
    if (!one || one.gen !== gen || worldTick < one.tick) {
      one = { gen, tick: worldTick, x, z, facing, fromX: x, fromZ: z, fromFacing: facing }
      traces[index] = one
    } else if (worldTick > one.tick) {
      one.fromX = one.x
      one.fromZ = one.z
      one.fromFacing = one.facing
      Object.assign(one, { tick: worldTick, x, z, facing })
    }
    const swing = Math.atan2(Math.sin(facing - one.fromFacing), Math.cos(facing - one.fromFacing))
    return {
      x: one.fromX + (x - one.fromX) * t,
      z: one.fromZ + (z - one.fromZ) * t,
      facing: one.fromFacing + swing * t,
      /** 도는 쪽. 멎어 있으면 +다 */
      way: swing < 0 ? -1 : 1,
    }
  }

  /** 제 궤도를 도는 낱개. 꼬리는 지나온 호를 따른다 */
  const orbit = (
    kind: 'fireball' | 'blade',
    { x, z, facing, way }: Readonly<{ x: number; z: number; facing: number; way: number }>,
    { count, radius, heated, gen }: Field,
    show: number,
  ) => {
    const isFire = kind === 'fireball'
    const hot = heated ? 1 : 0
    for (let i = 0; i < count; i++) {
      const turn = facing + (i * TAU) / count
      const [hx, hz] = [x + radius * Math.cos(turn), z + radius * Math.sin(turn)]
      const back = turn - way * (isFire ? 0.62 : 0.42)
      const [tx, tz] = [x + radius * Math.cos(back), z + radius * Math.sin(back)]
      const y = heightAt(hx, hz) + (isFire ? 0.75 : 0.95)
      const seed = scatter(i, gen % 31)
      if (isFire) {
        streaks.put('fireball', tx, y + 0.12, tz, hx, y, hz, 0.52, 0, seed, hot, show)
        continue
      }
      streaks.put('blade', tx, y, tz, hx, y, hz, 0.3, 0, seed, hot, show)
      const wake = turn - way * 0.85
      const [wx, wz] = [x + radius * Math.cos(wake), z + radius * Math.sin(wake)]
      streaks.put('wind', wx, y, wz, hx, y, hz, 0.42, 0.35, seed, hot, 0.8 * show)
    }
    marks.put(
      'orbit',
      place(x, z, facing, radius),
      way > 0 ? 1 : 0,
      show,
      hot,
      count,
      isFire ? 1 : 0,
    )
  }

  const drawField = (field: Field, index: number, view: RenderView, now: number, me: Point) => {
    const { skill, left, total, heated, radius, count, to, gen } = field
    const { time } = view
    const t = Math.min((time.worldTickAge + now - time.tick) / time.worldTickSpan, 1)
    const spot = trace(index, field, time.tick - time.worldTickAge, t)
    const lived = total - left
    const age = 1 - left / Math.max(total, 1)
    const show = Math.min((lived + t) / 8, left / 12, 1)
    if (show <= 0) return
    const hot = heated ? 1 : 0
    const seed = gen % 97
    const y = heightAt(spot.x, spot.z)
    const mine = { ...spot, x: me.x, z: me.z }
    switch (skill) {
      case 'skill.ringIron': {
        // 솟은 돌이 물마루를 이루어 달린다
        marks.put('surge', place(spot.x, spot.z, spot.facing, radius), age, show, hot, seed, 0)
        const [c, s] = [Math.cos(spot.facing), Math.sin(spot.facing)]
        const slabs = Math.round(radius * 3.4)
        for (let i = 0; i < slabs; i++) {
          const u = (2 * (i + 0.5)) / slabs - 1
          const row = Math.floor(lived / 5) + i
          const off = -0.5 * radius * u * u * 0.5 - 0.7 * scatter(row, i)
          const [px, pz] = [spot.x + off * c - u * radius * s, spot.z + off * s + u * radius * c]
          const tall = (1.25 - 0.6 * u * u) * (0.6 + 0.6 * scatter(row, i + 7)) * show
          const py = heightAt(px, pz) - 0.12
          const lean = 0.55 * tall
          streaks.put(
            ...(['rock', px, py, pz, px + lean * c, py + tall, pz + lean * s, 0.3] as const),
            ...([0, scatter(row, i + 3), hot, 1] as const),
          )
        }
        return
      }
      case 'skill.sparkCast':
        return orbit('fireball', mine, field, show)
      case 'skill.bladeFan':
        return orbit('blade', mine, field, show)
      case 'skill.anvilStance':
        // 막은 만큼 추가 놓인다. 다 차면 달아오른다
        return marks.put(
          ...(['force', place(me.x, me.z, 0, 1.9), age, show, hot, seed] as const),
          count >= BRANCH_C.anvilStance.most ? 10 : count,
        )
      case 'skill.echoStake': {
        if (!to) return
        const [ax, az, by] = [field.x, field.z, heightAt(to.x, to.z)]
        streaks.put('stake', ax, y - 0.1, az, ax, y + 1.5, az, 0.16, 0, 0.3, hot, show)
        const gap = Math.hypot(to.x - ax, to.z - az)
        const way = Math.atan2(to.z - az, to.x - ax)
        marks.put('charred', place(ax, az, way, gap, 0.6), 0.2, 0.9 * show, hot, seed, 0)
        // 늘어진 줄. 가운데가 처져 두 토막으로 그린다
        const [mx, mz] = [(ax + to.x) / 2, (az + to.z) / 2]
        const my = heightAt(mx, mz) + 0.72 + 0.05 * Math.sin(now * 0.5)
        for (const [px, py, pz] of [
          [ax, y + 1.25, az],
          [to.x, by + 1.25, to.z],
        ]) {
          streaks.put('chain', px, py, pz, mx, my, mz, 0.17, 0, 0.4, 0.85, show)
          streaks.put(
            'jet',
            px,
            py,
            pz,
            mx,
            my,
            mz,
            0.24,
            0.3,
            scatter(gen, px > mx ? 1 : 2),
            hot,
            0.7 * show,
          )
        }
        return
      }
      case 'skill.pinNail': {
        // 박힌 못이 달아오르고 둘레의 불씨가 못으로 죄어든다
        marks.put('fuse', place(spot.x, spot.z, 0, 1.15), age, 1, hot, seed, count)
        const high = y + 1.5
        streaks.put(
          ...([
            'stake',
            spot.x + 0.3,
            high + 0.5,
            spot.z - 0.3,
            spot.x,
            high - 0.35,
            spot.z,
          ] as const),
          ...([0.09, 0, 0.6, 0.3 + 0.7 * age, 1] as const),
        )
        return
      }
      case 'skill.slagThrow': {
        if (!to) return
        // 떠난 자리에서 닿을 자리까지 활꼴로 난다
        const u = Math.min((lived + t) / Math.max(total, 1), 1)
        const point = (v: number) => {
          const [px, pz] = [field.x + (to.x - field.x) * v, field.z + (to.z - field.z) * v]
          return [px, heightAt(px, pz) + 0.35 + 6.4 * v * (1 - v), pz] as const
        }
        streaks.put(
          'fireball',
          ...point(Math.max(u - 0.3, 0)),
          ...point(u),
          0.62,
          0,
          0.4,
          0.6 + 0.4 * hot,
          1,
        )
        return
      }
      case 'skill.quenchSplash':
        return marks.put('ice', place(field.x, field.z, 0.3, radius), age, show, hot, seed, 0)
      case 'skill.emberCloak': {
        marks.put('ripen', place(me.x, me.z, 0, radius), age, show, hot, seed, count)
        // 익을수록 몸을 감는 불길이 는다
        const flames = 2 + Math.round(count / 2)
        for (let i = 0; i < flames; i++) {
          const turn = i * 2.4 + 0.06 * now
          const [px, pz] = [me.x + 0.75 * Math.cos(turn), me.z + 0.75 * Math.sin(turn)]
          const tall = 0.45 + 0.05 * count + 0.2 * Math.sin(0.15 * now + 2 * i)
          const py = heightAt(px, pz) + 0.1
          streaks.put(
            'flame',
            px,
            py,
            pz,
            px,
            py + tall,
            pz,
            0.2,
            0,
            scatter(i, 5),
            hot,
            0.6 * show,
          )
        }
        return
      }
      case 'skill.steamBurst': {
        marks.put('steamRing', place(me.x, me.z, 0, radius), age, show, hot, seed, 0)
        for (let i = 0; i < 5; i++) {
          const turn = 0.045 * now + (i * TAU) / 5
          const away = radius * (0.72 + 0.16 * scatter(i, 2))
          const up = 0.5 + 0.9 * scatter(i, 4)
          const [ax, az] = [me.x + away * Math.cos(turn - 0.9), me.z + away * Math.sin(turn - 0.9)]
          const [bx, bz] = [me.x + away * Math.cos(turn), me.z + away * Math.sin(turn)]
          const py = heightAt(me.x, me.z) + up
          streaks.put(
            'wind',
            ax,
            py,
            az,
            bx,
            py + 0.2,
            bz,
            0.8,
            0.35,
            scatter(i, 6),
            0.6 * hot,
            show,
          )
        }
        return
      }
      case 'skill.chainWhirl': {
        const { x, z } = spot
        const spun = place(x, z, spot.facing, radius)
        marks.put('whirl', spun, age, show, hot, seed, 0)
        // 사람 없이 도는 추 둘. 고리의 끝이 판정의 테다
        for (let i = 0; i < 2; i++) {
          const turn = -(TAU * now) / WHIRL_TURN + i * Math.PI
          const [c, s] = [Math.cos(turn), Math.sin(turn)]
          const far = 0.9 * radius
          const [wx, wz] = [x + far * c, z + far * s]
          const wy = heightAt(wx, wz) + 0.8
          streaks.put('chain', x, y + 1.1, z, wx, wy, wz, 0.15, 0, 0.2 + 0.4 * i, hot, show)
          const [ex, ez] = [wx + 0.42 * c, wz + 0.42 * s]
          streaks.put(
            'weight',
            wx - 0.42 * c,
            wy,
            wz - 0.42 * s,
            ex,
            wy,
            ez,
            0.42,
            0,
            0.5,
            hot,
            show,
          )
          const [ax, az] = [x + far * Math.cos(turn + 1.1), z + far * Math.sin(turn + 1.1)]
          streaks.put('wind', ax, wy, az, wx, wy, wz, 0.8, 0.35, scatter(i, 11), hot, show)
        }
        return
      }
    }
  }

  return {
    fired(event, view, burst) {
      const { skill, step, tick, x, z, facing, heated, shape, from, count = 0 } = event
      const y = heightAt(x, z)
      const hot = heated ? 1 : 0
      const [c, s] = [Math.cos(facing), Math.sin(facing)]
      const radius = !shape ? 2 : shape.kind === 'lane' ? shape.length : shape.radius
      const half = shape?.kind === 'lane' ? shape.width / 2 : 1
      const me = view.player
      /** 띠를 따라 `n`번 잇달아 인다 */
      const along = (
        kind: 'dust' | 'rustChip' | 'flame',
        n: number,
        each: number,
        life: number,
      ) => {
        for (let i = 0; i < n; i++) {
          const far = ((i + 0.5) * radius) / n
          const [px, pz] = [x + far * c, z + far * s]
          burst(kind, tick + 2 * i, px, heightAt(px, pz) + 0.12, pz, 0.8 * half, each, life)
        }
      }
      switch (skill) {
        // ── 함께 쓰는 열둘 ──
        case 'skill.ringIron':
          along('dust', 6, 5, 40)
          burst('rustChip', tick, x + c, y + 0.3, z + s, 1.2, 8, 34, 1.4)
          return 0.6
        case 'skill.bellowsBreath': {
          const open = shape?.kind === 'sector' ? (shape.degrees * Math.PI) / 360 : 0.87
          mark('pull', tick, LIFE.pull, place(x, z, facing, radius, open), hot)
          for (let i = 0; i < 13; i++) {
            const turn = facing + open * ((2 * i + 1) / 13 - 1)
            const far = radius * (0.62 + 0.38 * scatter(i, tick % 53))
            const [px, pz] = [x + far * Math.cos(turn), z + far * Math.sin(turn)]
            const [nx, nz] = [x + 1.3 * Math.cos(turn), z + 1.3 * Math.sin(turn)]
            const up = 0.3 + 1.1 * scatter(i, 3)
            // 앞 끝이 몸으로 빨려 온다
            const one = line(
              'wind',
              tick,
              26,
              { x: px, z: pz },
              { x: px, z: pz },
              0.55,
              0.3 * hot,
              [up, up],
            )
            one.cx = nx
            one.cy = y + 1
            one.cz = nz
            one.move = BRANCH_C.bellowsBreath.pullTicks
          }
          burst('dust', tick + 8, x + 1.6 * c, y + 0.1, z + 1.6 * s, 1.4, 14, 44)
          return 0.3
        }
        case 'skill.anvilStance':
          if (step === 0) {
            mark('call', tick, LIFE.call, place(x, z, facing, radius), hot)
            burst('dust', tick, x, y + 0.1, z, 1.2, 8, 34)
            return 0.2
          }
          mark('slam', tick, LIFE.crater, place(x, z, facing, radius), hot, count >= 4 ? 1 : 0)
          mark('quake', tick, LIFE.quake, place(x, z, facing, 0.8 * radius), Math.min(count / 6, 1))
          burst('rustChip', tick, x, y + 0.4, z, 0.7 * radius, 8 + 2 * count, 48, 1.6)
          burst('dust', tick, x, y + 0.1, z, radius, 20, 50)
          if (count >= 4) burst('flame', tick, x, y + 0.3, z, 0.6 * radius, 6 + count, 38, 1.4)
          if (count >= 4) shine(tick, x, z, 0.8)
          return 0.5 + 0.0625 * Math.min(count, 8)
        case 'skill.runnerHook':
          if (step === 0) {
            const end = { x: x + radius * c, z: z + radius * s }
            line('chain', tick, BRANCH_C.runnerHook.flyTicks + 4, { x, z }, end, 0.2, hot)
            line('cut', tick, 18, { x, z }, end, 0.5, hot, [0.9, 0.9])
            along('dust', 5, 4, 34)
            return 0.2
          }
          mark('quake', tick, LIFE.quake, place(x, z, facing, 1.15 * radius), hot)
          mark('dent', tick, LIFE.quake, place(x, z, facing, 0.6 * radius), hot)
          burst('rustChip', tick, x, y + 0.4, z, 0.8 * radius, 16, 46, 1.6)
          burst('dust', tick, x, y + 0.1, z, radius, 16, 46)
          return 0.9
        case 'skill.echoStake':
          burst('spark', tick, x, y + 1, z, 0.8, 9, 32, 1.3)
          return 0
        case 'skill.hammerRush':
          if (step === 0) {
            mark('shockLane', tick, LIFE.burst, place(x, z, facing, radius, half), hot)
            along('dust', 7, 7, 46)
            along('rustChip', 4, 3, 36)
            return 0.3
          }
          mark('quake', tick, LIFE.quake, place(x, z, facing, 1.3 * radius), hot)
          mark(
            'anvil',
            tick,
            LIFE.quake,
            place(x - 1.2 * c, z - 1.2 * s, facing, 1.6 * radius, 1.6),
            hot,
          )
          burst('rustChip', tick, x, y + 0.7, z, radius, 12 + 2 * Math.min(count, 10), 48, 1.7)
          burst('dust', tick, x, y + 0.1, z, 1.2 * radius, 20, 52)
          return 0.6 + 0.04 * Math.min(count, 10)
        case 'skill.pinNail':
          if (from) {
            const gap = Math.hypot(x - from.x, z - from.z)
            const way = Math.atan2(z - from.z, x - from.x)
            mark('seam', tick, LIFE.seam, place(from.x, from.z, way, gap, 0.8), 1)
            line('molten', tick, 24, from, { x, z }, 0.34, 0, [1.1, 1.4])
          }
          if (!shape) return 0
          mark('splat', tick, LIFE.splat, place(x, z, facing + tick, radius), hot, 2)
          burst('rustChip', tick, x, y + 1, z, 0.8 * radius, 12, 40, 1.6)
          burst('spark', tick, x, y + 1, z, radius, 14, 36)
          return 0.3
        case 'skill.slagThrow':
          // 던지는 순간에는 자국이 없다
          if (step === 0) return 0
          mark('splat', tick, LIFE.splat, place(x, z, tick, 1.15 * radius), 1, step === 3 ? 2 : 0)
          burst('spark', tick, x, y + 0.3, z, radius, 14 + 4 * step, 38)
          burst('flame', tick, x, y + 0.2, z, 0.6 * radius, 7 + 2 * step, 38, 1.5)
          shine(tick, x, z, 0.6)
          return 0.15 * step
        case 'skill.quenchSplash':
          // 얼어 죽은 몸이 조각으로 튄다
          mark('shatter', tick, LIFE.burst, place(x, z, tick, 1.2 * radius), 0)
          burst('ash', tick, x, y + 0.9, z, 0.9 * radius, 12, 46, 1.9)
          burst('steam', tick, x, y + 0.5, z, 0.6 * radius, 4, 44)
          return 0
        case 'skill.emberCloak':
          mark('splat', tick, 70, place(x, z, tick, 1.1 * radius), 1, 2)
          burst('flame', tick, x, y + 0.4, z, 0.7 * radius, 12 + 2 * count, 44, 1.7)
          burst('spark', tick, x, y + 0.6, z, radius, 16 + 2 * count, 46, 1.3)
          burst('smoke', tick + 5, x, y + 0.6, z, 0.5 * radius, 6, 66)
          shine(tick, x, z, 0.7 + 0.03 * count)
          return 0.3 + 0.05 * Math.min(count, 12)
        case 'skill.addedTemper':
          mark('bell', tick, LIFE.quake, place(x, z, facing, radius), hot)
          burst('spark', tick, x, y + 1, z, 0.7 * radius, 10 + 5 * count, 38, 1.3)
          burst('dust', tick, x, y + 0.1, z, 0.9 * radius, 10, 40)
          return 0.35
        // ── 고유 스킬 열둘 ──
        case 'skill.leapSlam': {
          const isLast = step >= 3
          const life = isLast ? LIFE.crater : 50
          mark(
            'slam',
            tick,
            life,
            place(x, z, facing + 2 * step, radius),
            isLast ? 1 : hot,
            isLast ? 1 : 0,
          )
          if (isLast) mark('quake', tick, LIFE.quake, place(x, z, facing, 1.1 * radius), 1)
          burst('dust', tick, x, y + 0.12, z, 0.95 * radius, isLast ? 26 : 13, 48)
          burst('rustChip', tick, x, y + 0.2, z, 0.6 * radius, isLast ? 20 : 8, 44, 1.5)
          if (isLast) burst('flame', tick, x, y + 0.2, z, 0.5 * radius, 12, 40, 1.4)
          return isLast ? 1 : 0.45
        }
        case 'skill.fullForge':
          mark('splat', tick, LIFE.splat, place(x, z, tick, radius), 1, 2)
          for (let i = 0; i < 12; i++) {
            const turn = facing + (i * TAU) / 12
            const [px, pz] = [x + 0.6 * radius * Math.cos(turn), z + 0.6 * radius * Math.sin(turn)]
            burst('flame', tick + (i % 3), px, heightAt(px, pz) + 0.2, pz, 0.8, 2, 36, 1.6)
          }
          return 0.4
        case 'skill.fireball':
          mark('dent', tick, LIFE.burst, place(x, z, facing, 1.6), 1)
          burst('spark', tick, x, y + 0.7, z, 1.8, 16, 36, 1.4)
          return 0.15
        case 'skill.chainWhirl':
          if (step === 0) {
            line('chain', tick, BRANCH_C.chainWhirl.flyTicks, from ?? me, { x, z }, 0.18, hot)
            burst('rustChip', tick, me.x + c, y + 1, me.z + s, 0.7, 6, 30, 1.4)
            return 0.2
          }
          burst('dust', tick, x, y + 0.1, z, 0.95 * radius, 6, 34)
          return 0
        case 'skill.weightPull': {
          // 머리 위로 넘어간 사슬이 뒤의 땅에 떨어진다
          for (let i = 0; i < 4; i++) {
            const turn = facing + (i - 1.5) * 0.5
            const end = { x: x + 1.4 * Math.cos(turn), z: z + 1.4 * Math.sin(turn) }
            line('chain', tick, 20, me, end, 0.18, hot, [2, 0.2])
          }
          mark('slam', tick, LIFE.crater, place(x, z, facing, 1.15 * radius), hot)
          burst('rustChip', tick, x, y + 0.6, z, radius, 12 + 2 * Math.min(count, 10), 48, 1.7)
          burst('dust', tick, x, y + 0.1, z, 1.1 * radius, 22, 52)
          return 0.9
        }
        case 'skill.ironBind': {
          if (tick >= tied && tick - tied < TIES.gap) return 0
          tied = tick
          // 다친 하나에서 함께 묶인 적으로 줄이 팽팽해진다
          let ties = 0
          for (const foe of view.enemies) {
            if (!foe.alive || ties >= Math.min(count, TIES.most)) continue
            const away = Math.hypot(foe.x - x, foe.z - z)
            const net = view.jobFields?.find((each) => each.alive && each.skill === skill)
            if (away < 0.3 || !net || Math.hypot(foe.x - net.x, foe.z - net.z) > net.radius + 0.6) {
              continue
            }
            ties += 1
            line('chain', tick, 16, { x, z }, foe, 0.14, 0.8, [0.9, 0.9])
          }
          burst('spark', tick, x, y + 0.9, z, 0.7, 5, 26, 1.3)
          return 0
        }
        case 'skill.edgeDash': {
          const isLast = step >= 3
          mark('dash', tick, LIFE.dash, place(x, z, facing, radius, half), isLast ? 1 : hot)
          const end = { x: x + radius * c, z: z + radius * s }
          line('cut', tick, 22, { x, z }, end, isLast ? 0.95 : 0.55, hot, [0.95, 0.95])
          if (isLast) {
            // 셋째 걸음은 양옆에 날이 하나씩 더 선다
            for (const side of [-0.7, 0.7]) {
              const [ox, oz] = [-side * half * s, side * half * c]
              const a = { x: x + ox, z: z + oz }
              line('cut', tick + 2, 24, a, { x: end.x + ox, z: end.z + oz }, 0.4, hot, [0.6, 0.6])
            }
            burst('spark', tick, end.x, y + 0.7, end.z, 1.2, 14, 34)
          }
          burst(
            'dust',
            tick,
            x + 0.5 * radius * c,
            y + 0.1,
            z + 0.5 * radius * s,
            0.4 * radius,
            7,
            32,
          )
          return isLast ? 0.6 : 0.25
        }
        case 'skill.edgeFlurry':
          mark('tally', tick, 26, place(x, z, facing + 0.52 * count, 1.8), hot)
          burst('spark', tick, x, y + 1, z, 0.9, 5, 26, 1.2)
          return 0
      }
      return 0
    },
    draw(view, now, x, z) {
      const fields = view.branchFields
      if (!fields) return
      const me = { x, z }
      for (let i = 0; i < fields.length; i++) {
        if (fields[i].alive) drawField(fields[i], i, view, now, me)
      }
    },
  }
}
type Point = Readonly<{ x: number; z: number }>

/** 몸이나 땅에서 스스로 도는 것이 치는 중인가. 닿을 때마다 화면을 밀지 않는다 */
export const isOrbiting = ({ branchFields, player }: RenderView): boolean =>
  player.motion !== 'skill' &&
  (branchFields?.some(({ alive, skill }) => alive && ORBITS.has(skill)) ?? false)
const ORBITS: ReadonlySet<SkillId> = new Set<SkillId>([
  ...(['skill.sparkCast', 'skill.bladeFan', 'skill.chainWhirl', 'skill.ringIron'] as const),
])

/** 잇달아 치는 것. 맞은 적이 모두 희게 켜지지 않게 되먹임을 줄이고 화면을 밀지 않는다 */
export const BRANCH_REPEATS: ReadonlySet<SkillId> = new Set<SkillId>([
  ...(['skill.chainWhirl', 'skill.quenchSplash', 'skill.edgeFlurry', 'skill.ironBind'] as const),
  ...(['skill.pinNail', 'skill.fullForge', 'skill.addedTemper'] as const),
])
