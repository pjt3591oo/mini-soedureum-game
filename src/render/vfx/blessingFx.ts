// 바닥 없는 거푸집의 덕이 든 자리(02의 8.7절). 고유 스킬의 자국과 띠에 함께 그려 드로우콜이 늘지 않는다.
// 덕은 겹겹이 얹혀 한꺼번에 터진다. 핵을 희게 켜지 않고, 불빛은 틈을 두고 하나씩만 켠다.
import type { SimEvent } from '../../shared/types.ts'
import type { Burst } from '../frame/statusPuffs.ts'
import type { RenderView } from '../types.ts'
import type { JobMarkKind, JobMarkShape } from './jobMarks.ts'
import type { UniqueKit } from './uniqueFx.ts'

type Fired = Extract<SimEvent, { type: 'blessingFired' }>
type Point = Readonly<{ x: number; z: number }>

const LIFE = { quick: 34, burst: 56, long: 72, leap: 26 }
/** 한 틱에 그리는 줄의 수 */
const MOST_LEAPS = 10
const GLOW_GAP = 40
/** 도는 쇳조각. 수, 도는 반경(판정의 몫), 한 틱에 도는 라디안 */
const SHARDS = { count: 5, share: 0.86, turn: 0.062, radius: 3.4 }

export interface BlessingFx {
  /** 효과를 그리고 화면을 미는 세기(0~1)를 돌려준다 */
  fired(event: Fired, view: RenderView, burst: Burst): number
  taken(tick: number, x: number, z: number, burst: Burst): void
  /** 얹혀 있는 동안 도는 것 */
  hold(view: RenderView, now: number, x: number, z: number): void
}

