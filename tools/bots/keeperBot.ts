// 솥지기와 싸우는 봇. 손의 솜씨(`HANDS`)와 담그는 때는 숯어미의 봇(yardBot.ts)과 같고, 불을 밟지 않고 몸 둘레를 돈다.
// 굴의 보스 둘(deepRun.ts)도 이 손으로 싸운다. 띠는 옆으로 비키고 고리는 빈 안쪽에 붙는다. 옛 종지기의 종은 적열이면 친다.
// 뷰만 읽고 명령만 보낸다. 본 것에는 `reaction`틱 늦게 반응한다.
import { BOSSES, OIL } from '../../src/data/bosses.ts'
import { QUENCH } from '../../src/data/player.ts'
import { BASE_RULES } from '../../src/data/rules.ts'
import { SKILLS } from '../../src/data/skills.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { BossId, DeepBossId, StreetBossId } from '../../src/shared/ids.ts'
import { angleDelta, angleTo, distance, TAU, toRadians } from '../../src/shared/math.ts'
import { createRng, nextFloat } from '../../src/shared/rng.ts'
import type { Command, DeepReadonly, MoveDir, Shape, Vec2 } from '../../src/shared/types.ts'
import { DIRECTIONS } from '../../src/sim/player/directions.ts'
import type { SimView } from '../../src/sim/view.ts'
import { overlapsShape } from '../../src/sim/world/shapes.ts'
import { type Hand, type ReadySkills, readySkills, SPARK_REACH } from './bot.ts'
import { reachOf } from './reach.ts'
import type { YardPlan } from './yardBot.ts'

interface Seen {
  heat: number
  boiling: boolean
  boilLeft: number
  health01: number
  flasks: number
  rolls: number
  ready: ReadySkills
  keeper: (Vec2 & { plates: number }) | null
  /** 지금 치면 보스가 흔들리는 마당의 종. 옛 종지기에만 있다 */
  bells: Vec2[]
  /** 타고 있거나 곧 탈 자리 */
  fires: Vec2[]
  hazards: (Vec2 & {
    key: string
    shape: DeepReadonly<Shape>
    facing: number
    left: number
    /** 고리의 빈 안쪽(m) */
    inner: number
  })[]
}

export interface KeeperBotOptions {
  hand: Readonly<Hand>
  plan: YardPlan
  seed: number
  /** 싸움이 열리지 않았으면 여기로 걷는다 */
  center: Readonly<Vec2>
  boss?: 'boss.cauldronKeeper' | DeepBossId | StreetBossId
}

const PRESS_AGAIN = 24
/** 종이 우는 열기. 적열의 문턱보다 조금 높다 */
const BELL_HEAT = 290
/** 이보다 먼 종은 치러 가지 않는다(m) */
const BELL_REACH = 13
const BOIL_LATE = 120
const QUENCH_BLIND = 180
/** 불의 가장자리에서 이만큼 떨어진다(m) */
const FIRE_MARGIN = OIL.radius + 0.7

