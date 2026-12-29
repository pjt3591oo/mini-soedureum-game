// 매 틱 끝에 늘 참이어야 하는 것(06의 18.3절). 시험과 봇만 부른다. 상태를 바꾸지 않는다.

import { ANVIL_BACK } from '../data/anvilBack.ts'
import { SIDE_BELLS } from '../data/bellNotes.ts'
import { BELL_TONGUE } from '../data/bellTongue.ts'
import {
  bossAttackOf,
  CAULDRON_KEEPER,
  CHAR_MOTHER,
  FOREMAN,
  isBossAttack,
  YARDS,
} from '../data/bosses.ts'
import { DELVE_HELP } from '../data/delve.ts'
import { itemLevelMost, MASTERY_CAPS, masteryXp } from '../data/echo.ts'
import { attackOf, TOKENS } from '../data/enemies.ts'
import { FLING } from '../data/fling.ts'
import { fitsSlot } from '../data/gearExtra.ts'
import { GOODS } from '../data/goods.ts'
import { GREAT_BELLOWS } from '../data/greatBellows.ts'
import { AFFIX_COUNTS } from '../data/items.ts'
import { LEVEL_MAX, XP_TO_NEXT } from '../data/levels.ts'
import { OLD_RINGER } from '../data/oldRinger.ts'
import { PACK } from '../data/packs.ts'
import { ECHO } from '../data/places.ts'
import { BOIL, HEAT, KILL_HEAT, PLAYER_RADIUS } from '../data/player.ts'
import { HELPS } from '../data/quests.ts'
import { REGION_ATTACKS, SLAG_PUDDLE } from '../data/regionFoes.ts'
import { SETS } from '../data/sets.ts'
import { ORBS } from '../data/spree.ts'
import { TRADE } from '../data/trade.ts'
import { UNIQUE, UNIQUES } from '../data/uniques.ts'
import { ECHO_TIERS, MASTERY_IDS } from '../shared/echo.ts'
import {
  attributeCapAt,
  BAG_SLOTS,
  GOODS_MAX,
  MATERIALS_MAX,
  QUICK_SLOTS,
  STASH_SIZE,
} from '../shared/growthLimits.ts'
import type { HazardId } from '../shared/ids.ts'
import { jobOfSkill } from '../shared/jobs.ts'
import { angleDelta, distance, toRadians } from '../shared/math.ts'
import type { DeepReadonly, SimEvent, Vec2 } from '../shared/types.ts'
import { insideFrame, insideWideFrame } from './ai/attacks.ts'
import type { ForemanState } from './ai/foremanState.ts'
import { TOLL_TICKS } from './ai/ringerBeat.ts'
import { countLiving } from './ai/wake.ts'
import { delveHazardTicks, isDelveHazard } from './delve/hazards.ts'
import { liveWorld } from './delve/world.ts'
import { masteryLeft, withMastery } from './echo/mastery.ts'
import { canEcho, isCleared, isTongueOpen } from './echo/tier.ts'
import { withBlessings } from './endless/build.ts'
import { attributePointsLeft } from './growth/attributes.ts'
import { gearStats } from './growth/gear.ts'
import { skillPointsLeft } from './growth/skillPoints.ts'
import type { PlayerState } from './player/playerState.ts'
import type { RunState } from './pond/run.ts'
import { stepAt } from './pond/spree.ts'
import type { SimState } from './state.ts'
import { distanceToCollider } from './world/collide.ts'
import { GROUND } from './world/ground.ts'
import {
  BANK,
  type BankSpot,
  type Land,
  type LandState,
  landHere,
  probeBank,
} from './world/land.ts'
import type { SimWorld } from './world/world.ts'

/** 적의 강한 공격이 보여 주는 가장 짧은 예고(01의 8.6절) */
const MIN_GROUND_TICKS = 36
/** 밀어내기의 셈이 남기는 오차(m) */
const SLACK = 0.02
/** 몸의 중심이 막힌 칸에 들 수 있는 깊이(m). 경계는 칸의 모서리를 비스듬히 자르므로 모서리에서만 이만큼 든다 */
const GROUND_SLACK = 0.25
/** 먼 무리가 하던 공격을 마치고 잠들 때까지의 틱. 이보다 오래 깨어 있으면 칸이 새는 것이다 */
const LEAVE_TICKS = 600

interface Body extends Vec2 {
  y: number
}

