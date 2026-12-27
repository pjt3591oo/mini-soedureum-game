// 종의 혀와 싸우는 봇. 손의 솜씨(`HANDS`)는 다른 보스의 봇과 같다. 1막은 띠를 비켜 멎은 추를 때리고, 2막은 종판을 한 장씩 채운다.
// 뷰만 읽고 명령만 보낸다. 본 것에는 `reaction`틱 늦게 반응한다.
import { BELL_TONGUE, TONGUE_ATTACKS } from '../../src/data/bellTongue.ts'
import { enemyOf } from '../../src/data/enemies.ts'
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
import type { YardPlan } from './yardBot.ts'

interface Seen {
  heat: number
  boiling: boolean
  boilLeft: number
  health01: number
  flasks: number
  rolls: number
  ready: ReadySkills
  tongue: (Vec2 & { plates: number; hidden: boolean }) | null
  /** 예고했거나 쓸고 있는 띠. `left`는 추가 떠나기까지다 */
  band: { key: string; hang: Vec2; facing: number; left: number } | null
  /** 추가 아가리에서 나간 거리. 끝에 멎은 동안이 때릴 틈이다 */
  out: number
  hang: Vec2
  hazards: (Vec2 & {
    key: string
    shape: DeepReadonly<Shape>
    facing: number
    left: number
  })[]
  foes: (Vec2 & { radius: number })[]
  plates: number[]
}

export interface TongueBotOptions {
  hand: Readonly<Hand>
  plan: YardPlan
  seed: number
  /** 싸움이 열리지 않았으면 여기로 걷는다 */
  center: Readonly<Vec2>
  plates: readonly Readonly<Vec2>[]
}

const PRESS_AGAIN = 24
const BOIL_LATE = 120
const QUENCH_BLIND = 180
/** 이 안의 적은 종판보다 먼저 친다(m, 몸 가장자리에서) */
const FOE_REACH = 2
/** 판정까지 이만큼 남을 때까지는 때리던 것을 때린다 */
const LEAVE = 45
const LANE = TONGUE_ATTACKS['attack.pendulum'].shape

