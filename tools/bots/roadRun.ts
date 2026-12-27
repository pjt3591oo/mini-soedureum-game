// 생성한 월드에서 길을 따라 걷고 싸우는 긴 실행. 무리의 깨어남, 잠듦, 재생성이 오래 돌아도 어긋나지 않는지 본다.
import { PACK } from '../../src/data/packs.ts'
import { HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import type { ForemanId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import { createRng, nextInt } from '../../src/shared/rng.ts'
import type { Command, DeepReadonly, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { insideFrame } from '../../src/sim/ai/attacks.ts'
import { countLiving } from '../../src/sim/ai/wake.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import type { SimState } from '../../src/sim/state.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { type BankSpot, openWorld, probeBank } from '../../src/sim/world/land.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import { createBot, HANDS } from './bot.ts'

export interface RoadRunOptions {
  world: GeneratedWorld
  seed: number
  ticks: number
  /** 생명을 채워 가며 걷는다. 레벨 1의 몸으로도 먼 지역까지 간다. 빼면 죽고 되살아난다 */
  sturdy?: boolean
}

export interface RoadRunResult {
  problems: string[]
  replay: Replay
  intervalHashes: number[]
  finalHash: number
  /** 걸은 거리(m)와 닿은 목적지, 길을 잃어 포기한 목적지 */
  walked: number
  arrived: number
  lost: number
  kills: number
  deaths: number
  /** 무리가 깨어난 수. `inFrame`은 화면 안쪽에서 깨어난 것, `closest`는 그때 생성점까지의 가장 가까운 거리다 */
  wakes: number
  inFrame: number
  closest: number
  sleeps: number
  /** 죽은 구성원이 있다가 다시 생긴 무리. 그 가운데 가장 짧은 비활성 시간 */
  respawns: number
  soonest: number
  deadElites: number[]
  /** 깨어난 적의 최대와 평균, 39 m 안에서 빈 칸을 기다린 무리의 틱 */
  mostAwake: number
  meanAwake: number
  waited: number
  /** 플레이어의 청크가 바뀐 수 */
  chunks: number
  /** 틱마다 `step`에 든 시간(ms) */
  times: Float64Array
}

const SIGHT = 11
const spot: BankSpot = { depth: 0, inX: 0, inZ: 0 }
/** 이만큼의 틱 동안 목적지에 가까워지지 않으면 적을 못 본 체하고 걷고, 그래도 안 되면 목적지를 바꾼다 */
const STALL = { ignore: 900, giveUp: 2_400 }
const FOREMEN: readonly ForemanId[] = [
  'boss.charMother',
  'boss.cauldronKeeper',
  'boss.greatBellows',
]

export function runRoads({ world, seed, ticks, sturdy = false }: RoadRunOptions): RoadRunResult {
  const { layout, spawns } = world.land
  const { size } = layout
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'road', runSeed: hash(seed, 'run'), world, maxTicks: 10_000_000 },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { player } = sim.view
  const invariants = createInvariants(world)
  const script = createRng(hash(seed, 'road'))
  const eyes = { center: { ...layout.start }, near: 0.5, sight: SIGHT, clearanceAt: () => 1 }
  const map = { ...eyes, clearanceAt: world.walk.clearanceAt }
  const bot = createBot({ policy: 'finish', hand: HANDS.standard, seed: hash(seed, 'bot'), map })
  const out: RoadRunResult = {
    ...{ problems: [], replay: recorded.exportReplay(), intervalHashes: [], finalHash: 0 },
    ...{ walked: 0, arrived: 0, lost: 0, kills: 0, deaths: 0, wakes: 0, inFrame: 0, sleeps: 0 },
    ...{ closest: Number.POSITIVE_INFINITY, respawns: 0, soonest: Number.POSITIVE_INFINITY },
    ...{ deadElites: [], mostAwake: 0, meanAwake: 0, waited: 0, chunks: 0 },
    times: new Float64Array(ticks),
  }

  // ── 길 ──
  /** 길을 하나씩 골라 점을 차례로 밟는다. 곁종 앞도 섞는다 */
  const goals: Vec2[] = []
  let steps: Int32Array | null = null
  let goal: Vec2 = layout.start
  const bells = layout.pois.filter(({ kind }) => kind === 'sideBell')
  const nextGoal = (state: DeepReadonly<SimState>) => {
    const live = openWorld(world, state.land)
    const closed = world.blocked.map((_, cell) =>
      live.walk.clearanceAt((cell % size) + 0.5, Math.floor(cell / size) + 0.5) === 0 ? 1 : 0,
    )
    map.clearanceAt = live.walk.clearanceAt
    for (let tried = 0; tried < 200; tried++) {
      if (goals.length === 0) {
        const points = layout.roads[nextInt(script, layout.roads.length)].points
        goals.push(...(nextInt(script, 2) ? points : points.toReversed()))
        goals.push(bells[nextInt(script, bells.length)].at)
      }
      goal = goals.shift() ?? layout.start
      // 막힌 칸이 목적지면 둘레의 열린 칸으로 옮긴다
      for (let near = 0; near < 80; near++) {
        const x = goal.x + ((near * 7) % 9) - 4
        const z = goal.z + ((near * 5) % 11) - 5
        const at = near === 0 ? goal : { x, z }
        if (live.walk.clearanceAt(at.x, at.z) === 0) continue
        goal = at
        break
      }
      steps = flood(world.blocked, size, goal, closed)
      const here = stepAt(player)
      if (here > 0) return
    }
    throw new Error('걸어 갈 곳이 없다')
  }
  /** 선 칸이나, 벽에 붙어 막힌 칸이면 그 둘레의 가장 적은 걸음 */
  const stepAt = ({ x, z }: Readonly<Vec2>): number => {
    let least = UNREACHED
    for (let j = Math.floor(z) - 1; j <= z + 1; j++) {
      for (let i = Math.floor(x) - 1; i <= x + 1; i++) {
        const step = steps?.[j * size + i] ?? UNREACHED
        if (step !== UNREACHED && (least === UNREACHED || step < least)) least = step
      }
    }
    return least
  }
  /** 목적지로 가는 길 위에서 곧장 갈 수 있는 가장 먼 칸 */
  const lookAhead = (state: DeepReadonly<SimState>) => {
    if (!steps) return
    const live = openWorld(world, state.land)
    let least = Number.POSITIVE_INFINITY
    for (let dj = -6; dj <= 6; dj++) {
      for (let di = -6; di <= 6; di++) {
        const x = Math.floor(player.x) + di + 0.5
        const z = Math.floor(player.z) + dj + 0.5
        const step = steps[Math.floor(z) * size + Math.floor(x)] ?? UNREACHED
        if (step === UNREACHED || step >= least) continue
        if (!canGo(live, player.x, player.z, x - player.x, z - player.z, 0.35)) continue
        least = step
        map.center = { x, z }
      }
    }
  }

  // ── 실행 ──
  const packs = spawns.map(() => ({ awake: false, dead: 0, diedAt: -1 }))
  let best = { steps: Number.POSITIVE_INFINITY, tick: 0 }
  let deadFor = 0
  let last = { x: player.x, z: player.z }
  let chunk = -1
  let progress = 0
  for (let tick = 0; tick < ticks; tick++) {
    const commands: Command[] = tick === 0 ? openGates(world) : []
    const state = seen as DeepReadonly<SimState> | null
    if (state && player.motion !== 'dead') {
      if (!steps || distance(player, goal) < 3) {
        if (steps) {
          out.arrived += 1
          const bell = bells.find(({ at }) => distance(at, player) < 8)
          if (bell && layout.districts.some((each) => each.bell === bell.id)) {
            commands.push({ type: 'debug', op: 'ring', bell: bell.id })
          }
        }
        nextGoal(state)
        best = { steps: Number.POSITIVE_INFINITY, tick }
      }
      if (tick % 10 === 0) lookAhead(state)
      const left = stepAt(player)
      if (left !== UNREACHED && left < best.steps) best = { steps: left, tick }
      const stalled = tick - best.tick
      map.sight = stalled > STALL.ignore ? 0 : SIGHT
      if (stalled > STALL.giveUp) {
        out.lost += 1
        goals.length = 0
        steps = null
      }
      commands.push(...bot(sim.view))
    }
    if (sturdy && tick % 120 === 60) commands.push({ type: 'debug', op: 'health', value: 1 })
    // 넷으로 나눈 때마다 도편수 하나를 꺾고 쐐기를 박은 것으로 한다
    if (progress < 3 && tick === Math.floor(((progress + 1) * ticks) / 4)) {
      commands.push({ type: 'debug', op: 'slay', foreman: FOREMEN[progress] })
      progress += 1
      commands.push({ type: 'debug', op: 'soot', stage: (3 - progress) as 0 | 1 | 2 })
    }
    if (player.motion === 'dead' && ++deadFor > 90) {
      deadFor = 0
      steps = null
      goals.length = 0
      sim.applyPaused([{ type: 'revive' }])
    }
    const from = performance.now()
    sim.step(commands)
    out.times[tick] = performance.now() - from
    look(sim.drainEvents())
    if ((tick + 1) % HASH_INTERVAL_TICKS === 0) out.intervalHashes.push(sim.hash())
  }
  out.meanAwake /= ticks
  out.finalHash = sim.hash()
  out.replay = recorded.exportReplay()
  return out

  function look(events: readonly SimEvent[]): void {
    const state = seen
    if (!state?.land) throw new Error('생성한 월드가 아니다')
    for (const each of invariants(state, events)) {
      // 위에서 도편수를 디버그로 꺾었다. 쐐기를 박지 않으므로 둘째부터 셈이 어긋난다
      if (each.includes('꺾은 도편수')) continue
      if (out.problems.length < 20) out.problems.push(`시드 ${seed}: ${each}`)
    }
    for (const { type } of events) {
      if (type === 'enemyDied') out.kills += 1
      else if (type === 'playerDied') out.deaths += 1
    }
    const step = distance(last, player)
    if (step < 1) out.walked += step
    last = { x: player.x, z: player.z }
    if (state.land.chunk !== chunk) out.chunks += 1
    chunk = state.land.chunk
    out.deadElites = [...state.land.deadElites]
    const live = openWorld(world, state.land)
    let awake = 0
    for (const { alive } of state.enemies.items) if (alive) awake += 1
    out.mostAwake = Math.max(out.mostAwake, awake)
    out.meanAwake += awake
    state.land.packs.forEach((now, index) => {
      const was = packs[index]
      const away = distance(player, spawns[index])
      if (now.awake && !was.awake) {
        out.wakes += 1
        out.closest = Math.min(out.closest, away)
        const slots = state.land?.owners ?? []
        const shown = slots.some(
          ({ pack }, slot) => pack === index && insideFrame(player, state.enemies.items[slot]),
        )
        if (shown) out.inFrame += 1
      }
      if (!now.awake && was.awake) out.sleeps += 1
      if (was.dead !== 0 && now.dead === 0) {
        out.respawns += 1
        out.soonest = Math.min(out.soonest, state.tick - was.diedAt)
      }
      was.awake = now.awake
      was.dead = now.dead
      if (now.diedAt >= 0) was.diedAt = now.diedAt
      if (now.awake || away > PACK.wakeDistance - 1 || !live.land || !state.land) return
      const { x, z } = spawns[index]
      // 닫힌 둑 안의 무리는 기다리는 것이 아니라 자고 있는 것이다
      if (
        countLiving(state.land, spawns[index], index) > 0 &&
        probeBank(live.land, x, z, spot) === 0
      )
        out.waited += 1
    })
  }
}

const openGates = ({ land }: GeneratedWorld): Command[] =>
  land.layout.gates
    .filter(({ kind }) => kind === 'coldGate')
    .map(({ id }) => ({ type: 'debug', op: 'gate', id, open: true }))