/** `step`과 그 틱의 이벤트마다 부른다. 어긋난 것을 한 줄씩 돌려준다 */
export function createInvariants(
  base: SimWorld,
): (state: DeepReadonly<SimState>, events: readonly DeepReadonly<SimEvent>[]) => string[] {
  let heatBefore = 0
  /** 엔딩이 열린 틱의 몸들. 그 뒤로 아무도 움직이지 않는다 */
  let still: string | null = null
  let ground: unknown = null
  const near: number[] = []
  /** 무리마다, 멀리서 깨어 있던 틱 */
  const left = new Map<number, number>()
  const spot: BankSpot = { depth: 0, inX: 0, inZ: 0 }

  return (state, events) => {
    const world = liveWorld(base, state)
    const { player, enemies, hazards, fields, projectiles, tokens } = state
    const { heat, boil, rules } = player
    const broken: string[] = []
    const check = (ok: boolean, what: string) => {
      if (!ok) broken.push(`${state.tick}틱: ${what}`)
    }

    // ── 값 ──
    for (const [name, value] of Object.entries(player)) {
      if (typeof value === 'number') check(Number.isFinite(value), `플레이어의 ${name}이 ${value}`)
    }
    check(player.health <= player.healthMax + 1e-9, `생명 ${player.health}가 최대를 넘었다`)
    check(player.health >= 0, `생명이 ${player.health}`)
    for (const { alive, x, z, facing, health } of enemies.items) {
      if (alive) check(Number.isFinite(x + z + facing + health), '적의 자리나 생명이 수가 아니다')
    }

    // ── 열기 ──
    const cap = world.arena || state.run?.boilUnlocked ? HEAT.max : HEAT.maxBeforeBell
    check(Number.isInteger(heat) && heat >= 0 && heat <= cap, `열기가 ${heat}`)
    const lost = heatBefore - heat
    // 시간 감쇠와 바람 구간은 한 틱에 1, 그을음은 2, 둑과 찬바람은 4를 넘지 않는다. 그보다 크게 줄었으면 까닭이 이벤트에 있어야 한다
    const isCold = player.drain === 'soot'
    const drains = player.bankDepth || player.drain === 'coldBlast' ? 4 : isCold ? 2 : 1
    // 엔딩에서는 종메의 열기가 종으로 빠져나간다
    if (lost > drains && !state.ending) {
      const known = events.some(
        (each) =>
          each.type === 'quenched' ||
          each.type === 'flaskUsed' ||
          each.type === 'mothTouched' ||
          each.type === 'heatBlownOut' ||
          each.type === 'attackCut' ||
          each.type === 'revived' ||
          (each.type === 'boilEnded' && each.reason === 'fizzle') ||
          (each.type === 'skillUsed' && each.heated),
      )
      // 식히는 공격에 맞으면 정한 만큼만 식는다. 한 틱에 둘이 맞히면 더한다
      const chilled = events.reduce(
        (sum, each) =>
          each.type === 'attackStruck' && each.hit ? sum + (CHILLS[each.attack] ?? 0) : sum,
        0,
      )
      check(known || lost <= chilled + drains, `열기가 까닭 없이 ${lost} 줄었다`)
    }
    // 굴의 '차오르는 열기'는 담근 바로 그 틱에도 더해진다
    const rising =
      state.run?.delve?.pick.help === 'help.risingHeat' ? DELVE_HELP.risingHeat.heat : 0
    // 담근 틱에 스킬이 이어서 죽인 적의 처치 열기. 졸개면 더 적다
    const bySkill = events.filter((each) => each.type === 'enemyDied' && each.source === 'skill')
    const killed = bySkill.length * KILL_HEAT.skillShare * rules.killHeat
    const blown = events.some(({ type }) => type === 'heatBlownOut')
    check(!blown || heat === 0, `재바람이 불었는데 열기가 ${heat}`)
    for (const each of events) {
      if (each.type !== 'quenched' || blown) continue
      const kept = Math.floor(each.heat * (1 - rules.quenchHeatShare))
      // 두벌 담금쇠가 남긴 열기는 유예가 끝났거나 식히는 자리면 같은 틱의 `updateHeat`에서 더 식을 수 있다
      const cooling =
        !!player.drain ||
        !!player.bankDepth ||
        (kept > rules.decayFloor &&
          state.tick - Math.max(player.hitAt, player.boilHeldAt) >= rules.decayGraceTicks)
      check(
        heat === kept ||
          heat === kept + rising ||
          (killed > 0 && heat > kept && heat <= kept + rising + killed) ||
          (cooling && heat < kept && heat >= kept - drains),
        `담근 뒤 열기가 ${heat}. ${kept}여야 한다`,
      )
    }
    heatBefore = heat
    if (boil.state === 'running') {
      check(heat === HEAT.max, `창이 흐르는데 열기가 ${heat}`)
      const fuel = enemies.items.some(
        (each) =>
          each.alive &&
          each.id !== 'enemy.sootMoths' &&
          distance(each, player) <= BOIL.reach + SLACK,
      )
      // 도편수를 꺾거나, 제단의 싸움터를 벗어나거나, 들판 사건이 끝나면 남은 적을 열기 단계 뒤에 거둔다. 창은 다음 틱에 멈춘다
      const cleared = events.some(
        ({ type }) => type === 'bossSlain' || type === 'altarReset' || type === 'fieldEventEnded',
      )
      check(fuel || cleared, '담글 적이 없는데 창이 흐른다')
    }
    check(
      player.flask.charges >= 0 && player.flask.charges <= player.flask.max,
      `못물병이 ${player.flask.charges}`,
    )

    // ── 풀과 토큰 ──
    const held = { melee: 0, shoot: 0 }
    enemies.items.forEach((each, index) => {
      if (!each.alive) return
      if (each.token) held[each.token] += 1
      if (each.hazard) {
        const hazard = hazards.items[each.hazard.index]
        const mine = hazard.alive && hazard.gen === each.hazard.gen
        check(mine && hazard.owner?.index === index, `${index}번 적의 예고가 제 것이 아니다`)
      }
    })
    for (const kind of ['melee', 'shoot'] as const) {
      const text = `${kind} 토큰 ${tokens[kind]}, 쥔 적 ${held[kind]}`
      check(tokens[kind] === held[kind] && held[kind] <= TOKENS[kind], text)
    }
    for (const { alive, owner, ground, total, elapsed, attack } of hazards.items) {
      if (!alive) continue
      if (attack === 'elite.echoing' || attack === 'foe.slagPuddle' || isDelveHazard(attack))
        check(owner === null, `${attack}의 예고에 주인이 있다`)
      else {
        const by = owner && enemies.items[owner.index]
        check(!!by && by.alive && by.gen === owner.gen, `주인 없는 예고 ${attack}`)
      }
      check(elapsed < total, `다 찬 예고 ${attack}가 남았다`)
      if (ground) check(total >= MIN_GROUND_TICKS, `${attack}의 예고가 ${total}틱`)
      check(windupsOf(attack).includes(total), `${attack}의 예고가 표와 다르다`)
    }
    const flights = state.flights ?? []
    check(flights.length <= FLING.most, `나는 몸이 ${flights.length}`)
    for (const { x, z, left, met } of flights) {
      check(Number.isFinite(x + z), '나는 몸의 자리가 수가 아니다')
      check(left > 0 && met.length <= FLING.hits, '다 난 몸이 남았거나 너무 많이 쳤다')
    }
    for (const { alive, left } of fields.items) if (alive) check(left > 0, '끝난 장판이 남았다')
    for (const { alive, id, x, z, left, damage } of projectiles.items) {
      if (!alive) continue
      check(Number.isFinite(x + z + damage), '투사체의 자리나 피해가 수가 아니다')
      check(left > 0 && left <= (FLIGHTS[id] ?? 60), `${id}이 ${left}틱 남았다`)
    }
    for (const each of events) {
      // 5단계는 이 틱에 옮기기 전의 자리로 정한다. 직전 값이 그 자리다
      if (each.type !== 'shotReady') continue
      check(insideFrame({ x: player.px, z: player.pz }, each), '화면 밖에서 사격을 시작했다')
    }
    checkOil(state, check)

    // ── 뜨임 ──
    const { tempers } = player
    check(tempers.length <= rules.temperSlots, `뜨임이 ${tempers.length}개`)
    check(new Set(tempers.map(({ kind }) => kind)).size === tempers.length, '같은 뜨임이 둘이다')

    // ── 끼임 ──
    const depth = (x: number, z: number, radius: number) => {
      let least = Number.POSITIVE_INFINITY
      world.queryColliders(x, z, radius, near)
      for (const index of near) {
        least = Math.min(least, distanceToCollider({ x, z }, world.colliders[index]))
      }
      return radius - least
    }
    const into = depth(player.x, player.z, PLAYER_RADIUS)
    check(into <= SLACK, `플레이어가 벽에 ${into.toFixed(3)} m 묻혔다`)
    // 나방은 날아서 벽과 물을 넘는다
    for (const { alive, x, z, radius, id } of enemies.items) {
      // 종의 혀는 매달려 종판과 벽 위를 지난다
      if (!alive || id === 'enemy.sootMoths' || id === 'boss.bellTongue') continue
      const sunk = depth(x, z, radius)
      check(sunk <= radius / 2, `${id}가 벽에 ${sunk.toFixed(3)} m 묻혔다`)
    }
    if (world.land) {
      const { land } = world
      const stands: { who: string; body: Readonly<Body> }[] = [{ who: '플레이어', body: player }]
      for (const each of enemies.items) {
        if (each.alive && each.id !== 'enemy.sootMoths' && each.id !== 'boss.bellTongue')
          stands.push({ who: each.id, body: each })
      }
      for (const { who, body } of stands) {
        const { x, z } = body
        const sunk = groundDepth(land, x, z)
        check(sunk <= GROUND_SLACK, `${who}의 중심이 막힌 땅에 ${sunk.toFixed(3)} m 들었다`)
        const deep = probeBank(land, x, z, spot)
        check(deep <= BANK.stop + SLACK, `${who}가 닫힌 둑에 ${deep.toFixed(2)} m 들었다`)
        if (body === player || state.worldTicks) {
          check(body.y === land.heightAt(x, z), `${who}의 높이 ${body.y}가 땅과 다르다`)
        }
      }
      const { bankDepth } = player
      check(bankDepth === probeBank(land, player.x, player.z, spot), `둑의 깊이가 ${bankDepth}`)
    }
    checkMoths(state, check)
    if (state.boss) checkForeman(state, state.boss, check)
    still = checkEnding(state, still, check)
    const here = landHere(state)
    // 땅이 바뀌면 무리의 번호도 바뀐다
    if (here !== ground) left.clear()
    ground = here
    if (here && world.land) checkPacks(state, here, world.land, left, check)
    if (state.run && state.land) checkRun(state, state.run, state.land, check)
    if (world.arena) {
      const { center, size } = world.arena
      const inside = Math.max(Math.abs(player.x - center.x), Math.abs(player.z - center.z))
      check(inside <= size / 2, '플레이어가 방 밖에 있다')
    }
    return broken
  }
}