export function createTongueBot({ hand, plan, seed, center, plates }: TongueBotOptions) {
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
    const noteOf = (key: string) => {
      let note = noticed.get(key)
      if (!note) {
        const { mean, spread } = hand.rollLead
        const sees = nextFloat(rng) < hand.notice.ground
        note = { sees, lead: Math.max(mean + spread * gauss(), 2) }
        noticed.set(key, note)
      }
      return note
    }

    if (tick % 20 === 0) aimError = gauss() * toRadians(hand.aimDegrees)
    const { tongue, band } = seen
    if (!tongue || !view.boss) {
      hold(false)
      walk(center.x - player.x, center.z - player.z)
      return commands
    }

    // ── 피하기 ──
    let flee: Vec2 | null = null
    const roll = (note: { lead: number }, left: number, to: Vec2): boolean => {
      if (seen.rolls === 0 || left > note.lead || tick - pressedAt.roll < PRESS_AGAIN) return false
      const slips = hand.rollSlip !== undefined && nextFloat(rng) < hand.rollSlip
      walk(slips ? -to.x : to.x, slips ? -to.z : to.z)
      press({ type: 'roll' }, 'roll')
      hold(false)
      return true
    }
    if (band) {
      const note = noteOf(band.key)
      const { hang, facing } = band
      const across = (player.z - hang.z) * Math.cos(facing) - (player.x - hang.x) * Math.sin(facing)
      if (note.sees && band.left - late < LEAVE && Math.abs(across) < LANE.width / 2 + 0.6) {
        const side = across >= 0 ? 1 : -1
        flee = { x: -side * Math.sin(facing), z: side * Math.cos(facing) }
        if (roll(note, band.left - late, flee)) return commands
      }
    }
    for (const { key, shape, x, z, facing, left } of seen.hazards) {
      const note = noteOf(key)
      const now = left - late
      if (!note.sees || now < 0) continue
      if (!overlapsShape(shape, x, z, facing, player.x, player.z, 0.5)) continue
      const away = Math.atan2(player.z - z, player.x - x)
      flee = { x: Math.cos(away), z: Math.sin(away) }
      if (roll(note, now, flee)) return commands
    }
    if (seen.health01 < hand.drinkBelow && seen.flasks > 0) press({ type: 'flask' }, 'flask')

    // ── 고르기 ──
    const near = seen.foes.reduce<(typeof seen.foes)[number] | null>(
      (best, each) =>
        !best || distance(each, player) - each.radius < distance(best, player) - best.radius
          ? each
          : best,
      null,
    )
    const nearGap = near ? distance(near, player) - near.radius : Number.POSITIVE_INFINITY
    let goal: Vec2 & { radius: number }
    let prey: (Vec2 & { radius: number }) | null = null
    let wears = 0
    if (!tongue.hidden) {
      goal = { x: tongue.x, z: tongue.z, radius: 1 }
      prey = goal
      wears = tongue.plates
    } else {
      // 시작한 것을 먼저 끝낸다. 똑같으면 가까운 것이다
      let best = -1
      const costOf = (i: number) => distance(player, plates[i]) - seen.plates[i] / 40
      seen.plates.forEach((heat, i) => {
        if (heat < BELL_TONGUE.plateHeat && (best < 0 || costOf(i) < costOf(best))) best = i
      })
      goal = { ...(plates[best] ?? center), radius: 0.4 }
      prey = near
      if (near && nearGap <= FOE_REACH) goal = near
    }
    // 추가 아가리에 있거나 떠나는 중이면 멎을 자리의 곁에서 기다린다. 뒤쫓으면 늘 늦는다
    let post: Vec2 | null = null
    if (!tongue.hidden && !flee) {
      const { hang, out } = seen
      const parked = out > 15 && !(band && band.left === 0)
      const onLane = band && Math.abs(angleDelta(band.facing, angleTo(hang, tongue))) < 0.1
      if (band && !(parked && onLane)) {
        const { facing } = band
        const across =
          (player.z - hang.z) * Math.cos(facing) - (player.x - hang.x) * Math.sin(facing)
        const side = across >= 0 ? 3.7 : -3.7
        post = {
          x: hang.x + 28 * Math.cos(facing) - side * Math.sin(facing),
          z: hang.z + 28 * Math.sin(facing) + side * Math.cos(facing),
        }
      } else if (!parked) post = { x: hang.x + 7, z: hang.z + 26 }
    }
    const gap = distance(player, goal) - goal.radius

    // ── 담금 ──
    const boilOut = seen.boiling && (plan === 'often' || seen.boilLeft - late < BOIL_LATE)
    const hot =
      !seen.boiling &&
      (plan === 'often' ? seen.heat >= 500 : (tongue.hidden || wears > 0) && seen.heat >= 750)
    let aimed = false
    if (
      prey &&
      seen.heat >= QUENCH.minHeat &&
      distance(player, prey) - prey.radius <= BASE_RULES.quenchRange - 0.2 &&
      tick >= blindUntil &&
      tick - pressedAt.use >= PRESS_AGAIN &&
      (boilOut || hot)
    ) {
      if (hand.quenchMiss !== undefined && nextFloat(rng) < hand.quenchMiss) {
        blindUntil = tick + QUENCH_BLIND
      } else {
        aimed = true
        aimAt(prey)
        press({ type: 'use' }, 'use')
      }
    }

    // ── 때리기 ──
    const { reach, stand } = reachOf(view)
    if (!aimed) aimAt(goal)
    if (!aimed && hand.usesSkills && prey) {
      const away = distance(player, prey) - prey.radius
      const breath = SKILLS['skill.bellowsBreath'].shape.radius - 1
      const ring = SKILLS['skill.ringIron'].shape.radius - 0.3
      if (seen.ready.breath !== null && !seen.boiling && seen.heat < 700 && away <= breath) {
        press({ type: 'skill', slot: seen.ready.breath }, 'skill')
      } else if (seen.ready.ring !== null && away <= ring) {
        press({ type: 'skill', slot: seen.ready.ring }, 'skill')
      } else if (seen.ready.sparks !== null && away <= SPARK_REACH) {
        press({ type: 'skill', slot: seen.ready.sparks }, 'skill')
      }
    }
    hold(!flee && gap <= reach + 0.2)
    if (flee) walk(flee.x, flee.z)
    else if (post) {
      const far = distance(player, post) > 0.8
      walk(far ? post.x - player.x : 0, far ? post.z - player.z : 0)
    } else if (gap > stand - 0.6) walk(goal.x - player.x, goal.z - player.z)
    else walk(0, 0)
    return commands
  }
}

function look({ player, enemies, hazards, boss, world, time }: SimView): Seen {
  const body = enemies.find(({ alive, id }) => alive && id === 'boss.bellTongue')
  const swing = boss?.tongue
  const seen: Seen = {
    heat: player.heat,
    boiling: player.boil.state !== 'none',
    boilLeft: player.boil.left01 * BASE_RULES.boilTicks,
    health01: player.health / player.healthMax,
    flasks: player.flask.charges,
    rolls: player.roll.charges,
    ready: readySkills(player.skills),
    tongue: body
      ? { x: body.x, z: body.z, plates: body.plates, hidden: swing?.hidden ?? false }
      : null,
    band: null,
    out: swing?.out ?? 0,
    hang: { x: swing?.hang.x ?? 0, z: swing?.hang.z ?? 0 },
    hazards: [],
    foes: [],
    plates: [...(world.facilities?.bellPlates ?? [])].map((heat) => heat * BELL_TONGUE.plateHeat),
  }
  if (swing && (swing.stage === 'windup' || swing.stage === 'sweep')) {
    const windup = swing.stage === 'windup'
    seen.band = {
      // 예고가 놓인 칸은 쓰는 동안 비므로 방향과 시작한 때로 가른다
      key: `band:${Math.round((time.tick - swing.stage01 * 72) / 200)}:${swing.facing.toFixed(2)}`,
      hang: { x: swing.hang.x, z: swing.hang.z },
      facing: swing.facing,
      left: windup ? (1 - swing.stage01) * 72 : 0,
    }
  }
  hazards.forEach(({ alive, gen, shape, x, z, facing, total, elapsed }, index) => {
    if (!alive || !shape || shape.kind === 'lane') return
    seen.hazards.push({ key: `${index}:${gen}`, shape, x, z, facing, left: total - elapsed })
  })
  for (const { alive, id, x, z } of enemies) {
    if (alive && id !== 'boss.bellTongue' && id !== 'enemy.sootMoths') {
      seen.foes.push({ x, z, radius: enemyOf(id).radius })
    }
  }
  return seen
}
