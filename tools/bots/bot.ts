// 교전 봇(06의 18.4절, 03의 12절). 뷰만 읽고 명령만 보낸다. 사람보다 유리하지 않게 늦게 보고 비뚤게 겨눈다.
import { enemyHealth } from '../../src/data/balance.ts'
import { enemyOf, type ReadyEnemyId } from '../../src/data/enemies.ts'
import { explosionPower, explosionRadius, FLASK, QUENCH } from '../../src/data/player.ts'
import { BASE_RULES } from '../../src/data/rules.ts'
import { SKILLS } from '../../src/data/skills.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { SkillId } from '../../src/shared/ids.ts'
import { angleDelta, angleTo, distance, TAU, toRadians } from '../../src/shared/math.ts'
import { createRng, nextFloat } from '../../src/shared/rng.ts'
import type { Command, DeepReadonly, MoveDir, Shape, Vec2 } from '../../src/shared/types.ts'
import { DIRECTIONS } from '../../src/sim/player/directions.ts'
import type { SimView } from '../../src/sim/view.ts'
import { overlapsShape, shapeReach } from '../../src/sim/world/shapes.ts'
import { heavyOf, reachOf } from './reach.ts'

/** 담그는 때를 정하는 규칙(01의 8.1절). `none`은 담금을 모르는 사람이다 */
export const POLICIES = ['now', 'white', 'boil', 'finish', 'mixed', 'none'] as const
export type Policy = (typeof POLICIES)[number]

/** 손의 솜씨. 시간은 틱이다 */
export interface Hand {
  /** 눈에 보인 것에 반응하기까지. 적, 예고, 계기를 이만큼 늦게 본다 */
  reaction: number
  /** 조준 오차의 표준편차(도) */
  aimDegrees: number
  /** 공격 하나를 알아챌 확률. 지면 예고가 있는 것과 없는 것 */
  notice: { ground: number; body: number }
  /** 판정보다 이만큼 먼저 구르려 한다. 뒤는 표준편차 */
  rollLead: { mean: number; spread: number }
  /** 생명의 비율이 이보다 낮으면 못물병을 마신다 */
  drinkBelow: number
  usesSkills: boolean
  usesHeavy: boolean
  /** 정면이 막힌 뚜껑지기를 어떻게 치는가. 모아 쳐서 깬다 / 옆으로 돌아 친다 / 앞에서 그냥 친다 */
  shield: 'break' | 'flank' | 'bash'
  /** 구르기를 엉뚱한 쪽으로 누를 확률. 빼면 실수하지 않는다 */
  rollSlip?: number
  /** 담글 때를 알아보지 못할 확률. 놓치면 `QUENCH_BLIND` 동안 다시 보지 않는다 */
  quenchMiss?: number
}

export const HANDS = {
  /**
   * 관문을 재는 손. 반응과 조준은 06의 18.4절의 값이다. 알아챌 확률과 구르는 때는 03의 모형이 놓은 가정
   * (강한 공격의 75%를 피하고 그중 30%가 완벽 회피)에 맞춘 값이고, 관문의 결과를 보고 고치지 않는다.
   */
  standard: {
    reaction: 12,
    aimDegrees: 3,
    notice: { ground: 0.85, body: 0.5 },
    rollLead: { mean: 11, spread: 4 },
    drinkBelow: 0.4,
    usesSkills: true,
    usesHeavy: true,
    shield: 'break',
  },
  /** 처음 하는 사람. 늦고 비뚤고 예고를 절반쯤 놓치며 스킬과 강공격을 쓰지 않는다. 값은 사람을 잰 것이 아니라 가정이다 */
  novice: {
    reaction: 24,
    aimDegrees: 10,
    notice: { ground: 0.5, body: 0.1 },
    rollLead: { mean: 14, spread: 8 },
    drinkBelow: 0.3,
    usesSkills: false,
    usesHeavy: false,
    shield: 'flank',
  },
  /** 막히는 줄 모르고 뚜껑 앞에서 약공격만 하는 사람. 가장 나쁜 경우를 본다 */
  stubborn: {
    reaction: 24,
    aimDegrees: 10,
    notice: { ground: 0.5, body: 0.1 },
    rollLead: { mean: 14, spread: 8 },
    drinkBelow: 0.3,
    usesSkills: false,
    usesHeavy: false,
    shield: 'bash',
  },
  /** 못골을 재는 보통 손. `standard`와 `beginner`의 사이다. 값은 사람을 잰 것이 아니라 가정이다 */
  casual: {
    reaction: 18,
    aimDegrees: 6,
    notice: { ground: 0.7, body: 0.25 },
    rollLead: { mean: 12, spread: 6 },
    drinkBelow: 0.35,
    usesSkills: true,
    usesHeavy: true,
    shield: 'flank',
    rollSlip: 0.1,
    quenchMiss: 0.25,
  },
  /** 못골을 재는 초보 손. `novice`보다 늦고, 엉뚱한 쪽으로 구르고, 담글 때를 자주 놓친다. 이것도 가정이다 */
  beginner: {
    reaction: 30,
    aimDegrees: 12,
    notice: { ground: 0.4, body: 0.05 },
    rollLead: { mean: 14, spread: 10 },
    drinkBelow: 0.25,
    usesSkills: true,
    usesHeavy: false,
    shield: 'bash',
    rollSlip: 0.3,
    quenchMiss: 0.6,
  },
} as const satisfies Record<string, Hand>
export type HandId = keyof typeof HANDS