/** 맞으면 열기를 빼앗는 공격과 그 양 */
const CHILLS: Partial<Record<string, number>> = {
  'attack.frostRing': REGION_ATTACKS['attack.frostRing'].chill,
  'attack.stiltStab': REGION_ATTACKS['attack.stiltStab'].chill,
}
/** 날아가는 것이 살아 있는 가장 긴 틱. 구르는 찌끼 덩이는 띠의 끝까지 간다 */
const BALL = REGION_ATTACKS['attack.ballRoll']
const FLIGHTS: Partial<Record<string, number>> = {
  'attack.ballRoll': Math.ceil((BALL.shape.length / BALL.projectile.speed) * 60),
}

/** 이 공격이 보여 줄 수 있는 예고의 틱. 2막의 둘째 쓸기만 길이가 다르다 */
function windupsOf(attack: HazardId): number[] {
  if (attack === 'elite.echoing') return [ECHO.ticks]
  if (attack === 'foe.slagPuddle') return [SLAG_PUDDLE.ticks]
  if (isDelveHazard(attack)) return [delveHazardTicks(attack)]
  if (!isBossAttack(attack)) return [attackOf(attack).windupTicks]
  const { windupTicks } = bossAttackOf(attack)
  if (attack === 'attack.tollRing') return [...TOLL_TICKS]
  if (attack === 'attack.anvilRing') return ANVIL_BACK.rings.map(({ ticks }) => ticks)
  return attack === 'attack.skirtSweep'
    ? [windupTicks, CHAR_MOTHER.secondSweep.windupTicks]
    : [windupTicks]
}

