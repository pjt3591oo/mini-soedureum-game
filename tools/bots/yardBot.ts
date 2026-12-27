// 숯어미와 싸우는 봇. 손의 솜씨(`HANDS`)는 교전 봇과 같고 겨누는 것과 담그는 때만 보스전의 것이다.
// 뷰만 읽고 명령만 보낸다. 본 것에는 `reaction`틱 늦게 반응한다.
import { bossAttackOf } from '../../src/data/bosses.ts'
import { QUENCH } from '../../src/data/player.ts'
import { BASE_RULES } from '../../src/data/rules.ts'
import { SKILLS } from '../../src/data/skills.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import { angleDelta, angleTo, distance, TAU, toRadians } from '../../src/shared/math.ts'
import { createRng, nextFloat } from '../../src/shared/rng.ts'
import type { Command, DeepReadonly, MoveDir, Shape, Vec2 } from '../../src/shared/types.ts'
import { DIRECTIONS } from '../../src/sim/player/directions.ts'
import type { SimView } from '../../src/sim/view.ts'
import { overlapsShape } from '../../src/sim/world/shapes.ts'
import { type Hand, type ReadySkills, readySkills, SPARK_REACH } from './bot.ts'
import { reachOf } from './reach.ts'

/** 긴 백열은 끓음의 끝까지 때리고, 잦은 담금은 황열부터 담근다(03의 7절) */
export type YardPlan = 'long' | 'often'

interface Seen {
  heat: number
  boiling: boolean
  boilLeft: number
  health01: number
  flasks: number
  rolls: number
  ready: ReadySkills
  mother: (Vec2 & { radius: number; plates: number }) | null
  /** 재바람까지 남은 틱. 들이쉬지 않으면 null이다 */
  wind: number | null
  moths: Vec2[]
  hazards: (Vec2 & {
    key: string
    shape: DeepReadonly<Shape>
    facing: number
    left: number
  })[]
}

export interface YardBotOptions {
  hand: Readonly<Hand>
  plan: YardPlan
  seed: number
  /** 싸움이 열리지 않았으면 여기로 걷는다 */
  center: Readonly<Vec2>
}

const PRESS_AGAIN = 24
const BOIL_LATE = 120
const QUENCH_BLIND = 180
/** 재바람이 이만큼 남으면 담근다. 들어 올리는 16틱보다 길다 */
const WIND_LATE = 34
/** 이 안의 나방은 보스보다 먼저 쓴다(m) */
const SWEEP_REACH = 2

export function createYardBot({ hand, plan, seed, center }: YardBotOptions) {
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
    history.push(look(view))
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
    const { mother } = seen
    if (!mother || !view.boss) {
      hold(false)
      walk(center.x - player.x, center.z - player.z)
      return commands
    }
    const gap = distance(player, mother) - mother.radius

    // ── 피하기 ──
    let flee: Vec2 | null = null
    let urgent = Number.POSITIVE_INFINITY
    for (const { key, shape, x, z, facing, left } of seen.hazards) {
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
      urgent = now
      const away = Math.atan2(player.z - z, player.x - x)
      flee = { x: Math.cos(away), z: Math.sin(away) }
      if (seen.rolls === 0 || now > note.lead || tick - pressedAt.roll < PRESS_AGAIN) continue
      const slips = hand.rollSlip !== undefined && nextFloat(rng) < hand.rollSlip
      walk(slips ? -flee.x : flee.x, slips ? -flee.z : flee.z)
      press({ type: 'roll' }, 'roll')
      hold(false)
      return commands
    }

    if (seen.health01 < hand.drinkBelow && seen.flasks > 0) press({ type: 'flask' }, 'flask')

    // ── 담금. 재바람 직전이면 아깝지 않다 ──
    const windSoon = seen.wind !== null && seen.wind - late <= WIND_LATE
    const boilOut = seen.boiling && (plan === 'often' || seen.boilLeft - late < BOIL_LATE)
    const hot =
      !seen.boiling && (plan === 'often' ? seen.heat >= 500 : mother.plates > 0 && seen.heat >= 750)
    let aimed = false
    if (
      seen.heat >= QUENCH.minHeat &&
      gap <= BASE_RULES.quenchRange - 0.2 &&
      tick >= blindUntil &&
      tick - pressedAt.use >= PRESS_AGAIN &&
      (windSoon || boilOut || hot)
    ) {
      if (hand.quenchMiss !== undefined && nextFloat(rng) < hand.quenchMiss) {
        blindUntil = tick + QUENCH_BLIND
      } else {
        aimed = true
        aimAt(mother)
        press({ type: 'use' }, 'use')
      }
    }

    // ── 때리기. 덜 달궈졌으면 곁의 나방부터 쓴다 ──
    const { reach, stand } = reachOf(view)
    const moth = seen.moths
      .filter((each) => distance(player, each) <= SWEEP_REACH)
      .sort((a, b) => distance(player, a) - distance(player, b))[0]
    const sweeping = moth !== undefined && !seen.boiling
    if (!aimed) aimAt(sweeping ? moth : mother)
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
    hold(!flee && (sweeping || gap <= reach + 0.2))
    if (flee) walk(flee.x, flee.z)
    else if (gap > stand - 0.4) walk(mother.x - player.x, mother.z - player.z)
    else walk(0, 0)
    return commands
  }
}

function look({ player, enemies, moths, hazards }: SimView): Seen {
  const mother = enemies.find(({ alive, id }) => alive && id === 'boss.charMother')
  const seen: Seen = {
    heat: player.heat,
    boiling: player.boil.state !== 'none',
    boilLeft: player.boil.left01 * BASE_RULES.boilTicks,
    health01: player.health / player.healthMax,
    flasks: player.flask.charges,
    rolls: player.roll.charges,
    ready: readySkills(player.skills),
    mother: mother ? { x: mother.x, z: mother.z, radius: 1.1, plates: mother.plates } : null,
    wind: null,
    moths: moths.filter(({ alive }) => alive).map(({ x, z }) => ({ x, z })),
    hazards: [],
  }
  hazards.forEach(({ alive, gen, attack, shape, x, z, facing, total, elapsed }, index) => {
    if (!alive) return
    const left = total - elapsed
    if (attack === bossAttackOf('attack.ashWind').id) seen.wind = left
    if (shape) seen.hazards.push({ key: `${index}:${gen}`, shape, x, z, facing, left })
  })
  return seen
}