export function createBlessingFx({ marks, streaks, heightAt, glow }: UniqueKit): BlessingFx {
  const spent = { tick: -1, leaps: 0 }
  let glowed = -1e9
  const at: JobMarkShape = { x: 0, z: 0, facing: 0, long: 1, half: 1 }
  const place = (x: number, z: number, facing: number, long: number, half = Math.PI) =>
    Object.assign(at, { x, z, facing, long, half })
  const mark = (kind: JobMarkKind, tick: number, life: number, heat = 0, branch = 0) =>
    marks.add(kind, tick, life, at, heat, branch)
  const shine = (tick: number, x: number, z: number, power: number) => {
    if (tick >= glowed && tick - glowed < GLOW_GAP) return
    glowed = tick
    glow(tick, x, z, power)
  }
  const leap = (
    kind: 'molten' | 'cut',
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
      const { blessing, tick, x, z, shape, from } = event
      const { player } = view
      const facing = event.facing ?? player.facing
      const y = heightAt(x, z)
      const radius = !shape ? 2 : shape.kind === 'lane' ? shape.length : shape.radius
      if (spent.tick !== tick) Object.assign(spent, { tick, leaps: 0 })
      place(x, z, facing, radius)
      switch (blessing) {
        case 'blessing.groundSplit': {
          const half = shape?.kind === 'lane' ? shape.width / 2 : 1.2
          place(x, z, facing, radius, half)
          mark('anvil', tick, LIFE.long, 0.4)
          for (let i = 0; i < 5; i++) {
            const far = ((i + 0.6) * radius) / 5
            const [px, pz] = [x + far * Math.cos(facing), z + far * Math.sin(facing)]
            const py = heightAt(px, pz)
            burst('dust', tick + i, px, py + 0.15, pz, half, 5, 44, 1.3)
            burst('rustChip', tick + i, px, py + 0.3, pz, half, 4, 40, 1.4)
          }
          return 0.35
        }
        case 'blessing.corpseBlast':
          mark('splat', tick, LIFE.burst, 0.8, 1)
          burst('flame', tick, x, y + 0.5, z, 0.6 * radius, 12, 34, 1.8)
          burst('rustChip', tick, x, y + 0.8, z, 0.8 * radius, 12, 44, 1.6)
          burst('smoke', tick + 4, x, y + 0.7, z, 0.4 * radius, 4, 62, 1.3)
          shine(tick, x, z, 0.6)
          return 0.25
        case 'blessing.hotStep':
          mark('splat', tick, LIFE.burst, 1)
          burst('flame', tick, x, y + 0.2, z, 0.7 * radius, 12, 34, 1.6)
          burst('spark', tick, x, y + 0.3, z, 0.8 * radius, 10, 34, 1.2)
          return 0
        case 'blessing.wideQuench':
          mark('steam', tick, LIFE.long)
          place(x, z, facing, radius)
          mark('steamRing', tick, LIFE.burst)
          burst('steam', tick, x, y + 0.4, z, 0.8 * radius, 26, 60, 1.4)
          return 0.4
        case 'blessing.skillEcho':
          mark('bell', tick, LIFE.burst)
          burst('dust', tick, x, y + 0.1, z, 0.9 * radius, 16, 44)
          return 0.35
        case 'blessing.thornPlate': {
          mark('slam', tick, LIFE.burst)
          // 등받이의 가시가 사방으로 튄다
          for (let i = 0; i < 9; i++) {
            const turn = facing + ((i + 0.5) * 2 * Math.PI) / 9
            const [c, s] = [Math.cos(turn), Math.sin(turn)]
            const [px, pz] = [x + radius * c, z + radius * s]
            streaks.add(
              ...(['stake', tick, 22, x + 0.7 * c, y + 0.9, z + 0.7 * s] as const),
              ...([px, heightAt(px, pz) + 0.7, pz, 0.12, 0] as const),
            )
          }
          burst('rustChip', tick, x, y + 0.9, z, 0.8 * radius, 14, 36, 1.5)
          return 0.4
        }
        case 'blessing.boilingFlask':
          mark('steam', tick, LIFE.long, 1)
          place(x, z, facing, 0.8 * radius)
          mark('splat', tick, LIFE.burst, 0.7)
          burst('steam', tick, x, y + 0.6, z, 0.7 * radius, 22, 58, 1.5)
          burst('spark', tick, x, y + 0.5, z, 0.8 * radius, 18, 44, 1.3)
          shine(tick, x, z, 0.8)
          return 0.5
        case 'blessing.orbitShards':
          // 도는 조각은 `hold`가 그린다. 여기서는 스친 바람만 남긴다
          burst('rustChip', tick, x, y + 0.8, z, 0.9 * radius, 5, 26, 1.1)
          return 0
        case 'blessing.coldBreath':
          mark('steamRing', tick, LIFE.long)
          burst('steam', tick, x, y + 0.3, z, 0.9 * radius, 20, 66, 1.3)
          burst('ash', tick, x, y + 0.5, z, 0.9 * radius, 16, 60, 1.2)
          return 0.2
        case 'blessing.ironRain':
          mark('dent', tick, LIFE.burst, 0.5)
          // 떨어진 쇠말뚝이 비스듬히 박혀 식는다
          streaks.add(
            ...(['cut', tick, 12, x - 1.6, y + 6.5, z + 1.6, x, y + 0.2, z] as const),
            ...([0.3, 0.6] as const),
          )
          streaks.add(
            ...(['stake', tick, 46, x, y - 0.1, z, x - 0.4, y + 1.5, z + 0.4] as const),
            ...([0.17, 1] as const),
          )
          burst('dust', tick, x, y + 0.1, z, 0.8 * radius, 8, 38, 1.2)
          burst('rustChip', tick, x, y + 0.3, z, 0.7 * radius, 6, 38, 1.4)
          return 0.15
        case 'blessing.leapingSpark':
          if (from) leap('molten', tick, from, event, 0.22, 1)
          burst('spark', tick, x, y + 0.9, z, 0.6, 5, 28, 1.3)
          return 0
        case 'blessing.splitEdge':
          if (from) leap('cut', tick, from, event, 0.38, 0)
          burst('spark', tick, x, y + 0.9, z, 0.5, 3, 22)
          return 0
        case 'blessing.dodgeStorm': {
          if (from) leap('cut', tick, from, event, 0.55, 0.2)
          const [c, s] = [0.9 * Math.cos(facing + 0.9), 0.9 * Math.sin(facing + 0.9)]
          streaks.add(
            ...(['slash', tick + 3, 20, x - c, y + 0.6, z - s] as const),
            ...([x + c, y + 1.4, z + s, 0.5, 0.2] as const),
          )
          return 0
        }
        case 'blessing.finalBlow':
          place(x, z, facing, 1.5)
          mark('shatter', tick, LIFE.quick)
          streaks.add(
            ...(['cut', tick, 18, x - 0.5, y + 3, z + 0.5, x, y + 0.1, z] as const),
            ...([0.5, 0.3] as const),
          )
          burst('rustChip', tick, x, y + 0.9, z, 1, 10, 40, 1.6)
          return 0.2
        case 'blessing.lastCoal':
          // 꺼진 몸의 속불이 한 번 더 살아난다
          place(x, z, facing, 4.4)
          mark('forge', tick, LIFE.long, 1)
          mark('call', tick, LIFE.long, 1)
          burst('flame', tick, x, y + 0.4, z, 1.4, 26, 60, 2)
          burst('ash', tick, x, y + 1, z, 2, 26, 80, 1.6)
          burst('spark', tick, x, y + 0.8, z, 1.6, 26, 70, 1.5)
          shine(tick, x, z, 1)
          return 1
      }
      return 0
    },
    taken(tick, x, z, burst) {
      const y = heightAt(x, z)
      place(x, z, 0, 3)
      mark('call', tick, 60)
      burst('spark', tick + 20, x, y + 0.9, z, 1.1, 18, 56, 1.4)
      shine(tick, x, z, 0.6)
    },
    hold({ run }, now, x, z) {
      const stack =
        run?.delve?.endless?.blessings.find(({ id }) => id === 'blessing.orbitShards')?.stack ?? 0
      if (stack === 0) return
      const { count, share, turn, radius } = SHARDS
      const far = share * radius
      const y = heightAt(x, z) + 0.85
      for (let i = 0; i < count; i++) {
        const own = now * turn + (i * 2 * Math.PI) / count
        const back = own - 0.32
        const up = y + 0.12 * Math.sin(3 * own + i)
        streaks.put(
          ...(['blade', x + far * Math.cos(back), up, z + far * Math.sin(back)] as const),
          ...([x + far * Math.cos(own), up, z + far * Math.sin(own)] as const),
          ...([0.2, 0.3, i / count, 0, 0.95] as const),
        )
      }
    },
  }
}