/** 떼의 생명은 산 마리 수이고, 떼 없는 나방은 없다 */
function checkMoths(
  { moths, enemies }: DeepReadonly<SimState>,
  check: (ok: boolean, what: string) => void,
): void {
  if (!moths) return
  const count = enemies.items.map(() => 0)
  for (const { alive, swarm } of moths.items) if (alive) count[swarm] += 1
  enemies.items.forEach(({ alive, id, health, token }, index) => {
    const swarm = alive && id === 'enemy.sootMoths'
    check(count[index] === (swarm ? health : 0), `${index}번 칸의 나방이 ${count[index]}마리`)
    check(!swarm || token === null, '나방 떼가 토큰을 쥐었다')
  })
}

/** 도편수는 살아 있고 터 안에 있으며, 예고와 땔감 떼가 정한 수를 넘지 않는다 */
function checkForeman(
  { enemies, hazards, player }: DeepReadonly<SimState>,
  foreman: DeepReadonly<ForemanState>,
  check: (ok: boolean, what: string) => void,
): void {
  const { boss, target, x, z, fighting, phase, clock, wind, windPending, swarms } = foreman
  const enemy = enemies.items[target.index]
  check(enemy.alive && enemy.gen === target.gen, '도편수의 칸이 비었다')
  const { yardRadius, yardEdge } = YARDS[boss]
  const away = distance(enemy, { x, z })
  check(away <= yardRadius + yardEdge.leave, `도편수가 터에서 ${away.toFixed(1)} m 벗어났다`)
  check(enemy.plates >= 0 && enemy.plates <= enemy.platesMax, `외피판이 ${enemy.plates}`)
  check(!enemy.executable, '도편수에게 처형 표식이 떴다')
  check(phase === 0 || enemy.health01 <= FOREMAN.phaseTwoAt, '생명이 많은데 2막이다')
  const living = swarms.filter(({ index, gen }) => {
    const swarm = enemies.items[index]
    return swarm.alive && swarm.gen === gen
  })
  const room = boss === 'boss.oldRinger' ? OLD_RINGER.rats.most : CHAR_MOTHER.fuel.most
  check(living.length <= room, `땔감 떼가 ${living.length}`)
  check(!foreman.ringer || boss === 'boss.oldRinger', '옛 종지기가 아닌데 박자가 있다')
  const winds = hazards.items.filter(({ alive, attack }) => alive && attack === 'attack.ashWind')
  check(winds.length === (wind ? 1 : 0), `재바람의 예고가 ${winds.length}`)
  check(!windPending || player.motion === 'quench', '재바람이 듣지 않고 남아 있다')
  check(fighting || (clock === 0 && !wind), '싸우지 않는데 재바람의 시계가 돈다')
  if (boss === 'boss.bellTongue') checkTongue(enemies, hazards, foreman, check)
  else check(!foreman.tongue, '종의 혀가 아닌데 추의 흔들림이 있다')
  if (boss === 'boss.greatBellows') checkBellows(enemies, foreman, check)
  else check(!foreman.bellows, '큰풀무가 아닌데 바람의 순환이 있다')
}

