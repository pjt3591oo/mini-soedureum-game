// 표준 교전 세트를 이어 치르는 사슬(03의 12절). 생명·못물병·충전 잠금·열기는 sim이 그대로 넘긴다.
import { ARENA_CENTER } from '../../src/data/world/arena.ts'
import { hash } from '../../src/shared/hash.ts'
import type { HeadId, RattleId } from '../../src/shared/ids.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { type ArenaOptions, createArenaWorld } from '../../src/sim/arena/world.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import { createSim, type Sim } from '../../src/sim/sim.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { createBot, type Hand, type Policy } from './bot.ts'

export const FIGHTS = 12
/** 한 판이 이보다 길면 끝나지 않는 것으로 보고 멈춘다 */
const FIGHT_LIMIT = 10_800

export interface ChainOptions {
  head: HeadId
  policy: Policy
  hand: Readonly<Hand>
  /** 'measure'가 관문의 표준 교전 세트, 'play'가 사람이 노는 방이다 */
  pace: NonNullable<ArenaOptions['pace']>
  seed: number
  fights?: number
  rattle?: RattleId | null
  /** 매 틱 불변식을 보고 명령을 기록한다 */
  checked?: boolean
}

export interface Quench {
  heat: number
  perfect: boolean
  executed: boolean
  /** 이 담금으로 죽은 적(대상 포함) */
  kills: number
}

export interface Fight {
  /** 0 소, 1 중, 2 대 */
  slot: number
  count: number
  won: boolean
  /** 첫 적중부터 마지막 처치까지의 틱 */
  ticks: number
  quenches: Quench[]
  fizzles: number
  /** 이 판에서 처음으로 끓은 횟수와 끓는 채로 시작했는가 */
  boils: number
  heatAtStart: number
  /** 최대 생명에 대한 비율 */
  hurt: number
  flasks: number
  flasksLeft: number
  healthLeft: number
  skills: number
  rolls: number
  perfectDodges: number
  /** 지면 예고가 있는 공격과 없는 공격: 판정한 수와 맞은 수 */
  strikes: { ground: number; groundHit: number; body: number; bodyHit: number }
  /** 열기를 잃은 까닭별 합(0.1 단위) */
  heatLost: { decay: number; quench: number; fizzle: number; flask: number; skill: number }
  kills: number
}

export interface ChainResult {
  fights: Fight[]
  ticks: number
  /** 끝나지 않은 판이나 어긋난 불변식 */
  problems: string[]
  /** `checked`일 때 회차마다의 기록과 마지막 해시 */
  runs: { replay: Replay; hash: number; world: SimWorld }[]
}

type TracedState = Parameters<ReturnType<typeof createInvariants>>[0]

const worlds = new Map<string, SimWorld>()

/** 죽은 뒤 이어 갈 크기부터 시작하는 방. 벽은 함께 쓴다 */
function worldFrom(pace: ChainOptions['pace'], offset: number): SimWorld {
  const key = `${pace}:${offset}`
  let world = worlds.get(key)
  if (!world) {
    const base = createArenaWorld({ pace })
    if (!base.arena) throw new Error('전투 방이 아니다')
    const { sizes } = base.arena
    const turned = sizes.map((_, i) => sizes[(i + offset) % sizes.length])
    world = { ...base, arena: { ...base.arena, sizes: turned } }
    worlds.set(key, world)
  }
  return world
}

export function runChain(options: ChainOptions): ChainResult {
  const { fights: total = FIGHTS } = options
  const result: ChainResult = { fights: [], ticks: 0, problems: [], runs: [] }
  for (let life = 0; result.fights.length < total; life++) {
    if (!runLife(options, life, total, result)) break
  }
  return result
}