interface SeenEnemy extends Vec2 {
  index: number
  gen: number
  radius: number
  facing: number
  health: number
  health01: number
  shield: boolean
}

interface SeenHazard extends Vec2 {
  key: string
  shape: DeepReadonly<Shape>
  facing: number
  ground: boolean
  /** 본 순간에 판정까지 남은 틱 */
  left: number
}

/** 지금 쓸 수 있는 스킬이 든 칸. 지역을 도는 차례에 따라 칸이 달라진다. 모루 서기는 봇이 쓰지 않는다 */
export interface ReadySkills {
  ring: 0 | 1 | 2 | null
  breath: 0 | 1 | 2 | null
  sparks: 0 | 1 | 2 | null
}
/** 이 안이면 불똥을 뿌린다(m). 다섯 가운데 둘이 맞을 거리다 */
export const SPARK_REACH = 5

export function readySkills(slots: SimView['player']['skills']): ReadySkills {
  const find = (skill: SkillId) => {
    const at = slots.findIndex(({ id, cooldownLeft }) => id === skill && cooldownLeft === 0)
    return at < 0 ? null : (at as 0 | 1 | 2)
  }
  return {
    ring: find('skill.ringIron'),
    breath: find('skill.bellowsBreath'),
    sparks: find('skill.sparkCast'),
  }
}

/** 한 틱에 눈에 들어온 것 */
interface Seen {
  heat: number
  boiling: boolean
  boilLeft: number
  health01: number
  flasks: number
  rolls: number
  ready: ReadySkills
  enemies: SeenEnemy[]
  hazards: SeenHazard[]
}

export interface BotOptions {
  policy: Policy
  hand: Readonly<Hand>
  /** sim의 스트림과 섞이지 않는 봇만의 난수 */
  seed: number
  /**
   * 눈에 보이는 벽과, 적이 없을 때 돌아가는 자리. 뷰에는 지형이 없어 따로 받는다. 부르는 쪽이 `center`를 옮기면
   * 그 길로 걷는다. `near` 안이면 멈추고, `sight`보다 먼 적은 보지 못한다. 빼면 전투 방의 값이다
   */
  map: {
    center: Readonly<Vec2>
    near?: number
    sight?: number
    clearanceAt(x: number, z: number): number
  }
}

export type Bot = (view: SimView) => Command[]

/** 같은 것을 다시 누르기까지. 결과를 보기 전에 연달아 누르지 않는다 */
const PRESS_AGAIN = 24
/** 창이 이만큼 남으면 조건이 모자라도 담근다. 03의 모형과 같다 */
const BOIL_LATE = 120
/** 담글 때를 놓친 뒤 다시 알아보기까지 */
const QUENCH_BLIND = 180

