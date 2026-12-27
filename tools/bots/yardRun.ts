// 숯어미전 한 판. 어귀 밖에서 걸어 들어가 꺾거나 쓰러질 때까지다. 디버그 명령은 쓰지 않는다.
import { HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import type { HeadId } from '../../src/shared/ids.ts'
import type { DeepReadonly } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { HANDS, type HandId } from './bot.ts'
import { createYardBot, type YardPlan } from './yardBot.ts'
import { YARD } from './yardWorld.ts'

/** 10분. 이보다 길면 진 것으로 친다 */
const MAX_TICKS = 36_000

export interface YardRunOptions {
  world: GeneratedWorld
  seed: number
  hand: HandId
  head: HeadId
  plan: YardPlan
  /** 03의 11절의 첫째 시점은 플레이어 4, 도편수 5다 */
  level?: number
}

export interface YardRunResult {
  won: boolean
  /** 싸움이 시작된 뒤의 틱 */
  ticks: number
  problems: string[]
  health01: number
  flasksUsed: number
  bossHealth01: number
  bossLevel: number
  /** 담금의 수와, 재바람 사이마다의 담금. 끝난 사이만 센다 */
  quenches: number
  perfects: number
  between: number[]
  groggy: number
  winds: number
  /** 재바람이 꺼뜨린 열기(0.1 단위) */
  blown: number[]
  mothsKilled: number
  mothsTouched: number
  phaseTwoAt: number | null
  hurt: Record<string, number>
  counts: Record<string, number>
  replay: Replay
  intervalHashes: number[]
  finalHash: number
}

/** 03의 11절이 놓은 몸. 아이템 레벨은 플레이어보다 하나 아래이고 피해 접사가 4%다 */
export function yardSave(seed: number, head: HeadId, level: number): SaveData {
  const save = createNewSave(seed)
  const itemLevel = Math.max(level - 1, 1)
  const plain = { tier: 'blackIron', itemLevel, affixes: [] } as const
  return {
    ...save,
    level,
    equipped: {
      'slot.head': {
        ...{ slot: 'slot.head', head, tier: 'redCopper', itemLevel },
        affixes: [{ id: 'affix.damage', value: 4 }],
      },
      'slot.apron': { ...plain, slot: 'slot.apron', affixes: [] },
      'slot.tongGloves': { ...plain, slot: 'slot.tongGloves', affixes: [] },
    },
    skills: {
      owned: ['skill.bellowsBreath', 'skill.ringIron'],
      slots: ['skill.ringIron', 'skill.bellowsBreath', null],
    },
    rattles: { owned: ['rattle.downbeat'], worn: ['rattle.downbeat', null, null] },
    tutorial: { seen: ['hint.boil'], boilUnlocked: true },
  }
}

export function runYard(options: YardRunOptions): YardRunResult {
  const { world, seed, hand, head, plan, level = 4 } = options
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'yard', runSeed: hash(seed, 'run'), world, maxTicks: 10_000_000 },
    save: yardSave(hash(seed, 'run'), head, level),
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { view } = sim
  const invariants = createInvariants(world)
  const bot = createYardBot({
    ...{ hand: HANDS[hand], plan, seed: hash(seed, 'bot'), center: YARD.center },
  })
  const out: YardRunResult = {
    ...{ won: false, ticks: 0, problems: [], health01: 0, flasksUsed: 0, bossHealth01: 1 },
    ...{ bossLevel: 0, quenches: 0, perfects: 0, between: [], groggy: 0, winds: 0, blown: [] },
    ...{ mothsKilled: 0, mothsTouched: 0, phaseTwoAt: null, hurt: {}, counts: {} },
    ...{ replay: recorded.exportReplay(), intervalHashes: [], finalHash: 0 },
  }
  let startedAt = -1
  let since = 0
  let over = false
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
          since += 1
          break
        case 'ashWindBlown':
          // 첫 사이는 싸움의 시작부터 600틱이라 길다. 재바람 사이만 본다
          if (out.winds > 0) out.between.push(since)
          out.winds += 1
          since = 0
          break
        case 'heatBlownOut':
          out.blown.push(event.heat)
          break
        case 'bossGroggy':
          out.groggy += 1
          break
        case 'bossPhase':
          out.phaseTwoAt = tick - startedAt
          break
        case 'mothKilled':
          out.mothsKilled += 1
          break
        case 'mothTouched':
          out.mothsTouched += 1
          break
        case 'flaskUsed':
          out.flasksUsed += 1
          break
        case 'attackStruck':
          if (event.hit) struck = event.attack
          break
        case 'playerHurt':
          struck ||= 'attack'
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
