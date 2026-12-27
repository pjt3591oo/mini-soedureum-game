// 약공격과 강공격(01의 5.1·7·8절, 06의 11.7절).

import { enemyOf } from '../../data/enemies.ts'
import { CROWD_STOP } from '../../data/fling.ts'
import { DOWNBEAT_MUL, HEAVY, type HeadDef, MIN_STRIKE_TICKS } from '../../data/heads.ts'
import { BURNING_JET, type HeavyDef, JET, JOBS, jobHead } from '../../data/jobs.ts'
import { MOTHS } from '../../data/moths.ts'
import {
  BAND_SPEED,
  bandAtLeast,
  HIT_STOP,
  KILL_HEAT,
  MAGNET,
  MINOR_HIT_STOP,
} from '../../data/player.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { JobId } from '../../shared/jobs.ts'
import { angleDelta, angleTo, distance, toRadians } from '../../shared/math.ts'
import type { EntityRef, Shape } from '../../shared/types.ts'
import { wallBetween } from '../ai/attacks.ts'
import { isCovered, strikeAnvils } from '../ai/bellowsYard.ts'
import { strikePlates } from '../ai/bellPlates.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import { strikeRingerBells } from '../ai/oldRinger.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { jobOf } from '../growth/state.ts'
import { wears } from '../player/build.ts'
import { atMotionTick, endMotion, startMotion } from '../player/motion.ts'
import type { Swing } from '../player/playerState.ts'
import { strikeGate } from '../pond/gates.ts'
import { spreeOf } from '../pond/spree.ts'
import { strikeWedge } from '../pond/wedge.ts'
import type { SimState } from '../state.ts'
import { castWalls } from '../world/collide.ts'
import { effectOf } from './effects.ts'
import { startField } from './fields.ts'
import { gainHeat, gainStruckHeat, killWeight } from './heat.ts'
import { setAlight } from './jobSkills/blows.ts'
import { ringForge } from './jobSkills/quencher.ts'
import { lightOil } from './oil.ts'
import { drawIn, lungHeat, scorchesFloor } from './rattles.ts'
import { ringShield } from './setWork.ts'
import { ringStake } from './stake.ts'
import { strikeEnemy } from './strike.ts'
import { countStroke, ninthPower, startEcho } from './uniques.ts'
import { gatheredPower, ringAnvil, spendForce } from './uniqueWork.ts'

const LIGHTS = ['light1', 'light2', 'light3'] as const

/** 질의 결과. 틱마다 다시 쓴다 */
const near: number[] = []
const hits: number[] = []

/** 더한 공격 속도 `bonus`(0.3이면 +30%)에서 약공격의 판정 틱과 주기. 줄어든 틱은 회수에서 뺀다 */
export function lightTicks(
  head: Pick<HeadDef, 'windup' | 'strike' | 'recover'>,
  bonus: number,
): { hit: number; total: number } {
  const hit = head.windup + head.strike
  // 아무리 빨라도 판정이 주기 안에 있다
  return { hit, total: Math.max(Math.round((hit + head.recover) / (1 + bonus)), hit + 1) }
}

/** 강공격의 세 구간. 모으기와 타격을 각각 줄이고 주기의 나머지가 회수다 */
export function heavyTicks(
  bonus: number,
  fixedCharge = false,
  heavy: Pick<HeavyDef, 'charge' | 'strike' | 'recover'> = HEAVY,
): { charge: number; strike: number; recover: number } {
  const { charge, strike, recover } = heavy
  const faster = (ticks: number) => Math.round(ticks / (1 + bonus))
  const quickStrike = Math.max(faster(strike), MIN_STRIKE_TICKS)
  return {
    charge: fixedCharge ? charge : faster(charge),
    strike: quickStrike,
    recover: faster(charge + strike + recover) - faster(charge) - quickStrike,
  }
}

/** 열색의 보정, 접사(상한은 `gearStats`), 몰아치기의 단. 백열의 빠르기는 백열 효과가 시작되는 열색부터다 */
const speedBonus = ({ player, run }: SimState): number => {
  const { band, gear, rules } = player
  const hot = BAND_SPEED[bandAtLeast(band, rules.whiteFrom) ? 'white' : band]
  return hot + (gear?.attackSpeed ?? 0) + spreeOf(run).attack
}

