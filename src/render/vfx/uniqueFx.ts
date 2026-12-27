// 싸움을 바꾸는 이름쇠 스물넷의 효과(05의 13.8절). 고유 스킬의 자국과 띠(jobMarks, jobStreaks)에 함께 그려 드로우콜이 늘지 않는다.
// 색의 몫은 직업과 같다: 불은 풀무잡이, 녹은 사슬꾼, 옅은 쇳빛은 날벼림이, 땅의 금과 김은 담금장이. 함께 쓰는 넷은 종의 황동이다.
import type { UniqueId } from '../../shared/growthIds.ts'
import type { JobFieldData } from '../../shared/jobs.ts'
import type { DeepReadonly, SimEvent } from '../../shared/types.ts'
import type { Burst } from '../frame/statusPuffs.ts'
import type { RenderView } from '../types.ts'
import type { JobMarkKind, JobMarkShape, JobMarks } from './jobMarks.ts'
import type { JobStreaks } from './jobStreaks.ts'

type Fired = Extract<SimEvent, { type: 'uniqueFired' }>
type Died = Extract<SimEvent, { type: 'enemyDied' }>
type Field = DeepReadonly<JobFieldData>

/** 자국이 남는 틱 */
const LIFE = {
  ...{ crater: 58, seam: 46, burst: 60, anvil: 66, scorch: 44, lung: 44, sweep: 30, quake: 62 },
  ...{ dent: 54, shatter: 42, bell: 66, four: 58, tally: 30, shade: 24 },
}
/** 한 틱에 그리는 그림자 날과 실금의 터짐. 떼를 한꺼번에 쳐도 자국의 칸이 모자라지 않게 한다 */
const MOST = { shade: 14, shatter: 5, split: 12, cracked: 16 }
/** 쓰러진 자리를 적어 두는 수와, 이 안의 것만 몸으로 빨려 온다(틱) */
const FALLS = { room: 12, ticks: 12, long: 26 }
/** 걷는 담이 남기는 숯 띠의 가장 긴 길이(m) */
const TRAIL = 4.5
/** 빛을 다시 켜기까지의 틱. 잇달아 터져도 깜빡이지 않는다 */
const GLOW_GAP = 40

/** 0~1. 칸과 순번으로만 정해져 프레임마다 같다 */
const scatter = (i: number, salt: number) => {
  const v = Math.sin(i * 91.7 + salt * 217.3) * 43758.5453
  return v - Math.floor(v)
}

export interface UniqueKit {
  marks: JobMarks
  streaks: JobStreaks
  heightAt(x: number, z: number): number
  /** 사건이 켠 빛 */
  glow(tick: number, x: number, z: number, power: number): void
  /** 앞으로 뻗는 불줄기 */
  jet(
    tick: number,
    life: number,
    x: number,
    z: number,
    facing: number,
    long: number,
    half: number,
    heat: number,
  ): void
}

export interface UniqueFx {
  /** 효과를 그리고 화면을 미는 세기(0~1)를 돌려준다. 모르는 이름쇠면 null이다 */
  fired(event: Fired, view: RenderView, burst: Burst): number | null
  /** 쓰러진 자리. 불씨와 쇳조각이 여기서 몸으로 온다 */
  fell(event: Died): void
  /** 이름쇠가 바꾼 장판. 제 그림만으로 되면 true다 */
  field(field: Field, show: number): boolean
  /** 걸려 있는 동안 발밑에 도는 것과 실금이 간 적 */
  hold(view: RenderView, now: number, x: number, z: number): void
}

