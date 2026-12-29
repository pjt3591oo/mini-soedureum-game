// 굴의 보스 한 판. 굴에서처럼 몸을 바로 세우고 싸운다. 불변식과 맞은 공격을 함께 센다.
import type { DeepBossId } from '../../src/shared/ids.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import type { StageId } from '../../src/shared/stages.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { raiseDeepBoss } from '../../src/sim/ai/foreman.ts'
import { createContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { jobPart, type SaveData, withJobSkill } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { HANDS, type HandId } from './bot.ts'
import { DEEP_YARD } from './deepWorld.ts'
import { createKeeperBot } from './keeperBot.ts'
import { withLearned } from './learned.ts'
import { stageSave } from './stageSave.ts'
import { yardSave } from './yardRun.ts'

/** `stage`는 싸우는 땅이다. 굴의 보스는 저를 끝 보스로 둔 스테이지에서는 굴 밖에도 서므로 능선에 둔다 */
export const deepSave = (
  job: JobId,
  level: number,
  stage: StageId = 'stage.coldRidge',
): SaveData => {
  const body = yardSave(1, 'head.pick', level)
  return withJobSkill({ ...stageSave(stage, { body }), ...jobPart(job) })
}

/** 상태를 손에 쥔 채 도는 판. `raise`가 보스를 세운다 */
export function openDeep(world: GeneratedWorld, save: SaveData = deepSave('job.quencher', 8)) {
  let seen: SimState | undefined
  const sim = createSim({
    ...{ runSeed: save.runSeed, world, save },
    trace: (now) => {
      seen = now as SimState
    },
  })
  sim.step([])
  sim.drainEvents()
  if (!seen) throw new Error('상태를 받지 못했다')
  const state: SimState = seen
  const invariants = createInvariants(world)
  const problems: string[] = []
  const step = (commands: Parameters<typeof sim.step>[0] = []): readonly SimEvent[] => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    problems.push(...invariants(state, events))
    return events
  }
  const ctx = createContext(state, world, () => {})
  const { player } = state
  const { center, poi } = DEEP_YARD
  return {
    ...{ sim, state, player, problems, step, ctx },
    raise(boss: DeepBossId, level = 8) {
      player.x = center.x
      player.z = center.z + 7
      if (!raiseDeepBoss(ctx, boss, { ...center, poi, level })) throw new Error('세우지 못했다')
      const { target } = state.boss ?? {}
      const enemy = target && state.enemies.get(target)
      if (!enemy) throw new Error('몸이 없다')
      return enemy
    },
  }
}

export interface DeepRunOptions {
  world: GeneratedWorld
  boss: DeepBossId
  job: JobId
  seed: number
  hand?: HandId
  level?: number
}

/** 5분. 이보다 길면 진 것으로 친다 */
const MAX_TICKS = 18_000

export function runDeep({ world, boss, job, seed, hand = 'standard', level = 8 }: DeepRunOptions) {
  const save = { ...deepSave(job, level), runSeed: seed }
  const it = openDeep(world, save)
  it.raise(boss, level)
  const bot = withLearned(
    createKeeperBot({ hand: HANDS[hand], plan: 'often', seed, center: DEEP_YARD.center, boss }),
  )
  const hurt: Record<string, number> = {}
  const counts: Record<string, number> = {}
  let won = false
  let ticks = 0
  for (; ticks < MAX_TICKS && !won && it.player.health > 0; ticks++) {
    for (const event of it.step(bot(it.sim.view))) {
      counts[event.type] = (counts[event.type] ?? 0) + 1
      if (event.type === 'attackStruck' && event.hit) {
        hurt[event.attack] = (hurt[event.attack] ?? 0) + 1
      }
      if (event.type === 'bossSlain') won = true
    }
  }
  const { view } = it.sim
  return {
    ...{ won, ticks, hurt, counts, problems: it.problems },
    ...{ health01: view.player.health / view.player.healthMax, flasks: view.player.flask.charges },
    bossHealth01: won ? 0 : (view.boss?.health01 ?? 1),
  }
}