export function createKeeperBot(options: KeeperBotOptions) {
  const { hand, plan, seed, center, boss = 'boss.cauldronKeeper' } = options
  const RADIUS = BOSSES[boss].radius
  const rng = createRng(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(1 - nextFloat(rng))) * Math.cos(TAU * nextFloat(rng))
  const history: Seen[] = []
  const noticed = new Map<string, { sees: boolean; lead: number }>()
  const pressedAt = { roll: -99, use: -99, flask: -99, skill: -99 }
  let lightDown = false
  let dir: MoveDir = 0
  let aimError = 0
  let blindUntil = 0

  return (view: SimView): Command[] => {
    const { player, time } = view
    const { tick } = time
    const commands: Command[] = []
    history.push(look(view, boss))
    if (history.length > hand.reaction + 1) history.shift()
    const [seen] = history
    const late = hand.reaction

    const press = (command: Command, kind: keyof typeof pressedAt) => {
      if (tick - pressedAt[kind] < PRESS_AGAIN) return
      pressedAt[kind] = tick
      commands.push(command)
    }
    const hold = (down: boolean) => {
      if (down === lightDown) return
      lightDown = down
      commands.push({ type: 'light', down })
    }
    const walk = (x: number, z: number) => {
      let next: MoveDir = 0
      if (x !== 0 || z !== 0) {
        let least = Number.POSITIVE_INFINITY
        for (let i = 1; i < DIRECTIONS.length; i++) {
          const [dx, dz] = DIRECTIONS[i]
          const off = Math.abs(angleDelta(Math.atan2(z, x), Math.atan2(dz, dx)))
          if (off >= least) continue
          least = off
          next = i as MoveDir
        }
      }
      if (next === dir) return
      dir = next
      commands.push({ type: 'move', dir })
    }
    const aimAt = (at: Readonly<Vec2>) => {
      const angle = angleTo(player, at) + aimError
      const away = Math.max(distance(player, at), 0.5)
      const x = Math.round((player.x + away * Math.cos(angle)) * AIM_STEPS_PER_METER)
      const z = Math.round((player.z + away * Math.sin(angle)) * AIM_STEPS_PER_METER)
      commands.push({ type: 'aim', x, z })
    }

    if (tick % 20 === 0) aimError = gauss() * toRadians(hand.aimDegrees)
    const { keeper } = seen
    if (!keeper || !view.boss) {
      hold(false)
      walk(center.x - player.x, center.z - player.z)
      return commands
    }
    const gap = distance(player, keeper) - RADIUS

    // ── 피하기 ──
    let flee: Vec2 | null = null
    let urgent = Number.POSITIVE_INFINITY
    for (const { key, shape, x, z, facing, left, inner } of seen.hazards) {
      let note = noticed.get(key)
      if (!note) {
        const { mean, spread } = hand.rollLead
        const sees = nextFloat(rng) < hand.notice.ground
        note = { sees, lead: Math.max(mean + spread * gauss(), 2) }
        noticed.set(key, note)
      }
      const now = left - late
      if (!note.sees || now < 0 || now >= urgent) continue
      if (!overlapsShape(shape, x, z, facing, player.x, player.z, 0.5)) continue
      if (distance(player, { x, z }) <= inner) continue
      urgent = now
      const off = Math.atan2(player.z - z, player.x - x)
      // 띠는 짧은 쪽으로 비킨다
      const away =
        shape.kind === 'lane'
          ? facing + (angleDelta(facing, off) < 0 ? -Math.PI / 2 : Math.PI / 2)
          : off + (inner > 0 && distance(player, { x, z }) < inner + 1.5 ? Math.PI : 0)
      flee = { x: Math.cos(away), z: Math.sin(away) }
      if (seen.rolls === 0 || now > note.lead || tick - pressedAt.roll < PRESS_AGAIN) continue
      const slips = hand.rollSlip !== undefined && nextFloat(rng) < hand.rollSlip
      walk(slips ? -flee.x : flee.x, slips ? -flee.z : flee.z)
      press({ type: 'roll' }, 'roll')
      hold(false)
      return commands
    }

    if (seen.health01 < hand.drinkBelow && seen.flasks > 0) press({ type: 'flask' }, 'flask')

    // ── 마당의 종 ──
    const bell = seen.heat >= BELL_HEAT ? nearest(player, seen.bells) : null
    if (bell && !flee) {
      const away = distance(player, bell)
      aimAt(bell)
      hold(away <= 2.4)
      if (away > 1.7) walk(bell.x - player.x, bell.z - player.z)
      else walk(0, 0)
      return commands
    }

    // ── 담금 ──
    const boilOut = seen.boiling && (plan === 'often' || seen.boilLeft - late < BOIL_LATE)
    const hot =
      !seen.boiling && (plan === 'often' ? seen.heat >= 500 : keeper.plates > 0 && seen.heat >= 750)
    let aimed = false
    if (
      seen.heat >= QUENCH.minHeat &&
      gap <= BASE_RULES.quenchRange - 0.2 &&
      tick >= blindUntil &&
      tick - pressedAt.use >= PRESS_AGAIN &&
      (boilOut || hot)
    ) {
      if (hand.quenchMiss !== undefined && nextFloat(rng) < hand.quenchMiss) {
        blindUntil = tick + QUENCH_BLIND
      } else {
        aimed = true
        aimAt(keeper)
        press({ type: 'use' }, 'use')
      }
    }

    // ── 때리기 ──
    const { reach, stand } = reachOf(view)
    if (!aimed) aimAt(keeper)
    if (!aimed && hand.usesSkills) {
      const breath = SKILLS['skill.bellowsBreath'].shape.radius - 1
      const ring = SKILLS['skill.ringIron'].shape.radius - 0.3
      if (seen.ready.breath !== null && !seen.boiling && seen.heat < 700 && gap <= breath) {
        press({ type: 'skill', slot: seen.ready.breath }, 'skill')
      } else if (seen.ready.ring !== null && gap <= ring) {
        press({ type: 'skill', slot: seen.ready.ring }, 'skill')
      } else if (seen.ready.sparks !== null && gap <= SPARK_REACH) {
        press({ type: 'skill', slot: seen.ready.sparks }, 'skill')
      }
    }
    const burning = seen.fires.some((fire) => distance(fire, player) < FIRE_MARGIN)
    hold(!flee && !burning && gap <= reach + 0.2)
    if (flee) walk(flee.x, flee.z)
    else if (burning || gap > stand - 0.4) {
      // 불을 밟지 않고 몸에 닿는 쪽으로 간다. 여덟 쪽을 한 걸음씩 견준다
      let best = Number.POSITIVE_INFINITY
      let to: Vec2 = { x: 0, z: 0 }
      for (let i = 1; i < DIRECTIONS.length; i++) {
        const [dx, dz] = DIRECTIONS[i]
        const step = { x: player.x + 1.2 * dx, z: player.z + 1.2 * dz }
        let cost = Math.abs(distance(step, keeper) - RADIUS - (reach - 0.6))
        for (const fire of seen.fires) {
          cost += 6 * Math.max(FIRE_MARGIN - distance(fire, step), 0)
        }
        // 담을 등지고 갇히지 않는다
        cost += 3 * Math.max(distance(step, center) - 20, 0)
        if (cost >= best) continue
        best = cost
        to = { x: dx, z: dz }
      }
      walk(to.x, to.z)
    } else walk(0, 0)
    return commands
  }
}

