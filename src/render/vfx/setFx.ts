// 벌 여섯의 효과(05의 13.8절). 고유 스킬의 자국과 띠에 함께 그려 드로우콜이 늘지 않는다.
import type { Shape, SimEvent } from '../../shared/types.ts'
import type { Burst } from '../frame/statusPuffs.ts'
import type { RenderView } from '../types.ts'
import type { JobMarkKind, JobMarkShape } from './jobMarks.ts'
import type { UniqueKit } from './uniqueFx.ts'

type Fired = Extract<SimEvent, { type: 'setFired' }>
type Point = Readonly<{ x: number; z: number }>

const LIFE = { pool: 60, burst: 60, ghost: 26, path: 46, guard: 66, leap: 26 }
/** 한 틱에 그리는 불똥과 날. 떼를 한꺼번에 쳐도 칸이 모자라지 않게 한다 */
const MOST_LEAPS = 14
/** 지나온 길이 켜지는 틱과 화면에 두는 수 */
const PATHS = { rise: 12, room: 3 }
const GLOW_GAP = 40

export interface SetFx {
  /** 효과를 그리고 화면을 미는 세기(0~1)를 돌려준다 */
  fired(event: Fired, view: RenderView, burst: Burst): number
  /** 벌이 둘이나 넷이 되었다 */
  completed(event: Extract<SimEvent, { type: 'setCompleted' }>, burst: Burst): void
  /** 베어 지난 띠. 지나온 날의 벌 넷이면 다시 벨 때까지 남는다 */
  passed(tick: number, x: number, z: number, facing: number, shape: Shape): void
  hold(view: RenderView, now: number): void
}

