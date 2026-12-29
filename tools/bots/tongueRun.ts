// 종의 혀와의 한 판. 어귀 밖에서 걸어 들어가 엔딩이 끝나거나 쓰러질 때까지다. 디버그 명령은 쓰지 않는다.
import { HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import type { HeadId } from '../../src/shared/ids.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import type { Command, DeepReadonly } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { HANDS, type HandId } from './bot.ts'
import { createTongueBot } from './tongueBot.ts'
import { TONGUE_YARD } from './tongueWorld.ts'
import type { YardPlan } from './yardBot.ts'
import { yardSave } from './yardRun.ts'

const LOGGED: ReadonlySet<string> = new Set([
  ...['bossFightStarted', 'bossPhase', 'playerDied', 'bellPlateFilled', 'bossReset'],
])

export interface TongueRunOptions {
  world: GeneratedWorld
  seed: number
  hand: HandId
  head: HeadId
  plan: YardPlan
  /** 쓰러져도 일어나 다시 싸우는 수. 막 단위로 되살아난다 */
  tries?: number
  maxTicks?: number
}

export interface TongueRunResult {
  won: boolean
  falls: number
  /** 싸움이 열리고, 막이 바뀌고, 쓰러지고, 종판이 찬 때(초) */
  log: string[]
  /** 이긴 판의 1막과 2막의 틱. 끝내지 못했으면 null이다 */
  actOne: number | null
  actTwo: number | null
  problems: string[]
  health01: number
  flasksUsed: number
  bossHealth01: number
  bell01: number
  hurt: Record<string, number>
  counts: Record<string, number>
  replay: Replay
  intervalHashes: number[]
  finalHash: number
}

/** 레벨 10까지 권하는 대로 나눈 능력치. 레벨마다 완력 1, 맷집 1이고 나머지 한 점은 셋이 돌아간다 */
const SUGGESTED = {
  ...{ 'attribute.might': 9, 'attribute.grit': 9 },
  ...{ 'attribute.deft': 3, 'attribute.ember': 3, 'attribute.quenching': 3 },
} as const

/** 03의 11절이 놓은 몸. 도편수 셋을 꺾고 쐐기 셋을 박았고 곁종 하나를 울렸다 */
export function tongueSave(seed: number, head: HeadId = 'head.pick'): SaveData {
  const save = yardSave(seed, head, 10)
  const rung = ['poi.stepBell']
  return {
    ...save,
    foremen: {
      beaten: ['boss.cauldronKeeper', 'boss.charMother', 'boss.greatBellows'],
      wedgesDriven: 3,
    },
    bells: { rung, lastTouched: null },
    growth: {
      ...{ attributes: SUGGESTED, ranks: {}, branches: {}, passives: {}, worn: {} },
      ...{ stash: [], goods: {}, quick: [], slot3: null, marks: [] },
    },
    world: { ...save.world, found: [...rung], done: [...rung] },
    ringerDown: true,
    stage: { now: 'stage.greatFoundry', cleared: STAGE_IDS.slice(0, -1), away: {} },
  } as SaveData
}

export function runTongue(options: TongueRunOptions): TongueRunResult {
  const { world, seed, hand, head, plan, tries = 1, maxTicks = 36_000 } = options
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'tongue', runSeed: hash(seed, 'run'), world, maxTicks: 10_000_000 },
    save: tongueSave(hash(seed, 'run'), head),
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { view } = sim
  const invariants = createInvariants(world)
  const { center, plates } = TONGUE_YARD
  const bot = createTongueBot({
    ...{ hand: HANDS[hand], plan, seed: hash(seed, 'bot'), center, plates },
  })
  const out: TongueRunResult = {
    ...{ won: false, falls: 0, actOne: null, actTwo: null, problems: [], health01: 0 },
    ...{ log: [], flasksUsed: 0, bossHealth01: 1, bell01: 0, hurt: {}, counts: {} },
    ...{ replay: recorded.exportReplay(), intervalHashes: [], finalHash: 0 },
  }
  let startedAt = 0
  let over = false
  const commandsOf = (): Command[] => {
    const step = view.ending?.step
    if (step === 'quench' || step === 'strike') return [{ type: 'endingInput', step }]
    if (step) return []
    return view.player.motion === 'dead' ? [{ type: 'revive' }] : bot(view)
  }
  while (!over && view.time.tick < maxTicks) {
    sim.step(commandsOf())
    const { tick } = view.time
    const events = sim.drainEvents()
    if (seen) for (const each of invariants(seen, events)) out.problems.push(each)
    let struck = ''
    for (const event of events) {
      if (LOGGED.has(event.type)) out.log.push(`${event.type}@${Math.round(tick / 60)}`)
      out.counts[event.type] = (out.counts[event.type] ?? 0) + 1
      switch (event.type) {
        case 'bossFightStarted':
          startedAt = tick
          break
        case 'bossPhase':
          if (tick > startedAt) out.actOne = tick - startedAt
          startedAt = tick
          break
        case 'flaskUsed':
          out.flasksUsed += 1
          break
        case 'pendulumSwung':
          break
        case 'attackStruck':
          if (event.hit && event.attack === 'attack.tongueSlam') struck = event.attack
          break
        case 'playerHurt':
          struck ||= view.boss?.tongue?.stage === 'sweep' ? 'attack.pendulum' : 'other'
          break
        case 'playerDied':
          out.falls += 1
          over = out.falls >= tries
          break
        case 'endingStep':
          if (event.step === 'quench') out.actTwo = tick - startedAt
          if (event.step === 'done') {
            out.won = true
            over = true
          }
          break
        case 'commandRejected':
          out.problems.push(`${tick}틱: ${event.command} 명령이 거절됐다`)
      }
    }
    if (struck) out.hurt[struck] = (out.hurt[struck] ?? 0) + 1
    if (view.boss) {
      out.bossHealth01 = view.boss.phase === 0 ? view.boss.health01 : 0
      out.bell01 = view.boss.bellHeat01
    }
    if (tick % HASH_INTERVAL_TICKS === 0) out.intervalHashes.push(sim.hash())
  }
  out.health01 = view.player.health / view.player.healthMax
  out.finalHash = sim.hash()
  out.replay = recorded.exportReplay()
  return out
}
