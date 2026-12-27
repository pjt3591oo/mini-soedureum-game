// 큰풀무전 한 판. 어귀 밖에서 걸어 들어가 꺾거나 쓰러질 때까지다. 디버그 명령은 쓰지 않는다.
import { HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import type { HeadId } from '../../src/shared/ids.ts'
import type { DeepReadonly } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { createBellowsBot } from './bellowsBot.ts'
import { BELLOWS_YARD } from './bellowsWorld.ts'
import { HANDS, type HandId } from './bot.ts'
import type { YardPlan } from './yardBot.ts'
import { yardSave } from './yardRun.ts'

/** 10분. 이보다 길면 진 것으로 친다 */
const MAX_TICKS = 36_000

export interface BellowsRunOptions {
  world: GeneratedWorld
  seed: number
  hand: HandId
  head: HeadId
  plan: YardPlan
  /** 03의 11절의 첫째 시점은 플레이어 4, 도편수 5다 */
  level?: number
}

export interface BellowsRunResult {
  won: boolean
  /** 싸움이 시작된 뒤의 틱 */
  ticks: number
  problems: string[]
  health01: number
  flasksUsed: number
  bossHealth01: number
  bossLevel: number
  quenches: number
  perfects: number
  groggy: number
  /** 헛김, 모루를 때린 수, 막힌 타격 */
  fizzles: number
  anvils: number
  blocked: number
  /** 바람이 멎을 때마다의 열기(0.1 단위)와, 멎음마다 담갔는가 */
  heats: number[]
  /** 찬바람 속에 있던 틱의 몫 */
  cold01: number
  phaseTwoAt: number | null
  hurt: Record<string, number>
  counts: Record<string, number>
  replay: Replay
  intervalHashes: number[]
  finalHash: number
}

export function runBellows(options: BellowsRunOptions): BellowsRunResult {
  const { world, seed, hand, head, plan, level = 4 } = options
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'bellows', runSeed: hash(seed, 'run'), world, maxTicks: 10_000_000 },
    save: yardSave(hash(seed, 'run'), head, level),
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { view } = sim
  const invariants = createInvariants(world)
  const bot = createBellowsBot({
    ...{
      hand: HANDS[hand],
      plan,
      seed: hash(seed, 'bot'),
      center: BELLOWS_YARD.center,
      anvils: BELLOWS_YARD.anvils,
    },
  })
  const out: BellowsRunResult = {
    ...{ won: false, ticks: 0, problems: [], health01: 0, flasksUsed: 0, bossHealth01: 1 },
    ...{ bossLevel: 0, quenches: 0, perfects: 0, groggy: 0, fizzles: 0, anvils: 0, blocked: 0 },
    ...{ heats: [], cold01: 0, phaseTwoAt: null, hurt: {}, counts: {} },
    ...{ replay: recorded.exportReplay(), intervalHashes: [], finalHash: 0 },
  }
  let startedAt = -1
  let over = false
  let cold = 0
  while (!over && view.time.tick < MAX_TICKS) {
    sim.step(bot(view))
    const { tick } = view.time
    const events = sim.drainEvents()
    if (seen) for (const each of invariants(seen, events)) out.problems.push(each)
    let struck = ''
    for (const event of events) {
      out.counts[event.type] = (out.counts[event.type] ?? 0) + 1
      switch (event.type) {
        case 'bossFightStarted':
          startedAt = tick
          out.bossLevel = event.level
          break
        case 'quenched':
          out.quenches += 1
          if (event.perfect) out.perfects += 1
          break
        case 'boilEnded':
          if (event.reason === 'fizzle') out.fizzles += 1
          break
        case 'anvilStruck':
          out.anvils += 1
          break
        case 'hitBlocked':
          out.blocked += 1
          break
        case 'coldBlastEnded':
          if (event.ticks > 0) out.heats.push(view.player.heat)
          break
        case 'bossGroggy':
          out.groggy += 1
          break
        case 'bossPhase':
          out.phaseTwoAt = tick - startedAt
          break
        case 'flaskUsed':
          out.flasksUsed += 1
          break
        case 'attackStruck':
          if (event.hit) struck = event.attack
          break
        case 'bossSlain':
          out.won = true
          over = true
          break
        case 'playerDied':
        case 'bossReset':
          over = true
          break
        case 'commandRejected':
          out.problems.push(`${tick}틱: ${event.command} 명령이 거절됐다`)
      }
    }
    if (struck) out.hurt[struck] = (out.hurt[struck] ?? 0) + 1
    if (view.player.drain === 'coldBlast') cold += 1
    if (view.boss) out.bossHealth01 = view.boss.health01
    if (tick % HASH_INTERVAL_TICKS === 0) out.intervalHashes.push(sim.hash())
  }
  if (out.won) out.bossHealth01 = 0
  out.ticks = startedAt < 0 ? 0 : view.time.tick - startedAt
  out.cold01 = cold / Math.max(out.ticks, 1)
  out.health01 = view.player.health / view.player.healthMax
  out.finalHash = sim.hash()
  out.replay = recorded.exportReplay()
  return out
}