export function createUniqueFx({ marks, streaks, heightAt, glow, jet }: UniqueKit): UniqueFx {
  const falls = Array.from({ length: FALLS.room }, () => ({ x: 0, z: 0, tick: -1e9 }))
  let nextFall = 0
  /** 이 틱에 몸으로 불러 모을 것. 쓰러진 사건이 뒤에 올 수 있어 그릴 때 잇는다 */
  const feeds: { tick: number; heat: number; most: number }[] = []
  /** 틱마다 새로 세는 수 */
  const spent = { tick: -1, shade: 0, shatter: 0, split: 0 }
  let glowed = -1e9
  /** 걷는 담이 놓인 자리 */
  const start = { gen: -1, x: 0, z: 0 }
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
  /** 두 점 사이를 나는 쇳조각이나 불씨 */
  const stream = (
    tick: number,
    life: number,
    x: number,
    z: number,
    to: Readonly<{ x: number; z: number }>,
    heat: number,
  ) => {
    const [ay, by] = [heightAt(x, z) + 0.7, heightAt(to.x, to.z) + 1.1]
    streaks.add('scrap', tick, life, x, ay, z, to.x, by, to.z, 0.75, heat)
  }
  /** 몸 높이의 짧은 칼금 */
  const slash = (
    ...[kind, tick, life, x, z, turn, long, width, lean, heat]: [
      kind: 'shade' | 'slash',
      tick: number,
      life: number,
      x: number,
      z: number,
      turn: number,
      long: number,
      width: number,
      lean: number,
      heat: number,
    ]
  ) => {
    const [c, s] = [0.5 * long * Math.cos(turn), 0.5 * long * Math.sin(turn)]
    const y = heightAt(x, z) + 0.95
    streaks.add(kind, tick, life, x - c, y - lean, z - s, x + c, y + lean, z + s, width, heat)
  }

  return {
    fired(event, view, burst) {
      const { unique, tick, x, z, shape, from } = event
      const { player } = view
      const facing = event.facing ?? player.facing
      const y = heightAt(x, z)
      const hot = player.heat / 1000
      const radius = !shape ? 2 : shape.kind === 'lane' ? shape.length : shape.radius
      const half =
        shape?.kind === 'lane'
          ? shape.width / 2
          : shape?.kind === 'sector'
            ? Math.min((shape.degrees * Math.PI) / 360, Math.PI)
            : Math.PI
      if (spent.tick !== tick) {
        spent.tick = tick
        spent.shade = spent.shatter = spent.split = 0
      }
      const [c, s] = [Math.cos(facing), Math.sin(facing)]
      switch (unique) {
        // ── 담금장이 ──
        case 'unique.craterHead':
          mark('slam', tick, LIFE.crater, place(x, z, facing + tick, radius), hot)
          burst('dust', tick, x, y + 0.12, z, 0.95 * radius, 11, 44)
          burst('rustChip', tick, x, y + 0.2, z, 0.6 * radius, 8, 40, 1.5)
          return 0.35
        case 'unique.lingeringSteam':
          burst('steam', tick, x, y + 0.2, z, 0.95 * radius, 12, 56)
          return 0
        case 'unique.chainQuench': {
          // 쇳물이 앞 자리에서 뛰어와 터진다
          if (from) {
            const gap = Math.hypot(x - from.x, z - from.z)
            const way = Math.atan2(z - from.z, x - from.x)
            mark('seam', tick - 5, LIFE.seam, place(from.x, from.z, way, gap, 0.8), 1)
            const [ay, by] = [heightAt(from.x, from.z) + 1, y + 0.9]
            streaks.add('molten', tick - 5, 30, from.x, ay, from.z, x, by, z, 0.42, 0)
          }
          mark('quake', tick, LIFE.burst, place(x, z, facing, radius), 1)
          burst('steam', tick, x, y + 0.4, z, 0.8 * radius, 12, 54)
          burst('spark', tick, x, y + 0.7, z, 0.9 * radius, 18, 40, 1.3)
          burst('flame', tick, x, y + 0.3, z, 0.5 * radius, 9, 36, 1.4)
          shine(tick, x, z, 0.8)
          return 0.5
        }
        case 'unique.endlessForge':
          feeds.push({ tick, heat: 1, most: 3 })
          return 0
        case 'unique.anvilSeal':
          mark('anvil', tick, LIFE.anvil, place(x, z, facing, radius, half), hot)
          for (let i = 1; i < 6; i++) {
            const far = (i * radius) / 5.4
            const [px, pz] = [x + far * c, z + far * s]
            const py = heightAt(px, pz)
            burst('dust', tick + 2 * i, px, py + 0.1, pz, 0.8 * half, 5, 42)
            burst('rustChip', tick + 2 * i, px, py + 0.2, pz, 0.6 * half, 3, 36, 1.5)
          }
          burst('spark', tick, x + 1.2 * c, y + 0.4, z + 1.2 * s, 0.9, 12, 32)
          return 0.7
        // ── 풀무잡이 ──
        case 'unique.threeMouths': {
          const wide = shape?.kind === 'lane' ? half : Math.min(half * radius, 0.9)
          jet(tick, 20, x, z, facing, radius, wide, hot)
          mark('scorch', tick, LIFE.scorch, place(x, z, facing, radius, wide), hot)
          return 0
        }
        case 'unique.splitCoal':
          burst('spark', tick, x, y + 0.7, z, 1.8, 18, 38, 1.4)
          burst('rustChip', tick, x, y + 0.6, z, 1.2, 6, 34, 1.4)
          return 0.2
        case 'unique.walkingWall':
        case 'unique.rainFollower':
          burst('spark', tick, x, y + 0.3, z, 2.4, 14, 42, 1.3)
          burst('smoke', tick, x, y + 0.2, z, 1.6, 4, 60)
          return 0
        case 'unique.deepLung':
          mark('lung', tick, LIFE.lung, place(x, z, facing, 3.4), 1)
          burst('flame', tick + 18, x, y + 0.2, z, 1.5, 16, 40, 1.6)
          burst('spark', tick + 18, x, y + 0.5, z, 2.2, 16, 40, 1.3)
          shine(tick + 12, x, z, 0.9)
          return 0.3
        // ── 사슬꾼 ──
        case 'unique.twinWeights': {
          mark('chainSweep', tick, LIFE.sweep, place(x, z, facing, radius, half), hot, 2)
          const [px, pz] = [x + 0.9 * radius * c, z + 0.9 * radius * s]
          mark('dent', tick + 1, LIFE.dent, place(px, pz, facing, 1.3), hot)
          const [ay, by] = [y + 1.05, heightAt(px, pz) + 0.3]
          streaks.add('chain', tick - 2, 16, x, ay, z, px, by, pz, 0.17, hot)
          burst('rustChip', tick, px, by, pz, 0.8, 5, 32, 1.6)
          return 0
        }
        case 'unique.roamingChain':
          feeds.push({ tick, heat: 0, most: 3 })
          burst('dust', tick, x, y + 0.1, z, 2.4, 6, 36)
          return 0
        case 'unique.gatheredForce':
          mark('quake', tick, LIFE.quake, place(x, z, facing, 4.4), hot)
          burst('rustChip', tick, x, y + 0.5, z, 3, 20, 48, 1.8)
          burst('dust', tick, x, y + 0.1, z, 3.6, 18, 50)
          return 1
        case 'unique.nailedNet':
          burst('rustChip', tick, x, y + 0.2, z, 0.85 * radius, 10, 32, 1.4)
          return 0
        case 'unique.ironStep':
          mark('quake', tick, LIFE.quake, place(x, z, facing, radius), hot)
          mark('dent', tick, LIFE.dent, place(x, z, facing, 0.55 * radius), hot)
          burst('dust', tick, x, y + 0.1, z, 0.95 * radius, 16, 46)
          burst('rustChip', tick, x, y + 0.2, z, 0.6 * radius, 9, 38, 1.5)
          return 0.45
        // ── 날벼림이 ──
        case 'unique.mirrorEdge': {
          if (spent.shade++ >= MOST.shade) return 0
          // 앞선 베임을 거울로 뒤집은 쪽으로 긋는다
          const turn = facing + 0.9 + 0.5 * scatter(spent.shade, tick % 89)
          slash('shade', tick, LIFE.shade, x, z, turn, 2.9, 0.5, -0.45, hot)
          burst('ash', tick, x, y + 0.9, z, 0.8, 4, 34, 1.5)
          return 0
        }
        case 'unique.thinCrack':
          if (spent.shatter++ >= MOST.shatter) return 0
          mark('shatter', tick, LIFE.shatter, place(x, z, facing, radius), hot)
          slash('slash', tick, 18, x, z, facing + 0.7, 2.6, 0.5, 0.6, hot)
          burst('rustChip', tick, x, y + 0.8, z, 0.9 * radius, 9, 38, 1.4)
          burst('spark', tick, x, y + 0.8, z, 0.7 * radius, 7, 30)
          return 0.2
        case 'unique.splitReturn':
          if (spent.split++ >= MOST.split) return 0
          slash('slash', tick, 14, x, z, facing + Math.PI / 2, 1.3, 0.3, 0.2, hot)
          burst('spark', tick, x, y + 0.8, z, 0.6, 4, 24, 1.3)
          return 0
        case 'unique.lastForge':
          mark('tally', tick, LIFE.tally, place(x, z, facing, 1.8), hot)
          return 0
        case 'unique.nightSoles':
          burst('ash', tick, x, y + 0.4, z, 1.6, 16, 46, 1.6)
          slash('shade', tick, 26, x, z, facing + 1.2, 3, 0.7, 0.3, 0)
          return 0
        // ── 함께 ──
        case 'unique.bellHood':
          mark('bell', tick, LIFE.bell, place(x, z, facing, radius), hot)
          burst('dust', tick, x, y + 0.12, z, 0.9 * radius, 24, 52)
          burst('rustChip', tick + 3, x, y + 0.3, z, 0.6 * radius, 10, 42, 1.3)
          return 0.6
        case 'unique.scrapEater':
          feeds.push({ tick, heat: 0, most: 5 })
          burst('spark', tick + FALLS.long - 6, x, y + 1.1, z, 0.6, 7, 28)
          return 0
        case 'unique.oldName':
          for (let i = 0; i < 3; i++) stream(tick + 5 * i, 34, x, z, player, 1)
          burst('spark', tick, x, y + 0.9, z, 1.2, 12, 40, 1.3)
          return 0.3
        case 'unique.fourthRing':
          mark('four', tick, LIFE.four, place(x, z, facing, 3.6), hot)
          burst('spark', tick, x, y + 0.9, z, 1.3, 12, 34)
          return 0
      }
      return null
    },
    fell({ x, z, tick }) {
      const one = falls[nextFall]
      nextFall = (nextFall + 1) % falls.length
      one.x = x
      one.z = z
      one.tick = tick
    },
    field({ unique, x, z, facing, radius, heated, branch, gen, left, total }, show) {
      const [age, seed, hot] = [1 - left / total, gen % 97, heated ? 1 : 0]
      if (unique === 'unique.lingeringSteam') {
        marks.put('steamRing', place(x, z, 0, radius), age, show, hot, seed, 0)
        return true
      }
      if (unique === 'unique.nailedNet') {
        marks.put('nails', place(x, z, 0.4, radius), age, Math.min(left / 14, 1), hot, seed, 0)
      } else if (unique === 'unique.walkingWall' && branch !== 'b') {
        if (start.gen !== gen) {
          start.gen = gen
          start.x = x
          start.z = z
        }
        // 담은 `facing`으로 누워 있고 그 옆으로 나아간다
        const gone = Math.min(Math.hypot(x - start.x, z - start.z), TRAIL)
        if (gone < 0.4) return false
        const way = Math.atan2(z - start.z, x - start.x)
        const [bx, bz] = [x - gone * Math.cos(way), z - gone * Math.sin(way)]
        marks.put('charred', place(bx, bz, way, gone, radius), 0.22, show, hot, seed, 0)
      } else if (unique === 'unique.rainFollower') {
        // 따라오는 불비의 테. 어디까지 내리는지 움직이는 동안에도 읽힌다
        const lean = facing + 0.02 * left
        for (let i = 0; i < 3; i++) {
          const turn = lean + (i * 2 * Math.PI) / 3
          const [ax, az] = [x + radius * Math.cos(turn), z + radius * Math.sin(turn)]
          const [bx, bz] = [x + radius * Math.cos(turn + 0.5), z + radius * Math.sin(turn + 0.5)]
          const [ay, by] = [heightAt(ax, az) + 0.25, heightAt(bx, bz) + 0.25]
          streaks.put('ember', ax, ay, az, bx, by, bz, 0.16, 0, scatter(i, 3), hot, 0.8 * show)
        }
      }
      return false
    },
    hold({ player, run, enemies, time }, now, x, z) {
      for (const { tick, heat, most } of feeds) {
        let count = 0
        for (const fall of falls) {
          const since = tick - fall.tick
          if (count >= most || since < 0 || since > FALLS.ticks) continue
          stream(tick + 2 * count, FALLS.long, fall.x, fall.z, { x, z }, heat)
          count += 1
        }
      }
      feeds.length = 0
      if (!player.alive) return
      for (const { id, stacks, left, left01 } of run?.growth?.effects ?? []) {
        const seen = left === null ? 1 : Math.min(left / 16, 1)
        const age = 1 - left01
        if (id === 'boon.gatheredForce') {
          marks.put('force', place(x, z, 0, 1.7), age, seen, player.heat / 1000, 1, stacks)
        } else if (id === 'boon.nightSoles') {
          marks.put('night', place(x, z, player.facing, 1.9), age, seen, 0, 2, 0)
        } else if (id === 'boon.oldName') {
          marks.put('name', place(x, z, 0, 2.2), age, seen, 1, 3, 0)
        }
      }
      // 실금이 간 적의 몸에 옅은 금이 하나 선다
      let cracked = 0
      const t = (time.worldTickAge + now - time.tick) / time.worldTickSpan
      for (const foe of enemies) {
        if (!foe.alive || !foe.thinCrack || cracked >= MOST.cracked) continue
        cracked += 1
        const [fx, fz] = [foe.px + (foe.x - foe.px) * t, foe.pz + (foe.z - foe.pz) * t]
        const y = heightAt(fx, fz)
        const seen = 0.85 * Math.min(foe.thinCrack / 20, 1)
        streaks.put(
          ...(['cut', fx - 0.3, y + 1.75, fz + 0.3, fx + 0.3, y + 0.5, fz - 0.3] as const),
          ...([0.13, 0.3, scatter(foe.gen, 5), 0, seen] as const),
        )
      }
    },
  }
}

/** 도형으로 떼를 한꺼번에 치는 것. 맞은 적이 모두 희게 켜지지 않게 되먹임을 줄인다 */
export const FOLLOWS: ReadonlySet<UniqueId> = new Set<UniqueId>([
  ...(['unique.craterHead', 'unique.lingeringSteam', 'unique.chainQuench'] as const),
  ...(['unique.anvilSeal', 'unique.threeMouths', 'unique.twinWeights'] as const),
  ...(['unique.nailedNet', 'unique.ironStep', 'unique.thinCrack', 'unique.bellHood'] as const),
])