function nearest(from: Readonly<Vec2>, spots: readonly Vec2[]): Vec2 | null {
  let best: Vec2 | null = null
  let least = BELL_REACH
  for (const each of spots) {
    const away = distance(from, each)
    if (away >= least) continue
    least = away
    best = each
  }
  return best
}

function look({ player, enemies, fields, foeFields, hazards, boss }: SimView, who: BossId): Seen {
  const keeper = enemies.find(({ alive, id }) => alive && id === who)
  // 버티고 있는 마지막 판은 담가도 깨지지 않으므로 세지 않는다
  const frail = (keeper?.plates ?? 0) - ((boss?.guard01 ?? 0) > 0 ? 1 : 0)
  const seen: Seen = {
    heat: player.heat,
    boiling: player.boil.state !== 'none',
    boilLeft: player.boil.left01 * BASE_RULES.boilTicks,
    health01: player.health / player.healthMax,
    flasks: player.flask.charges,
    rolls: player.roll.charges,
    ready: readySkills(player.skills),
    keeper: keeper ? { x: keeper.x, z: keeper.z, plates: frail } : null,
    bells: [],
    fires: [],
    hazards: [],
  }
  for (const { alive, kind, owner, x, z, litLeft } of fields) {
    if (!alive || owner !== 'enemy') continue
    if (kind === 'firePool' || litLeft !== undefined) seen.fires.push({ x, z })
  }
  // 이미 흔들리고 있거나 소리가 가는 중이면 아껴 둔다
  const rung = boss?.ringer?.bells ?? []
  if (!keeper?.open && rung.every(({ wave01 }) => wave01 === 0)) {
    for (const { x, z, ready01 } of rung) if (ready01 === 1) seen.bells.push({ x, z })
  }
  for (const { alive, x, z } of foeFields ?? []) if (alive) seen.fires.push({ x, z })
  hazards.forEach(({ alive, gen, shape, x, z, facing, total, elapsed, inner = 0 }, index) => {
    if (!alive || !shape) return
    seen.hazards.push({ key: `${index}:${gen}`, shape, x, z, facing, left: total - elapsed, inner })
  })
  return seen
}