/** 이 휘두름의 도형. 풀무잡이의 불줄기는 벽에서 멈추고, 짧아졌으면 `reach`가 있다 */
function shapeOf(
  { state, world }: SimContext,
  { kind, step, head, facing }: Pick<Swing, 'kind' | 'step' | 'head' | 'facing'>,
): { shape: Shape; reach?: number } {
  const job = jobOf(state)
  const shape: Shape = kind === 'heavy' ? JOBS[job].heavy.shape : jobHead(job, head).light[step]
  if (job !== 'job.bellows' || shape.kind !== 'lane') return { shape }
  const { x, z } = state.player
  const { length } = shape
  const [dx, dz] = [length * Math.cos(facing), length * Math.sin(facing)]
  const share = castWalls(world, x, z, dx, dz, JET.radius)
  if (share === 1) return { shape }
  // 막은 벽의 겉은 핥는다. 달구는 문과 모루가 여기 닿는다
  const reach = Math.min(length * share + JET.lick, length)
  return { shape: { ...shape, length: reach }, reach }
}

/** 조준 방향. 좌우 15° 안, 2 m 안에 적이 있으면 가장 가까운 적 쪽으로 맞춘다 */
function aimSwing(ctx: SimContext): number {
  const { player, enemies } = ctx.state
  const { aim } = player
  const free =
    aim && (aim.x !== player.x || aim.z !== player.z) ? angleTo(player, aim) : player.facing
  let facing = free
  let nearest = Number.POSITIVE_INFINITY
  ctx.bodies.queryCircle(player.x, player.z, MAGNET.reach, near)
  for (const index of near) {
    const enemy = enemies.items[index]
    const toward = angleTo(player, enemy)
    if (Math.abs(angleDelta(free, toward)) > toRadians(MAGNET.degrees)) continue
    const gap = distance(player, enemy) - enemy.radius
    if (gap >= nearest) continue
    nearest = gap
    facing = toward
  }
  return facing
}

function beginSwing(ctx: SimContext, swing: Swing): void {
  const { player } = ctx.state
  player.swing = swing
  player.facing = swing.facing
  const { kind, step, head, facing, hitTick } = swing
  const { x, z } = player
  const { reach } = shapeOf(ctx, swing)
  ctx.emit({
    ...{ type: 'swingStarted', kind, step, head, facing, hitTicks: hitTick - 1, x, z },
    ...(reach !== undefined && { reach }),
  })
}

/** 6단계에서 약공격을 시작한다. 빗나가도 타수는 오른다 */
export function startLight(ctx: SimContext): boolean {
  const { player } = ctx.state
  const step = player.combo.next
  const facing = aimSwing(ctx)
  const { hit, total } = lightTicks(jobHead(jobOf(ctx.state), player.head), speedBonus(ctx.state))
  startMotion(player, LIGHTS[step], total)
  player.combo.next = ((step + 1) % 3) as 0 | 1 | 2
  player.combo.left = 0
  const heavyRules = step === 2 && wears(player, 'rattle.downbeat')
  beginSwing(ctx, { kind: 'light', step, head: player.head, facing, hitTick: hit, heavyRules })
  return true
}

/** 6단계에서 모으기를 시작한다 */
export function startCharge(ctx: SimContext): boolean {
  const { player } = ctx.state
  const { heavy } = JOBS[jobOf(ctx.state)]
  const { charge } = heavyTicks(speedBonus(ctx.state), player.rules.fixedCharge, heavy)
  startMotion(player, 'charge', charge)
  return true
}

/** 6단계에서 모으는 동안 매 틱 부른다. 다 모은 뒤 놓으면 치고, 일찍 놓으면 취소다 */
export function tickCharge(ctx: SimContext): void {
  const { player } = ctx.state
  if (player.heavyHeld) {
    drawIn(ctx)
    return
  }
  if (player.charge01 < 1) {
    endMotion(player)
    return
  }
  const facing = aimSwing(ctx)
  const { strike, recover } = heavyTicks(speedBonus(ctx.state), false, JOBS[jobOf(ctx.state)].heavy)
  startMotion(player, 'heavy', strike + recover)
  const { head } = player
  beginSwing(ctx, { kind: 'heavy', step: 0, head, facing, hitTick: strike, heavyRules: true })
}