/** 큰풀무는 제자리에서 움직이지 않고, 주둥이는 앞쪽만 보며, 순환의 시계가 구간을 넘지 않는다 */
function checkBellows(
  enemies: DeepReadonly<SimState['enemies']>,
  { target, bellows }: DeepReadonly<ForemanState>,
  check: (ok: boolean, what: string) => void,
): void {
  const { x, z, homeX, homeZ, facing } = enemies.items[target.index]
  check(x === homeX && z === homeZ, '박힌 큰풀무가 움직였다')
  if (!bellows) {
    check(false, '큰풀무에 바람의 순환이 없다')
    return
  }
  const { stage, tick, ticks, blast, helpers, anvils } = bellows
  const off = Math.abs(angleDelta(facing, bellows.facing))
  check(off <= toRadians(GREAT_BELLOWS.swingDegrees) + 1e-9, `주둥이가 ${off.toFixed(2)} 돌았다`)
  check(tick >= 0 && tick < ticks, `${stage}의 시계가 ${tick}/${ticks}`)
  check(stage !== 'blow' || !blast, '바람이 부는데 바람의 예고가 있다')
  const living = helpers.filter(
    ({ index, gen }) => enemies.items[index].alive && enemies.items[index].gen === gen,
  )
  check(living.length <= GREAT_BELLOWS.helperRoom.most, `비틀쇠가 ${living.length}체`)
  check(
    anvils.every(({ heat, left }) => (heat === 0 ? left === 0 : left > 0)),
    '모루의 열과 식는 틱이 어긋났다',
  )
}

/** 추는 띠 위에 있고, 띠는 한 번에 하나만 뜨며, 종판의 열기와 식히러 온 적이 정한 범위 안이다 */
function checkTongue(
  enemies: DeepReadonly<SimState['enemies']>,
  hazards: DeepReadonly<SimState['hazards']>,
  { target, tongue, phase, fighting }: DeepReadonly<ForemanState>,
  check: (ok: boolean, what: string) => void,
): void {
  if (!tongue) {
    check(false, '종의 혀에 추의 흔들림이 없다')
    return
  }
  const { x, z, hidden } = enemies.items[target.index]
  const { hang, along, out, plates, coolers, stage, tick, ticks } = tongue
  const at = { x: hang.x + out * Math.cos(along), z: hang.z + out * Math.sin(along) }
  check(distance({ x, z }, at) < 1e-6, '추가 띠를 벗어났다')
  check(out >= 0 && out <= 30, `추가 ${out} m 나갔다`)
  check(stage === 'still' || tick < ticks, `${stage}의 시계가 ${tick}/${ticks}`)
  check((hidden ?? false) === (phase === 1), '숨은 것과 막이 어긋났다')
  const lanes = hazards.items.filter(
    ({ alive, attack }) =>
      alive && (attack === 'attack.pendulum' || attack === 'attack.pendulumReturn'),
  )
  check(lanes.length <= 1, `진자의 띠가 ${lanes.length}개 떴다`)
  if (phase === 0 || !fighting) {
    check(plates.length === 0 && coolers.length === 0, '2막이 아닌데 종판이 열렸다')
    return
  }
  const fine = (heat: number) =>
    Number.isInteger(heat) && heat >= 0 && heat <= BELL_TONGUE.plateHeat
  check(plates.every(fine), `종판의 열기가 ${plates}`)
  const walking = coolers.filter(({ target: { index, gen } }) => {
    const each = enemies.items[index]
    return each.alive && each.gen === gen && each.id !== 'enemy.sootMoths'
  })
  check(walking.length <= BELL_TONGUE.wave.most, `식히러 온 적이 ${walking.length}체`)
}

/** 엔딩이 열리면 아무도 움직이지 않고, 등급은 울린 곁종 수다 */
function checkEnding(
  { ending, enemies, player, land, boss }: DeepReadonly<SimState>,
  still: string | null,
  check: (ok: boolean, what: string) => void,
): string | null {
  if (!ending) return null
  const { tick, ticks, bells, best } = ending
  check(boss?.phase === 1, '2막이 아닌데 엔딩이 열렸다')
  check(ticks === 0 ? tick === 0 : tick < ticks, `엔딩의 시계가 ${tick}/${ticks}`)
  check(
    bells === Math.min(land?.rung.length ?? 0, SIDE_BELLS.length) && best >= bells,
    `등급이 ${bells}/${best}`,
  )
  const bodies = [player, ...enemies.items.filter(({ alive }) => alive)]
  const now = bodies.map(({ x, z, health }) => `${x},${z},${health}`).join(' ')
  check(still === null || still === now, '엔딩에서 누가 움직였다')
  return now
}