export function createSetFx({ marks, streaks, heightAt, glow }: UniqueKit): SetFx {
  const paths: {
    tick: number
    x: number
    z: number
    facing: number
    long: number
    half: number
  }[] = []
  const spent = { tick: -1, leaps: 0 }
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
  /** 한 몸에서 다른 몸으로 튀는 줄 */
  const leap = (
    kind: 'molten' | 'chain' | 'cut' | 'scrap',
    tick: number,
    from: Point,
    to: Point,
    width: number,
    heat: number,
  ) => {
    if (spent.leaps++ >= MOST_LEAPS) return
    streaks.add(
      ...([kind, tick, LIFE.leap, from.x, heightAt(from.x, from.z) + 1, from.z] as const),
      ...([to.x, heightAt(to.x, to.z) + 0.9, to.z, width, heat] as const),
    )
  }

  return {
    fired(event, view, burst) {
      const { set, pieces, tick, x, z, shape, from } = event
      const { player } = view
      const facing = event.facing ?? player.facing
      const y = heightAt(x, z)
      const radius = !shape ? 2 : shape.kind === 'lane' ? shape.length : shape.radius
      if (spent.tick !== tick) {
        spent.tick = tick
        spent.leaps = 0
      }
      const isFour = pieces === 4
      switch (set) {
        case 'set.twiceQuenched':
          if (!isFour) {
            // 끓는 웅덩이는 제 장판이 있다. 여기서는 끓어오르는 순간만 그린다
            mark('steam', tick, LIFE.pool, place(x, z, tick, radius), 0, 2)
            burst('steam', tick, x, y + 0.2, z, 0.8 * radius, 10, 52)
            return 0
          }
          mark('quake', tick, LIFE.burst, place(x, z, tick, radius), 1)
          mark('steam', tick, LIFE.burst, place(x, z, tick, radius), 0, 0)
          burst('steam', tick, x, y + 0.4, z, 0.8 * radius, 14, 54)
          burst('spark', tick, x, y + 0.7, z, 0.8 * radius, 16, 40, 1.3)
          shine(tick, x, z, 0.7)
          return 0.5
        case 'set.liveEmber':
          if (!isFour) {
            if (from) leap('molten', tick, from, event, 0.32, 0)
            burst('flame', tick, x, y + 0.7, z, 0.5, 6, 34, 1.4)
            return 0
          }
          if (shape?.kind === 'lane') {
            const half = shape.width / 2
            mark('scorch', tick, LIFE.burst, place(x, z, facing, radius, half), 1, 1)
            const [c, s] = [Math.cos(facing), Math.sin(facing)]
            for (let i = 0; i < 6; i++) {
              const far = ((i + 0.5) * radius) / 6
              const [px, pz] = [x + far * c, z + far * s]
              const py = heightAt(px, pz)
              burst('flame', tick + i, px, py + 0.3, pz, half, 5, 40, 1.8)
              burst('spark', tick + i, px, py + 0.5, pz, half, 5, 42, 1.3)
            }
          } else {
            mark('splat', tick, 70, place(x, z, tick, 1.1 * radius), 1, 2)
            burst('flame', tick, x, y + 0.3, z, 0.75 * radius, 26, 42, 1.8)
            burst('spark', tick, x, y + 0.5, z, radius, 24, 44, 1.3)
          }
          burst('smoke', tick + 5, x, y + 0.6, z, 0.6 * radius, 6, 66)
          shine(tick, x, z, 1)
          return 0.8
        case 'set.longChain':
          if (!isFour) {
            if (from) leap('chain', tick, from, event, 0.16, 0.2)
            burst('rustChip', tick, x, y + 0.8, z, 0.7, 5, 32, 1.5)
            return 0
          }
          // 손을 떠난 빈 사슬이 몸을 한 바퀴 돈다
          mark('chainSweep', tick, LIFE.ghost + 8, place(x, z, facing + tick, radius), 0, 1)
          for (let i = 0; i < 3; i++) {
            const turn = 0.62 * tick + (i * 2 * Math.PI) / 3
            const [ax, az] = [x + radius * Math.cos(turn + 1.1), z + radius * Math.sin(turn + 1.1)]
            const [bx, bz] = [x + radius * Math.cos(turn), z + radius * Math.sin(turn)]
            const up = y + 0.8 + 0.2 * i
            streaks.add('chain', tick, 14, ax, up, az, bx, up, bz, 0.14, 0)
            streaks.add('wind', tick, LIFE.ghost, ax, up, az, bx, up, bz, 0.7, 0)
          }
          burst('dust', tick, x, y + 0.1, z, 0.9 * radius, 7, 34)
          return 0
        case 'set.pastEdge': {
          if (!isFour) {
            if (from) leap('cut', tick, from, event, 0.4, 0)
            burst('spark', tick, x, y + 0.9, z, 0.6, 5, 24, 1.2)
            return 0
          }
          const half = shape?.kind === 'lane' ? shape.width / 2 : 1.2
          mark('dash', tick, LIFE.path, place(x, z, facing, radius, half), 0.6)
          const [ex, ez] = [x + radius * Math.cos(facing), z + radius * Math.sin(facing)]
          const [ay, by] = [y + 0.95, heightAt(ex, ez) + 0.95]
          streaks.add('cut', tick, 22, x, ay, z, ex, by, ez, 0.95, 0.4)
          burst('spark', tick, (x + ex) / 2, (ay + by) / 2, (z + ez) / 2, 0.4 * radius, 12, 32)
          paths.shift()
          return 0.3
        }
        case 'set.hundredRings':
          // 달군 쇳줄이 튄다. 다시 튀는 것은 가늘다
          leap('molten', tick, from ?? player, event, isFour ? 0.16 : 0.26, 1)
          burst('spark', tick, x, y + 0.9, z, 0.8, 7, 30, 1.4)
          return 0
        case 'set.standingAnvil':
          if (!isFour) {
            mark('bell', tick, LIFE.guard, place(x, z, facing, radius), 0)
            mark('slam', tick, LIFE.guard, place(x, z, facing, 0.7 * radius), 0)
            burst('dust', tick, x, y + 0.1, z, 0.95 * radius, 22, 50)
            burst('rustChip', tick, x, y + 0.4, z, 0.6 * radius, 12, 42, 1.5)
            return 0.7
          }
          if (!shape) {
            // 방벽을 다시 세운다
            mark('call', tick, 34, place(x, z, facing, 2.6), 0)
            return 0
          }
          mark('bell', tick, LIFE.guard, place(x, z, facing, radius), 0)
          burst('dust', tick, x, y + 0.1, z, 0.9 * radius, 14, 46)
          return 0.45
      }
      return 0
    },
    completed({ pieces, tick, x, z }, burst) {
      const y = heightAt(x, z)
      mark(pieces === 4 ? 'four' : 'call', tick, 64, place(x, z, 0, pieces === 4 ? 3.6 : 2.4), 0)
      burst('spark', tick, x, y + 0.9, z, 1.2, pieces === 4 ? 22 : 10, 48, 1.3)
    },
    passed(tick, x, z, facing, shape) {
      if (shape.kind !== 'lane') return
      paths.push({ tick, x, z, facing, long: shape.length, half: shape.width / 2 })
      if (paths.length > PATHS.room) paths.shift()
    },
    hold({ run }, now) {
      const growth = run?.growth
      const isOn = growth?.sets?.some(({ set, active }) => set === 'set.pastEdge' && active === 4)
      // 몇 줄이 남았는지는 규칙이 정한다. 오래된 것부터 지운다
      const left = isOn
        ? (growth?.setStores?.find(({ set }) => set === 'set.pastEdge')?.now ?? 0)
        : 0
      while (paths.length > 0 && now - paths[0].tick > PATHS.rise && paths.length > left)
        paths.shift()
      for (const { tick, x, z, facing, long, half } of paths) {
        if (!isOn || now < tick) continue
        const seen = Math.min((now - tick) / PATHS.rise, 1)
        marks.put('dash', place(x, z, facing, long, half), 0.5, 0.7 * seen, 0, tick % 97, 2)
      }
    },
  }
}
