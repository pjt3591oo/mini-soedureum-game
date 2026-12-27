// 큰풀무와 싸우는 봇. 손의 솜씨(`HANDS`)와 담그는 때는 숯어미의 봇(yardBot.ts)과 같고, 바람이 불면 모루 뒤에서 두드리고 멎으면 몸통으로 달린다.
// 뷰만 읽고 명령만 보낸다. 본 것에는 `reaction`틱 늦게 반응한다.
import { GREAT_BELLOWS, GREAT_BELLOWS_BODY } from '../../src/data/greatBellows.ts'
import { PLAYER_SPEED, QUENCH } from '../../src/data/player.ts'
import { BASE_RULES } from '../../src/data/rules.ts'
import { SKILLS } from '../../src/data/skills.ts'
import { AIM_STEPS_PER_METER, TICKS_PER_SEC } from '../../src/shared/constants.ts'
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
  body: (Vec2 & { plates: number; groggy: boolean }) | null
  stage: 'lead' | 'blow' | 'still'
  /** 이 구간에 남은 틱 */
  left: number
  /** 주둥이가 보는 방향 */
  wind: number
  helpers: Vec2[]
  hazards: (Vec2 & {
    key: string
    shape: DeepReadonly<Shape>
    facing: number
    left: number
  })[]
}

export interface BellowsBotOptions {
  hand: Readonly<Hand>
  plan: YardPlan
  seed: number
  /** 싸움이 열리지 않았으면 여기로 걷는다 */
  center: Readonly<Vec2>
  anvils: readonly Readonly<Vec2>[]
}

const PRESS_AGAIN = 24
const BOIL_LATE = 120
const QUENCH_BLIND = 180
const { radius: RADIUS, neck: NECK } = GREAT_BELLOWS_BODY
/** 모루 뒤에 서는 거리(m)와, 달려가는 틱에 더하는 여유 */
const SHELTER = 1.5
const LEAVE_SLACK = 12
/** 돌풍은 이만큼 남았을 때 비켜선다. 더 일찍 나서면 그늘 밖에서 식는다 */
const SIDESTEP = 40
/** 피하는 데 드는 틱에 더하는 여유 */
const PRESS_SLACK = 6
/** 이 안의 비틀쇠를 모루보다 먼저 친다(m) */
const GUARD = 2.6

