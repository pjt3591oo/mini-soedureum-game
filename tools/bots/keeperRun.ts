// 솥지기전 한 판. 어귀 밖에서 걸어 들어가 꺾거나 쓰러질 때까지다. 디버그 명령은 쓰지 않는다.
import { HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import type { HeadId } from '../../src/shared/ids.ts'
import type { DeepReadonly } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { HANDS, type HandId } from './bot.ts'
import { createKeeperBot } from './keeperBot.ts'
import { KEEPER_YARD } from './keeperWorld.ts'
import type { YardPlan } from './yardBot.ts'
import { yardSave } from './yardRun.ts'

/** 10분. 이보다 길면 진 것으로 친다 */
const MAX_TICKS = 36_000

export interface KeeperRunOptions {
  world: GeneratedWorld
  seed: number
  hand: HandId
  head: HeadId
  plan: YardPlan
  /** 03의 11절의 첫째 시점은 플레이어 4, 도편수 5다 */
  level?: number
}

export interface KeeperRunResult {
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
  /** 불이 붙은 기름 자리, 장판(내 불고랑과 불웅덩이까지)이 솥지기를 때린 수, 불이 나를 태운 수 */
  lit: number
  fieldHits: number
  burns: number
  phaseTwoAt: number | null
  hurt: Record<string, number>
  counts: Record<string, number>
  replay: Replay
  intervalHashes: number[]
  finalHash: number
}

export function runKeeper(options: KeeperRunOptions): KeeperRunResult {
  const { world, seed, hand, head, plan, level = 4 } = options
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'keeper', runSeed: hash(seed, 'run'), world, maxTicks: 10_000_000 },
    save: yardSave(hash(seed, 'run'), head, level),
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { view } = sim
  const invariants = createInvariants(world)
  const bot = createKeeperBot({
    ...{ hand: HANDS[hand], plan, seed: hash(seed, 'bot'), center: KEEPER_YARD.center },
  })
  const out: KeeperRunResult = {
    ...{ won: false, ticks: 0, problems: [], health01: 0, flasksUsed: 0, bossHealth01: 1 },
    ...{ bossLevel: 0, quenches: 0, perfects: 0, groggy: 0, lit: 0, fieldHits: 0, burns: 0 },
    ...{ phaseTwoAt: null, hurt: {}, counts: {} },
    ...{ replay: recorded.exportReplay(), intervalHashes: [], finalHash: 0 },
  }
  let startedAt = -1
  let over = false
  while (!over && view.time.tick < MAX_TICKS) {
    sim.step(bot(view))
    const { tick } = view.time
    const events = sim.drainEvents()
    if (seen) for (const each of invariants(seen, events)) out.problems.push(each)
    let struck = ''
    let hurts = 0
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
        case 'oilLit':
          out.lit += 1
          break
        case 'hitLanded':
          if (event.source === 'field') out.fieldHits += 1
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
        case 'playerHurt':
          hurts += 1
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
    // 한 틱에 공격은 하나만 다치게 한다. 나머지는 불이다
    out.burns += Math.max(hurts - Number(struck !== ''), 0)
    if (struck) out.hurt[struck] = (out.hurt[struck] ?? 0) + 1
    if (view.boss) out.bossHealth01 = view.boss.health01
    if (tick % HASH_INTERVAL_TICKS === 0) out.intervalHashes.push(sim.hash())
  }
  if (out.won) out.bossHealth01 = 0
  out.ticks = startedAt < 0 ? 0 : view.time.tick - startedAt
  out.health01 = view.player.health / view.player.healthMax
  out.finalHash = sim.hash()
  out.replay = recorded.exportReplay()
  return out
}