/** 기름과 적의 불은 솥지기와 싸우는 동안에만 있고, 기름은 막의 상한을 넘지 않는다 */
function checkOil(
  { fields, boss }: DeepReadonly<SimState>,
  check: (ok: boolean, what: string) => void,
): void {
  let oil = 0
  for (const { alive, owner, kind, litLeft } of fields.items) {
    if (!alive) continue
    if (kind === 'oilPatch') oil += 1
    check(litLeft === undefined || (kind === 'oilPatch' && litLeft > 0), `${kind}에 불이 붙고 있다`)
    if (owner === 'player') continue
    const here =
      (boss?.boss === 'boss.cauldronKeeper' ||
        (boss?.boss === 'boss.anvilBack' && kind !== 'oilPatch')) &&
      boss.fighting
    check(here, `솥지기 없이 적의 장판 ${kind}가 있다`)
  }
  const most = CAULDRON_KEEPER.pour.most[boss?.phase ?? 0]
  check(oil <= most, `기름 자리가 ${oil}곳이다`)
}

/** 무리는 쪼개지지 않고, 죽은 구성원은 나와 있지 않으며, 떠난 무리는 칸을 돌려준다 */
function checkPacks(
  { enemies, player }: DeepReadonly<SimState>,
  now: DeepReadonly<LandState>,
  { spawns }: Land,
  left: Map<number, number>,
  check: (ok: boolean, what: string) => void,
): void {
  const seen = new Map<number, number>()
  const watched = new Set<number>()
  /** 추적의 한계는 저마다의 생성점에서 잰다. 무리의 가운데에서 멀리 놓인 적은 그만큼 더 쫓아온다 */
  const chased = new Set<number>()
  now.owners.forEach(({ pack, member }, slot) => {
    if (pack < 0) return
    const enemy = enemies.items[slot]
    const bit = 1 << member
    check(enemy.alive, `${pack}번 무리의 빈 칸 ${slot}`)
    check(((seen.get(pack) ?? 0) & bit) === 0, `${pack}번 무리의 ${member}번이 둘이다`)
    check((now.packs[pack].dead & bit) === 0, `${pack}번 무리의 죽은 ${member}번이 나와 있다`)
    check(now.packs[pack].awake, `자는 ${pack}번 무리의 적이 나와 있다`)
    seen.set(pack, (seen.get(pack) ?? 0) | bit)
    if (insideWideFrame(player, enemy)) watched.add(pack)
    const home = { x: enemy.homeX, z: enemy.homeZ }
    if (enemy.aware && distance(player, home) <= PACK.sleepDistance) chased.add(pack)
  })
  now.packs.forEach(({ awake }, pack) => {
    if (!awake) {
      left.delete(pack)
      return
    }
    let out = 0
    for (let bits = seen.get(pack) ?? 0; bits !== 0; bits &= bits - 1) out += 1
    const living = countLiving(now, spawns[pack], pack)
    check(out === living, `${pack}번 무리가 ${living}마리 가운데 ${out}마리만 나와 있다`)
    const kept = watched.has(pack) || chased.has(pack)
    const far = distance(player, spawns[pack]) > PACK.sleepDistance && !kept
    const ticks = far ? (left.get(pack) ?? 0) + 1 : 0
    left.set(pack, ticks)
    check(ticks <= LEAVE_TICKS, `떠난 ${pack}번 무리가 ${ticks}틱째 깨어 있다`)
  })
  const { deadElites } = now
  const sorted = deadElites.every((each, i) => i === 0 || deadElites[i - 1] < each)
  check(sorted, '처치한 정예의 번호가 차례대로가 아니다')
}