export function createBellowsBot({ hand, plan, seed, center, anvils }: BellowsBotOptions) {
  const rng = createRng(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(1 - nextFloat(rng))) * Math.cos(TAU * nextFloat(rng))
  const history: Seen[] = []
  const noticed = new Map<string, { sees: boolean; lead: number }>()
  const pressedAt = { roll: -99, use: -99, flask: -99, skill: -99 }
  let lightDown = false
  let dir: MoveDir = 0
  let aimError = 0
  let blindUntil = 0
  let anvil = -1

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
    /** 모루에 걸리지 않게 옆으로 비켜 간다 */
    const walkTo = (to: Readonly<Vec2>) => {
      let best = Number.POSITIVE_INFINITY
      let step: Vec2 = { x: 0, z: 0 }
      for (let i = 1; i < DIRECTIONS.length; i++) {
        const [dx, dz] = DIRECTIONS[i]
        const next = { x: player.x + 0.8 * dx, z: player.z + 0.8 * dz }
        let cost = distance(next, to)
        for (const each of anvils) cost += 6 * Math.max(1.35 - distance(next, each), 0)
        if (cost >= best) continue
        best = cost
        step = { x: dx, z: dz }
      }
      walk(step.x, step.z)
    }
    const aimAt = (at: Readonly<Vec2>) => {
      const angle = angleTo(player, at) + aimError
      const away = Math.max(distance(player, at), 0.5)
      const x = Math.round((player.x + away * Math.cos(angle)) * AIM_STEPS_PER_METER)
      const z = Math.round((player.z + away * Math.sin(angle)) * AIM_STEPS_PER_METER)
      commands.push({ type: 'aim', x, z })
    }

    if (tick % 20 === 0) aimError = gauss() * toRadians(hand.aimDegrees)
    const { body } = seen
    if (!body || !view.boss) {
      hold(false)
      walk(center.x - player.x, center.z - player.z)
      return commands
    }
    // 관도 몸이다. 몸의 가운데보다 가까운 쪽을 잰다
    const gap = Math.min(distance(player, body) - RADIUS, neckGap(player, body))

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
      // 너무 일찍 나서지 않는다. 돌풍은 그늘을, 주름 찍기는 담글 틈을 버리게 한다
      const runOut =
        shape.kind === 'circle'
          ? ((shape.radius + 0.5 - distance(player, { x, z })) / PLAYER_SPEED) * TICKS_PER_SEC
          : SIDESTEP - PRESS_SLACK
      if (now > Math.max(runOut + PRESS_SLACK, note.lead)) continue
      // 판을 다 깰 열기가 있고 먼저 닿으면 담금으로 끊는다
      const dash = ((gap - BASE_RULES.quenchRange) / PLAYER_SPEED) * TICKS_PER_SEC
      if (shape.kind === 'circle' && seen.heat >= 750 && dash + QUENCH.plungeTick + 4 < now)
        continue
      urgent = now
      // 돌풍은 옆으로 비킨다. 한가운데면 몸통에 가까워지는 쪽이다
      const across = (player.z - z) * Math.cos(facing) - (player.x - x) * Math.sin(facing)
      const inward = (body.z - player.z) * Math.cos(facing) - (body.x - player.x) * Math.sin(facing)
      const side = Math.sign(Math.abs(across) > 0.7 ? across : inward) || 1
      const away = shape.kind === 'lane' ? facing + (side * Math.PI) / 2 : angleTo({ x, z }, player)
      flee = { x: Math.cos(away), z: Math.sin(away) }
      if (seen.rolls === 0 || now > note.lead || tick - pressedAt.roll < PRESS_AGAIN) continue
      const slips = hand.rollSlip !== undefined && nextFloat(rng) < hand.rollSlip
      walk(slips ? -flee.x : flee.x, slips ? -flee.z : flee.z)
      press({ type: 'roll' }, 'roll')
      hold(false)
      return commands
    }

    if (seen.health01 < hand.drinkBelow && seen.flasks > 0) press({ type: 'flask' }, 'flask')

    // 바람을 등지지 않는 가장 가까운 모루. 바람마다 한 번만 고른다
    const nearest = Math.min(...anvils.map((each) => distance(player, each)))
    const run = ((nearest - SHELTER) / PLAYER_SPEED) * TICKS_PER_SEC + LEAVE_SLACK
    const sheltering =
      !body.groggy && (seen.stage === 'blow' ? seen.left > late : seen.left - late < run)
    if (!sheltering) anvil = -1
    else if (anvil < 0) {
      anvil = anvils.reduce(
        (best, each, i) => (distance(player, each) < distance(player, anvils[best]) ? i : best),
        0,
      )
    }
    const cover = anvils[anvil]
    const spot = cover && {
      x: cover.x + SHELTER * Math.cos(seen.wind),
      z: cover.z + SHELTER * Math.sin(seen.wind),
    }
    const helper = seen.helpers
      .filter((each) => distance(player, each) < GUARD)
      .sort((a, b) => distance(player, a) - distance(player, b))[0]

    // ── 담금 ──
    const boilOut = seen.boiling && (plan === 'often' || seen.boilLeft - late < BOIL_LATE)
    const hot =
      !seen.boiling && (plan === 'often' ? seen.heat >= 500 : body.plates > 0 && seen.heat >= 750)
    const open = seen.stage !== 'blow'
    const reachable = open && gap <= BASE_RULES.quenchRange - 0.2
    // 비틀쇠가 곁에 있으면 창이 흐른다. 넘치기 전에 비틀쇠라도 담근다
    const spill = seen.boiling && seen.boilLeft - late < BOIL_LATE && helper !== undefined
    let aimed = false
    if (
      seen.heat >= QUENCH.minHeat &&
      tick >= blindUntil &&
      tick - pressedAt.use >= PRESS_AGAIN &&
      ((reachable && (boilOut || hot || seen.boiling)) || spill)
    ) {
      if (hand.quenchMiss !== undefined && nextFloat(rng) < hand.quenchMiss) {
        blindUntil = tick + QUENCH_BLIND
      } else {
        aimed = true
        aimAt(reachable ? body : (helper ?? body))
        press({ type: 'use' }, 'use')
      }
    }

    // ── 때리기 ──
    const { reach, stand } = reachOf(view)
    if (spot) {
      const target = helper ?? cover
      if (!aimed) aimAt(target)
      hold(!flee && (helper !== undefined || distance(player, spot) < 0.9))
      if (flee) walk(flee.x, flee.z)
      else if (distance(player, spot) > 0.5) walkTo(spot)
      else walk(0, 0)
      return commands
    }
    if (!aimed) aimAt(gap < distance(player, body) - RADIUS ? neckPoint(player, body) : body)
    const full = hot || seen.boiling
    if (!aimed && open && !full && hand.usesSkills) {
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
    hold(!flee && gap <= reach + 0.2)
    if (flee) walk(flee.x, flee.z)
    else if (gap > stand - 0.4) walkTo(neckPoint(player, body))
    else walk(0, 0)
    return commands
  }
}

/** 관의 축에서 가장 가까운 자리. 몸은 남쪽을 본다 */
const neckPoint = (at: Readonly<Vec2>, body: Readonly<Vec2>): Vec2 => ({
  x: body.x,
  z: Math.min(Math.max(at.z, body.z), body.z + NECK.length),
})
const neckGap = (at: Readonly<Vec2>, body: Readonly<Vec2>): number =>
  distance(at, neckPoint(at, body)) - NECK.radius

function look({ player, enemies, boss, hazards }: SimView): Seen {
  const body = enemies.find(({ alive, id }) => alive && id === 'boss.greatBellows')
  const { stage = 'lead', stage01 = 0, nozzle } = boss?.bellows ?? {}
  const ticks = { lead: GREAT_BELLOWS.firstRestTicks, blow: 480, still: 240 }[stage]
  const seen: Seen = {
    heat: player.heat,
    boiling: player.boil.state !== 'none',
    boilLeft: player.boil.left01 * BASE_RULES.boilTicks,
    health01: player.health / player.healthMax,
    flasks: player.flask.charges,
    rolls: player.roll.charges,
    ready: readySkills(player.skills),
    body: body
      ? { x: body.x, z: body.z, plates: body.plates, groggy: (boss?.groggy01 ?? 0) > 0 }
      : null,
    ...{ stage, left: ticks * (1 - stage01), wind: nozzle?.facing ?? Math.PI / 2 },
    helpers: enemies
      .filter(({ alive, id }) => alive && id === 'enemy.shambler')
      .map(({ x, z }) => ({ x, z })),
    hazards: [],
  }
  hazards.forEach(({ alive, gen, attack, shape, x, z, facing, total, elapsed }, index) => {
    if (!alive || !shape || attack === 'attack.coldBlast') return
    seen.hazards.push({ key: `${index}:${gen}`, shape, x, z, facing, left: total - elapsed })
  })
  return seen
}