/** 죽거나 다 치를 때까지. 끝나지 않는 판을 만나면 false다 */
function runLife(options: ChainOptions, life: number, total: number, out: ChainResult): boolean {
  const { head, policy, hand, pace, seed, rattle, checked } = options
  const offset = out.fights.length % 3
  const world = worldFrom(pace, offset)
  const runSeed = hash(seed, 'run', life)
  let state: TracedState | null = null
  const trace = (each: TracedState) => {
    state = each
  }
  const recorded = checked
    ? createRecordedSim({ build: 'bot', runSeed, world, maxTicks: 10_000_000, trace })
    : null
  const sim: Sim = recorded?.sim ?? createSim({ runSeed, world })
  const invariants = createInvariants(world)
  sim.applyPaused([{ type: 'chooseHead', head }])
  if (rattle) sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle }])
  const bot = createBot({
    policy,
    hand,
    seed: hash(seed, 'bot', life),
    map: { center: ARENA_CENTER, clearanceAt: world.walk.clearanceAt },
  })
  const { player } = sim.view

  let fight: Fight | null = null
  let started = 0
  let firstHit = -1
  let heat = 0
  let alive = true
  let finished = true
  while (alive && out.fights.length < total) {
    sim.step(bot(sim.view))
    out.ticks += 1
    const events = sim.drainEvents()
    const { tick } = sim.view.time
    if (state) {
      for (const each of invariants(state, events)) {
        if (out.problems.length < 20) out.problems.push(`시드 ${seed}: ${each}`)
      }
    }
    if (fight) countHeat(fight, heat, player.heat, events)
    heat = player.heat
    for (const event of events) {
      if (event.type === 'waveStarted') {
        fight = newFight(out.fights.length % 3, event.count, player.heat)
        started = tick
        firstHit = -1
      }
      if (!fight) continue
      if (event.type === 'hitLanded' && firstHit < 0) firstHit = tick
      count(fight, event, player.healthMax)
    }
    const over = events.some(({ type }) => type === 'waveCleared' || type === 'playerDied')
    if (fight && (over || tick - started > FIGHT_LIMIT)) {
      fight.won = events.some(({ type }) => type === 'waveCleared')
      fight.ticks = firstHit < 0 ? 0 : tick - firstHit
      fight.flasksLeft = player.flask.charges
      fight.healthLeft = Math.max(player.health / player.healthMax, 0)
      out.fights.push(fight)
      if (!over) {
        const { x, z } = player
        out.problems.push(
          `시드 ${seed}: 판이 끝나지 않는다(${tick}틱, ${x.toFixed(1)}, ${z.toFixed(1)})`,
        )
        finished = false
        break
      }
      fight = null
    }
    if (player.motion === 'dead') alive = false
  }
  if (recorded) out.runs.push({ replay: recorded.exportReplay(), hash: sim.hash(), world })
  return finished
}

const newFight = (slot: number, count: number, heatAtStart: number): Fight => ({
  ...{ slot, count, won: false, ticks: 0, quenches: [], fizzles: 0, boils: 0, heatAtStart },
  ...{ hurt: 0, flasks: 0, flasksLeft: 0, healthLeft: 0, skills: 0, rolls: 0, perfectDodges: 0 },
  strikes: { ground: 0, groundHit: 0, body: 0, bodyHit: 0 },
  heatLost: { decay: 0, quench: 0, fizzle: 0, flask: 0, skill: 0 },
  kills: 0,
})

function count(fight: Fight, event: SimEvent, healthMax: number): void {
  switch (event.type) {
    case 'quenched': {
      const { heat, perfect, executed } = event
      fight.quenches.push({ heat, perfect, executed, kills: 0 })
      return
    }
    case 'enemyDied': {
      fight.kills += 1
      const last = fight.quenches.at(-1)
      if (last && (event.source === 'quench' || event.source === 'execute')) last.kills += 1
      return
    }
    case 'boilOpened':
      fight.boils += 1
      return
    case 'boilEnded':
      if (event.reason === 'fizzle') fight.fizzles += 1
      return
    case 'playerHurt':
      fight.hurt += event.damage / healthMax
      return
    case 'flaskUsed':
      fight.flasks += 1
      return
    case 'skillUsed':
      fight.skills += 1
      return
    case 'rolled':
      fight.rolls += 1
      return
    case 'perfectDodge':
      fight.perfectDodges += 1
      return
    case 'attackStruck':
      fight.strikes[event.ground ? 'ground' : 'body'] += 1
      if (event.hit) fight.strikes[event.ground ? 'groundHit' : 'bodyHit'] += 1
  }
}

function countHeat(fight: Fight, before: number, now: number, events: readonly SimEvent[]): void {
  const lost = before - now
  if (lost <= 0) return
  let why: keyof Fight['heatLost'] = 'decay'
  for (const event of events) {
    if (event.type === 'quenched') why = 'quench'
    else if (event.type === 'boilEnded' && event.reason === 'fizzle') why = 'fizzle'
    else if (event.type === 'flaskUsed') why = 'flask'
    else if (event.type === 'skillUsed' && event.heated) why = 'skill'
  }
  fight.heatLost[why] += lost
}