export function createBot({ policy, hand, seed, map }: BotOptions): Bot {
  const rng = createRng(seed)
  const history: Seen[] = []
  const noticed = new Map<string, { sees: boolean; lead: number }>()
  /** 약공격과 이동은 바뀔 때만 보낸다 */
  let lightDown = false
  let heavyDown = false
  let heavyAt = 0
  let dir: MoveDir = 0
  let target: { index: number; gen: number } | null = null
  let aimError = 0
  let swings = 0
  let wasSwinging = false
  let lockedUntil = 0
  let blindUntil = 0
  let flasksBefore = Number.POSITIVE_INFINITY
  const pressedAt = { roll: -99, use: -99, flask: -99, skill: -99 }
  /** 제자리걸음을 알아채 옆으로 비킨다 */
  let anchor = { x: 0, z: 0, tick: 0 }
  let detour = { until: 0, turn: 1 }

  /** 표준정규분포 */
  const gauss = () => Math.sqrt(-2 * Math.log(1 - nextFloat(rng))) * Math.cos(TAU * nextFloat(rng))

  /** 폭발로 죽는 적의 몫. 01의 8.1절 "마무리"가 본다 */
  const plan = (seen: Seen, at: SeenEnemy) => {
    const { heat, boiling, enemies } = seen
    const radius = explosionRadius(heat)
    const damage = explosionPower(heat) * POWER * (boiling ? QUENCH.perfectMul : 1)
    const executes = at.health01 <= heat * QUENCH.executePerHeat
    let dies = 0
    for (const each of enemies) {
      const inBlast = distance(at, each) <= radius + each.radius
      if ((each === at && executes) || (inBlast && each.health <= damage)) dies += 1
    }
    return { executes, share: dies / enemies.length }
  }

  const wantsQuench = (seen: Seen, share: number, tick: number): boolean => {
    const { heat, boiling, boilLeft, flasks } = seen
    const finish = share >= 0.75
    const atBoil = boiling && (finish || boilLeft < BOIL_LATE)
    switch (policy) {
      case 'now':
        return true
      case 'white':
        return heat >= 750
      case 'boil':
        return atBoil
      case 'finish':
        return finish
      case 'mixed':
        return flasks < FLASK.charges && tick >= lockedUntil ? atBoil : finish
      case 'none':
        return false
    }
  }

  return (view) => {
    const { player, time } = view
    const { tick } = time
    const commands: Command[] = []
    history.push(look(view, map.sight ?? SIGHT))
    if (history.length > hand.reaction + 1) history.shift()
    const [seen] = history
    // 병이 하나 늘었으면 그때부터 1,800틱 동안 다시 차지 않는 것을 안다
    if (seen.flasks > flasksBefore) lockedUntil = tick - hand.reaction + FLASK.lockTicks
    flasksBefore = seen.flasks

    const press = (command: Command, kind: keyof typeof pressedAt) => {
      if (tick - pressedAt[kind] < PRESS_AGAIN) return false
      pressedAt[kind] = tick
      commands.push(command)
      return true
    }
    const hold = (down: boolean) => {
      if (down === lightDown) return
      lightDown = down
      commands.push({ type: 'light', down })
    }
    const walk = (x: number, z: number) => {
      const next = x === 0 && z === 0 ? 0 : steer(x, z)
      if (next === dir) return
      dir = next
      commands.push({ type: 'move', dir })
    }
    /** 여덟 방향 가운데 막히지 않은 가장 가까운 쪽 */
    const steer = (x: number, z: number): MoveDir => {
      let angle = Math.atan2(z, x)
      if (tick < detour.until) angle += detour.turn * toRadians(80)
      let best: MoveDir = 0
      let least = Number.POSITIVE_INFINITY
      for (let i = 1 as number; i < DIRECTIONS.length; i++) {
        const [dx, dz] = DIRECTIONS[i]
        const off = Math.abs(angleDelta(angle, Math.atan2(dz, dx)))
        const open =
          map.clearanceAt(player.x + dx, player.z + dz) > 0 &&
          map.clearanceAt(player.x + 0.5 * dx, player.z + 0.5 * dz) > 0
        const cost = off + (open ? 0 : 1.2)
        if (cost >= least) continue
        least = cost
        best = i as MoveDir
      }
      return best
    }

    // 연타의 수를 세어 불고랑을 섞는다
    const swinging = player.motion.startsWith('light')
    if (swinging && !wasSwinging) swings += 1
    wasSwinging = swinging

    // ── 겨눌 적 ──
    const { enemies } = seen
    const gapTo = (each: SeenEnemy) => distance(player, each) - each.radius
    let foe = enemies.find(({ index, gen }) => index === target?.index && gen === target.gen)
    if (!foe || gapTo(foe) > 3.5) {
      foe = enemies.reduce<SeenEnemy | undefined>(
        (best, each) => (best && gapTo(best) <= gapTo(each) ? best : each),
        undefined,
      )
    }
    if (foe?.index !== target?.index || foe?.gen !== target?.gen || tick % 20 === 0) {
      aimError = gauss() * toRadians(hand.aimDegrees)
    }
    target = foe ? { index: foe.index, gen: foe.gen } : null
    const aimAt = (at: Readonly<Vec2>) => {
      const angle = angleTo(player, at) + aimError
      const away = Math.max(distance(player, at), 0.5)
      const x = Math.round((player.x + away * Math.cos(angle)) * AIM_STEPS_PER_METER)
      const z = Math.round((player.z + away * Math.sin(angle)) * AIM_STEPS_PER_METER)
      commands.push({ type: 'aim', x, z })
    }

    // ── 쉬는 동안 ──
    if (!foe) {
      hold(false)
      if (heavyDown) {
        heavyDown = false
        commands.push({ type: 'heavyCancel' })
      }
      if (seen.health01 < hand.drinkBelow && seen.flasks > 0) press({ type: 'flask' }, 'flask')
      const home = distance(player, map.center)
      if (home > (map.near ?? 3)) walk(map.center.x - player.x, map.center.z - player.z)
      else walk(0, 0)
      anchor = { x: player.x, z: player.z, tick }
      return commands
    }

    // ── 피하기 ──
    let flee: Vec2 | null = null
    let urgent = Number.POSITIVE_INFINITY
    for (const hazard of seen.hazards) {
      let note = noticed.get(hazard.key)
      if (!note) {
        const { ground, body } = hand.notice
        const { mean, spread } = hand.rollLead
        const sees = nextFloat(rng) < (hazard.ground ? ground : body)
        note = { sees, lead: Math.max(mean + spread * gauss(), 2) }
        noticed.set(hazard.key, note)
      }
      if (!note.sees) continue
      const left = hazard.left - hand.reaction
      const { shape, x, z, facing } = hazard
      if (left < 0 || !overlapsShape(shape, x, z, facing, player.x, player.z, 0.5)) continue
      if (left >= urgent) continue
      urgent = left
      // 띠는 옆으로, 나머지는 때리는 쪽에서 멀어진다
      const from = Math.atan2(player.z - z, player.x - x)
      const side = angleDelta(facing, from) >= 0 ? 1 : -1
      const away = shape.kind === 'lane' ? facing + (side * Math.PI) / 2 : from
      flee = { x: Math.cos(away), z: Math.sin(away) }
      if (!hazard.ground || seen.rolls === 0 || left > note.lead) continue
      if (tick - pressedAt.roll < PRESS_AGAIN) continue
      const slips = hand.rollSlip !== undefined && nextFloat(rng) < hand.rollSlip
      if (slips) walk(-flee.x, -flee.z)
      else walk(flee.x, flee.z)
      press({ type: 'roll' }, 'roll')
      hold(false)
      return commands
    }

    // ── 못물병 ──
    if (seen.health01 < hand.drinkBelow && seen.flasks > 0) press({ type: 'flask' }, 'flask')

    // ── 담금 ──
    let aimed = false
    if (seen.heat >= QUENCH.minHeat && tick - pressedAt.use >= PRESS_AGAIN) {
      let best: { at: SeenEnemy; executes: boolean; share: number } | null = null
      for (const at of enemies) {
        if (gapTo(at) > BASE_RULES.quenchRange - 0.2) continue
        const each = { at, ...plan(seen, at) }
        const better =
          !best ||
          Number(each.executes) - Number(best.executes) > 0 ||
          (each.executes === best.executes && each.share > best.share)
        if (better) best = each
      }
      const wants = best !== null && tick >= blindUntil && wantsQuench(seen, best.share, tick)
      const misses = wants && hand.quenchMiss !== undefined && nextFloat(rng) < hand.quenchMiss
      if (misses) blindUntil = tick + QUENCH_BLIND
      if (best && wants && !misses) {
        aimAt(best.at)
        aimed = true
        press({ type: 'use' }, 'use')
      }
    }
    if (!aimed) aimAt(foe)

    // ── 스킬. 고르는 조건은 03의 모형과 같다 ──
    const near = (radius: number) => enemies.filter((each) => gapTo(each) <= radius).length
    if (!aimed && hand.usesSkills && !heavyDown) {
      const breath = SKILLS['skill.bellowsBreath'].shape.radius - 1
      const ring = SKILLS['skill.ringIron'].shape.radius - 0.3
      if (
        seen.ready.breath !== null &&
        !seen.boiling &&
        seen.heat < 700 &&
        near(breath) >= Math.min(3, enemies.length)
      ) {
        press({ type: 'skill', slot: seen.ready.breath }, 'skill')
      } else if (seen.ready.ring !== null && near(ring) >= Math.min(2, enemies.length)) {
        press({ type: 'skill', slot: seen.ready.ring }, 'skill')
      } else if (seen.ready.sparks !== null && gapTo(foe) <= SPARK_REACH) {
        press({ type: 'skill', slot: seen.ready.sparks }, 'skill')
      }
    }

    // ── 때리기 ──
    const gap = gapTo(foe)
    const { reach, stand } = reachOf(view)
    const guarded =
      foe.shield &&
      seen.heat < 750 &&
      Math.abs(angleDelta(foe.facing, angleTo(foe, player))) <= toRadians(60)
    const furrow = seen.heat >= 500 && near(3) >= 3 && swings % 4 === 3
    if (heavyDown) {
      // 호가 다 차는 박자는 손에 익는다. 조금 늦게 놓는다
      const full = player.motion === 'charge' && player.motionTick >= player.motionTicks + 3
      if (full || tick - heavyAt > 90) {
        heavyDown = false
        swings += 1
        commands.push({ type: 'heavy', phase: 'release' })
      }
    } else if (
      hand.usesHeavy &&
      ((guarded && hand.shield === 'break') || furrow) &&
      gap <= shapeReach(heavyOf(view).shape) - 0.7
    ) {
      heavyDown = true
      heavyAt = tick
      hold(false)
      commands.push({ type: 'heavy', phase: 'press' })
    } else hold(gap <= reach + 0.2 && !flee && !(guarded && hand.shield === 'flank'))

    // ── 걷기 ──
    if (flee) walk(flee.x, flee.z)
    else if (gap > stand - 0.4) walk(foe.x - player.x, foe.z - player.z)
    else if (guarded && hand.shield === 'flank') {
      // 뚜껑이 덜 향한 쪽으로 돈다
      const from = angleTo(foe, player)
      const around = from + (angleDelta(foe.facing, from) >= 0 ? 1 : -1) * (Math.PI / 2)
      walk(Math.cos(around), Math.sin(around))
    } else walk(0, 0)
    if (dir === 0 || distance(anchor, player) > 0.8) anchor = { x: player.x, z: player.z, tick }
    else if (tick - anchor.tick > 60) {
      detour = { until: tick + 30, turn: nextFloat(rng) < 0.5 ? 1 : -1 }
      anchor.tick = tick
    }
    return commands
  }
}