/** 회차의 집합은 저장의 규칙을 늘 지키고, 몸의 수치는 장비와 맞는다 */
function checkRun(
  { player, enemies, boss }: DeepReadonly<SimState>,
  run: DeepReadonly<RunState>,
  { rung, beaten, sootStage, tier }: DeepReadonly<LandState>,
  check: (ok: boolean, what: string) => void,
): void {
  const { found, done, chests, spentSpawns, lastTouched, altar } = run
  const sets = { rung, found, done, chests, spentSpawns, skills: run.skills, rattles: run.rattles }
  for (const [name, ids] of Object.entries<readonly string[]>(sets)) {
    check(
      ids.every((each, i) => i === 0 || ids[i - 1] < each),
      `${name}이 차례대로가 아니다`,
    )
  }
  check(
    rung.every((id) => done.includes(id)),
    '울린 곁종이 끝난 지점에 없다',
  )
  check(
    [...done, ...chests].every((id) => found.includes(id)),
    '끝낸 지점이 본 지점에 없다',
  )
  check(lastTouched === null || rung.includes(lastTouched), '울리지 않은 곁종에 닿았다')
  const held = beaten.length - run.wedgesDriven
  check(held === 0 || held === 1, `꺾은 도편수 ${beaten.length}, 박은 쐐기 ${run.wedgesDriven}`)
  const isRinger = boss?.boss === 'boss.oldRinger'
  check(held === 0 || isRinger || !boss?.fighting, '쐐기를 든 채 도편수와 싸운다')
  check(!run.wedge.seated || held > 0, '들지 않은 쐐기가 끼워져 있다')
  check(player.wedgeInHand === (held > 0 && !run.wedge.seated), '손의 쐐기가 진행과 다르다')
  const owner = run.wedgeFrom
  check(!owner || (held > 0 && beaten.includes(owner)), `쐐기의 주인이 ${owner}다`)
  check(run.wedgesDriven === 0 || sootStage <= 3 - run.wedgesDriven, `그을음 단이 ${sootStage}`)
  checkItems(run, check)
  checkEcho(run, player.level, tier, check)
  const own = withMastery(
    gearStats(player.level, run.equipped, run.growth, run.job),
    run.growth.mastery,
  )
  const { healthMax, armor } = withBlessings(own, run.delve?.endless)
  check(player.healthMax === healthMax && player.gear?.armor === armor, '몸의 수치가 장비와 다르다')
  check(run.scrap >= 0 && run.xp >= 0, `쇳조각 ${run.scrap}, 경험치 ${run.xp}`)
  if (player.level < LEVEL_MAX) {
    check(run.xp < XP_TO_NEXT[player.level - 1], `레벨을 올릴 경험치 ${run.xp}가 남아 있다`)
  }
  for (const id of run.skills) {
    check((jobOfSkill(id) ?? run.job) === run.job, `다른 직업의 스킬 ${id}를 가졌다`)
  }
  for (const { id } of player.skills) {
    check(id === null || run.skills.includes(id), `얻지 않은 스킬 ${id}를 들었다`)
  }
  const slots = player.skills.flatMap(({ id }) => (id === null ? [] : [id]))
  check(new Set(slots).size === slots.length, '같은 스킬을 두 칸에 들었다')
  for (const { id, cooldownLeft } of player.benched ?? []) {
    const fine = id !== null && run.skills.includes(id) && !slots.includes(id) && cooldownLeft > 0
    check(fine, `내려 둔 스킬 ${id}의 재사용이 ${cooldownLeft}다`)
  }
  checkGrown(player, run, check)
  const { spree, orbs } = run
  check(
    (spree.count === 0) === spree.left <= 0,
    `몰아치기 ${spree.count}의 남은 틱이 ${spree.left}다`,
  )
  check(spree.step === stepAt(spree.count), `몰아치기 ${spree.count}의 단이 ${spree.step}이다`)
  check(spree.best >= spree.count, '몰아치기가 기록보다 길다')
  check(
    orbs.items.every(({ alive, age }) => !alive || age <= ORBS.lifeTicks),
    '오래된 생명 방울이 남아 있다',
  )
  for (const id of player.wornRattles) check(run.rattles.includes(id), `얻지 않은 ${id}를 찼다`)
  for (const { target } of altar?.members ?? []) {
    const enemy = enemies.items[target.index]
    check(enemy.alive && enemy.gen === target.gen, '파도의 명단에 없는 적이 있다')
  }
}

/** 되울림은 엔딩 뒤에만 있고 땅과 같은 단계를 본다. 벼린 단은 얻은 만큼만 나눈다 */
function checkEcho(
  run: DeepReadonly<RunState>,
  level: number,
  tier: number | undefined,
  check: (ok: boolean, what: string) => void,
): void {
  const { echo, growth } = run
  check(echo?.tier === tier, `되울림 ${echo?.tier}과 땅의 ${tier}이 다르다`)
  if (echo) {
    const { open, beaten, sites } = echo
    check(canEcho(run), '엔딩을 보지 않은 되울림이다')
    check(1 <= echo.tier && echo.tier <= open && open <= ECHO_TIERS, `단계가 ${echo.tier}/${open}`)
    for (const ids of [beaten, sites] as const) {
      const sorted = ids.every((each, i) => i === 0 || ids[i - 1] < each)
      check(sorted, '되울림의 셈이 차례대로가 아니다')
    }
    check(!isCleared(echo) || isTongueOpen(echo), '도편수를 남기고 종의 혀를 꺾었다')
  }
  const { mastery } = growth
  if (!mastery) return
  check(run.ending.seen && level === LEVEL_MAX, '아직 벼린 단이 쌓일 때가 아니다')
  check(mastery.xp >= 0 && mastery.xp < masteryXp(mastery.rank), `벼린 단의 경험치 ${mastery.xp}`)
  check(masteryLeft(mastery) >= 0, '벼린 단을 얻은 것보다 많이 나눴다')
  check(
    MASTERY_IDS.every((id) => mastery.points[id] >= 0 && mastery.points[id] <= MASTERY_CAPS[id]),
    '벼린 단의 갈래가 상한을 넘었다',
  )
}