/** 담금장이보다 멀리 닿는 두 직업의 부채꼴은 벽 너머를 치지 못한다. 도편수의 몸은 제 터의 벽에 묻혀 있을 수 있어 뺀다 */
function dropBehindWalls({ state, world }: SimContext, job: JobId): void {
  if (job !== 'job.bellows' && job !== 'job.chain') return
  const { player, enemies } = state
  let kept = 0
  for (const index of hits) {
    const enemy = enemies.items[index]
    const isOpen = !!enemyOf(enemy.id).boss || !wallBetween(world, player, enemy, JET.radius)
    if (isOpen) hits[kept++] = index
  }
  hits.length = kept
}

interface Sweep {
  shape: Shape
  facing: number
  /** 본디 휘두름의 피해에 곱하는 몫 */
  share: number
  /** 이미 맞은 적도 다시 친다 */
  again?: boolean
}

/** 세 입 불대와 두 추가 약공격에 더하는 것. 한 적은 한 휘두름에 한 번만 맞고, 한 바퀴를 도는 타만 두 번 맞는다 */
function sideSweeps(ctx: SimContext, swing: Swing, shape: Shape): Sweep[] {
  const { run, player } = ctx.state
  if (swing.kind !== 'light') return []
  const { facing } = swing
  const { x, z } = player
  if (uniqueWorn(run, 'unique.threeMouths')) {
    const { degrees, power: share } = UNIQUE.threeMouths
    return [-1, 1].map((side) => {
      const toward = facing + side * toRadians(degrees)
      const { shape: jet } = shapeOf(ctx, { ...swing, facing: toward })
      const unique = 'unique.threeMouths'
      ctx.emit({ type: 'uniqueFired', unique, x, z, shape: jet, facing: toward })
      return { shape: jet, facing: toward, share }
    })
  }
  if (!uniqueWorn(run, 'unique.twinWeights')) return []
  const back = facing + Math.PI
  const again = shape.kind === 'sector' && shape.degrees >= 360
  ctx.emit({ type: 'uniqueFired', unique: 'unique.twinWeights', x, z, shape, facing: back })
  return [{ shape, facing: back, share: UNIQUE.twinWeights.power, again }]
}