/** 레벨 1의 W. 아이템 레벨도 1이다 */
const POWER = 10

/** 지금 화면에 있는 것을 베낀다. 뷰는 같은 객체가 계속 바뀐다 */
function look({ player, enemies, hazards }: SimView, sight: number): Seen {
  const seen: Seen = {
    heat: player.heat,
    boiling: player.boil.state !== 'none',
    boilLeft: player.boil.left01 * BASE_RULES.boilTicks,
    health01: player.health / player.healthMax,
    flasks: player.flask.charges,
    rolls: player.roll.charges,
    ready: readySkills(player.skills),
    enemies: [],
    hazards: [],
  }
  enemies.forEach((each, index) => {
    if (!each.alive || each.health01 <= 0) return
    const { gen, x, z, facing, health01, shield } = each
    if (Math.hypot(x - player.x, z - player.z) > sight) return
    const { radius, healthMul } = enemyOf(each.id as ReadyEnemyId)
    const health = health01 * enemyHealth(healthMul, 1)
    seen.enemies.push({ index, gen, x, z, facing, radius, health, health01, shield })
  })
  hazards.forEach((each, index) => {
    const { alive, gen, shape, x, z, facing, ground, total, elapsed } = each
    if (!alive || !shape) return
    const key = `${index}:${gen}`
    seen.hazards.push({ key, shape, x, z, facing, ground, left: total - elapsed })
  })
  return seen
}

/** 전투 방의 어디에 있든 적을 찾아간다(m) */
const SIGHT = 60