/** 점수는 얻은 만큼만 썼고, 걸린 것은 하나씩이고 시간이 남았다 */
function checkGrown(
  player: DeepReadonly<PlayerState>,
  run: DeepReadonly<RunState>,
  check: (ok: boolean, what: string) => void,
): void {
  const { attributes, effects, timers } = run.growth
  const spent = Object.values(attributes)
  check(attributePointsLeft(player.level, run.growth) >= 0, '능력치를 얻은 점수보다 많이 올렸다')
  check(skillPointsLeft(player.level, run) >= 0, '스킬 점수를 얻은 것보다 많이 썼다')
  check(
    spent.every((each) => each >= 0 && each <= attributeCapAt(player.level)),
    `능력치가 ${spent}다`,
  )
  check(new Set(effects.map(({ id }) => id)).size === effects.length, '같은 것이 둘 걸렸다')
  for (const { id, left, stacks } of effects) {
    check(left === null || left > 0, `${id}의 남은 시간이 ${left}다`)
    check(stacks >= 1, `${id}의 겹이 ${stacks}다`)
  }
  check(
    Object.values(timers).every((left) => left > 0),
    '다 된 시간이 남아 있다',
  )
  check(!player.stake || player.stake.left > 0, '다 된 말뚝이 서 있다')
  check(player.skills.length === (run.wedgesDriven > 0 ? 4 : 3), '스킬 칸의 수가 다르다')
}

/** 장비는 제 부위에 있고, 접사의 수가 등급과 맞고, 물건의 수가 상한을 넘지 않는다 */
function checkItems(
  { equipped, bag, growth, trade, echo }: DeepReadonly<RunState>,
  check: (ok: boolean, what: string) => void,
): void {
  check(bag.length === BAG_SLOTS, `가방이 ${bag.length}칸이다`)
  check(growth.stash.length === STASH_SIZE, `보관함이 ${growth.stash.length}칸이다`)
  for (const [slot, item] of Object.entries({ ...equipped, ...growth.worn })) {
    check(item.slot === slot, `${slot}에 ${item.slot}이 있다`)
  }
  const items = [...Object.values(equipped), ...Object.values(growth.worn), ...bag, ...growth.stash]
  for (const item of items) {
    if (!item) continue
    const { slot, tier, affixes, unique, set, itemLevel, head } = item
    const names = new Set(affixes.map(({ id }) => id))
    check(affixes.length === AFFIX_COUNTS[tier], `${tier}의 접사가 ${affixes.length}개다`)
    check(names.size === affixes.length, `${slot}에 같은 접사가 둘이다`)
    check(
      affixes.every(({ id }) => fitsSlot(id, slot)),
      `${slot}에 붙지 않는 접사가 있다`,
    )
    check((tier === 'named') === (unique !== undefined), `${tier}의 이름이 ${unique}다`)
    check(!unique || UNIQUES[unique].slot === slot, `${unique}이 ${slot}이다`)
    check(
      !set || (tier === 'quenchSteel' && SETS[set].slots.includes(slot)),
      `${set}이 ${tier} ${slot}이다`,
    )
    check((slot === 'slot.head') === (head !== undefined), `${slot}의 계열이 ${head}다`)
    check(
      itemLevel >= 1 && itemLevel <= itemLevelMost(echo?.open ?? 0),
      `장비 레벨이 ${itemLevel}다`,
    )
  }
  for (const [good, count] of Object.entries(growth.goods)) {
    const usable = Object.hasOwn(GOODS, good)
    // 일곱 주머니를 벗어도 가진 것은 줄지 않는다
    const most = usable ? GOODS_MAX + UNIQUE.sevenPouches.more + HELPS.grocer.more : MATERIALS_MAX
    check(Number.isInteger(count) && count > 0 && count <= most, `${good}이 ${count}개다`)
  }
  const { age, soldOut, materials, sold } = trade
  check(age >= 0 && age < TRADE.restockTicks, `들인 지 ${age}틱이다`)
  check(
    soldOut.every((i, at) => i >= 0 && i < TRADE.gear && (at === 0 || i > soldOut[at - 1])),
    `팔린 칸이 ${soldOut}이다`,
  )
  check(
    Object.values(materials).every((left) => left >= 0 && left <= TRADE.materialStock),
    '상점의 재료가 범위를 벗어났다',
  )
  check(sold.length <= TRADE.buyBack, `되살 것이 ${sold.length}개다`)
  const quick = growth.quick.filter((each) => each !== null)
  check(growth.quick.length === QUICK_SLOTS, `빠른 칸이 ${growth.quick.length}개다`)
  check(new Set(quick).size === quick.length, '같은 물건이 빠른 칸 둘에 있다')
  check(growth.goodCooldown >= 0, `물건의 재사용이 ${growth.goodCooldown}이다`)
}

/** 땅이 막은 칸 안으로 들어간 깊이. 가장 가까운, 땅이 막지 않은 칸까지의 거리다. 경계를 만드는 셈과 따로 칸만 본다 */
export function groundDepth({ blocked, size }: Land, x: number, z: number): number {
  const isGround = (i: number, j: number) =>
    i < 0 || j < 0 || i >= size || j >= size || (blocked[j * size + i] & GROUND) !== 0
  const i = Math.floor(x)
  const j = Math.floor(z)
  if (!isGround(i, j)) return 0
  let least = 9
  for (let dj = -2; dj <= 2; dj++) {
    for (let di = -2; di <= 2; di++) {
      if (isGround(i + di, j + dj)) continue
      const dx = Math.max(i + di - x, x - (i + di + 1), 0)
      const dz = Math.max(j + dj - z, z - (j + dj + 1), 0)
      least = Math.min(least, Math.hypot(dx, dz))
    }
  }
  return least
}