/** 8단계. 판정 틱에 한 번 때리고 열기, 히트스톱, 불고랑을 정한다 */
export function resolveSwing(ctx: SimContext): void {
  const { state } = ctx
  const { player } = state
  const { swing } = player
  if (!swing || !atMotionTick(player, player.motion, swing.hitTick)) return

  const { kind, step, facing, heavyRules } = swing
  const job = jobOf(state)
  const head = jobHead(job, swing.head)
  const { shape } = shapeOf(ctx, swing)
  const lightPower = head.lightMul * (heavyRules ? DOWNBEAT_MUL : 1)
  const power =
    kind === 'heavy' ? JOBS[job].heavy.mul * ninthPower(ctx) * gatheredPower(ctx) : lightPower
  const source = heavyRules ? 'heavy' : 'light'
  const scorches = kind === 'light' && scorchesFloor(state)
  const burnFrom = kind === 'light' ? JOBS[job].trait.burnFrom : null
  const burns = burnFrom !== null && player.heat >= burnFrom
  // 밤을 디딘 밑창
  const sure = kind === 'light' && !!effectOf(state.run, 'boon.nightSoles')
  // 외피 무시와 불고랑은 이 타격의 열기를 더하기 전의 열색으로 정한다
  const furrow = (heavyRules && bandAtLeast(player.band, 'yellow')) || scorches

  let landed = 0
  let killed = 0
  let touched = 0
  // 졸개만 쓸었는가. 막히면 졸개라도 쇠를 친 느낌이 남는다
  let light = true
  const met: EntityRef[] = []
  const stopped: EnemyState[] = []
  const sweeps: Sweep[] = [{ shape, facing, share: 1 }, ...sideSweeps(ctx, swing, shape)]
  const struckOnce = new Set<number>()
  for (const [turn, sweep] of sweeps.entries()) {
    ctx.bodies.queryShape(sweep.shape, player.x, player.z, sweep.facing, hits)
    dropBehindWalls(ctx, job)
    for (const index of hits) {
      if (turn > 0 && !sweep.again && struckOnce.has(index)) continue
      struckOnce.add(index)
      touched += 1
      const enemy = state.enemies.items[index]
      const blow = { power: power * sweep.share, source, step, sure } as const
      const result = strikeEnemy(ctx, index, blow)
      if (result !== 'blocked') landed += 1
      if (result === 'hit') {
        met.push({ index, gen: enemy.gen })
        if (burns) setAlight(ctx, enemy, BURNING_JET.ticks)
      }
      if (result === 'kill') killed += killWeight(enemy)
      if (!enemy.minor || result === 'blocked') light = false
      // 막아 낸 뚜껑지기는 멈추지 않는다. 방패가 깨졌으면 멈춘다
      if (result === 'hit' || (result === 'blocked' && !enemy.shield && !isCovered(ctx, index))) {
        stopped.push(enemy)
      }
    }
  }
  if (touched === 0) light = false
  // 나방도 직접 적중이다. 처치 열기만 마리마다 따로다
  let swept = 0
  for (const sweep of sweeps) {
    swept += strikeMoths(ctx, sweep.shape, player.x, player.z, sweep.facing, kind)
  }
  landed += swept
  // 달굼 사물도 직접 적중이다. 처치의 열기만 없다(01의 5.1절)
  const gate = strikeGate(ctx, shape, facing, heavyRules)
  const anvil = strikeAnvils(ctx, shape, facing, heavyRules)
  const landing = heavyRules ? player.rules.heavyHeat : head.lightHeat
  const plateHeat = landing + (kind === 'heavy' ? lungHeat(state) : 0)
  const plate = strikePlates(ctx, shape, facing, heavyRules, plateHeat)
  const bell = strikeRingerBells(ctx, shape, facing, heavyRules)
  const struck = strikeWedge(ctx, shape, facing, heavyRules) || gate || anvil || plate || bell
  // 많이 맞을수록 손에 더 걸린다. 연타는 늘 짧다
  const crowd =
    state.run && kind === 'heavy'
      ? Math.min(Math.floor(touched / CROWD_STOP.per), CROWD_STOP.most)
      : 0
  const stop = (light && !struck ? MINOR_HIT_STOP : HIT_STOP)[source] + crowd
  for (const enemy of stopped) enemy.freezeTicks = Math.max(enemy.freezeTicks, stop)
  // 막힌 손도 멈춘다. 쇠를 친 느낌이 있어야 막힌 것을 안다
  if (touched > 0 || swept > 0 || struck) player.freezeTicks = Math.max(player.freezeTicks, stop)
  if (landed > 0 || struck) {
    player.hitAt = state.tick
    gainStruckHeat(ctx, landing)
    if (kind === 'heavy') gainStruckHeat(ctx, lungHeat(state))
    const { killHeat } = player.rules
    const kills = Math.min(
      killed * killHeat + swept * MOTHS.killHeat,
      KILL_HEAT.most.swing * killHeat,
    )
    if (kills > 0) gainHeat(ctx, kills)
  }
  if (landed > 0) {
    countStroke(ctx, kind)
    if (kind === 'light' && step === 2) startEcho(ctx, facing, met)
    ringStake(ctx)
    if (kind === 'heavy') {
      spendForce(ctx)
      ringAnvil(ctx, facing)
      ringShield(ctx)
    }
  }
  if (furrow) startField(ctx, 'fireFurrow', player.x, player.z, facing)
  if (burns) {
    for (const sweep of sweeps) lightOil(ctx, sweep.shape, player.x, player.z, sweep.facing)
  }
  if (kind === 'light') ringForge(ctx, facing)
}
