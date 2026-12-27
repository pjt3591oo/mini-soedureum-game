// 현상범 하나와의 한 판. 의뢰를 맡은 저장으로 28 m 밖에서 걸어가 떼와 함께 싸운다. 시험용 명령은 시작할 자리를 고를 때만 쓴다.
import { BOUNTIES } from '../../src/data/quests.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { distance, TAU } from '../../src/shared/math.ts'
import type { BountyId } from '../../src/shared/quests.ts'
import { STREET_REGION } from '../../src/shared/street.ts'
import type { SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import { streetWorld } from '../../src/sim/street/world.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openWorld } from '../../src/sim/world/land.ts'
import { createBot, HANDS, type HandId } from './bot.ts'
import { deepSave } from './deepRun.ts'
import { withLearned } from './learned.ts'

export interface BountyRunOptions {
  world: GeneratedWorld
  bounty: BountyId
  /** 진행을 정하는 저장. 몸과 장비는 `level`의 것이다 */
  base: SaveData
  level: number
  seed: number
  hand?: HandId
  job?: JobId
}

/** 4분. 이보다 길면 진 것으로 친다 */
const MAX_TICKS = 14_400

export function runBounty(options: BountyRunOptions) {
  const { world, bounty, base, level, seed, hand = 'standard', job = 'job.quencher' } = options
  const { at, region } = BOUNTIES[bounty]
  const { bells, foremen, world: places } = base
  const save: SaveData = {
    ...{ ...deepSave(job, level), runSeed: seed, bells, foremen, world: places },
    quests: {
      cells: [{ no: 0, kind: 'bounty', region, bounty, need: 1, have: 0, taken: true }],
      ...{ next: 1, tickets: 0, spent: 0, finished: 0, caught: [], favors: {} },
    },
  }
  let seen: SimState | undefined
  const sim = createSim({
    ...{ runSeed: seed, world, save },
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
  const step = (commands: Parameters<typeof sim.step>[0] = []): SimEvent[] => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    problems.push(...invariants(state, events))
    return events
  }

  const isStreet = region === STREET_REGION
  if (isStreet) step([{ type: 'debug', op: 'street' }])
  const ground = isStreet ? streetWorld() : openWorld(world, state.land)
  /** 자리가 곧게 보이는 가장 먼 곳 */
  const from = (): Vec2 => {
    for (let away = 28; away >= 14; away -= 2) {
      for (let i = 0; i < 24; i++) {
        const [dx, dz] = [away * Math.cos((i / 24) * TAU), away * Math.sin((i / 24) * TAU)]
        const spot = { x: at.x + dx, z: at.z + dz }
        if (ground.walk.clearanceAt(spot.x, spot.z) < 2) continue
        if (canGo(ground, spot.x, spot.z, -dx * 0.9, -dz * 0.9, 0.5)) return spot
      }
    }
    throw new Error(`다가갈 곳이 없다: ${bounty}`)
  }
  const start = from()
  step([{ type: 'debug', op: 'teleport', ...start }])

  const map = { center: at, near: 1, sight: 14, clearanceAt: ground.walk.clearanceAt }
  const bot = withLearned(createBot({ policy: 'finish', hand: HANDS[hand], seed, map }))
  const { player } = state
  const out = { won: false, ticks: 0, damage: 0, hits: 0, kills: 0 }
  for (; out.ticks < MAX_TICKS && !out.won && player.health > 0; out.ticks++) {
    for (const event of step(bot(sim.view))) {
      if (event.type === 'playerHurt') {
        out.damage += event.damage
        out.hits += 1
      } else if (event.type === 'enemyDied') out.kills += 1
      else if (event.type === 'bountySlain') out.won = true
    }
  }
  const [stand] = state.run?.quests?.stands ?? []
  const chief = stand && state.enemies.get(stand.lead)
  return {
    ...{ ...out, problems, from: distance(start, at), healthMax: player.healthMax },
    ...{ health01: player.health / player.healthMax, flasks: player.flask.charges },
    ready: sim.view.run?.quests?.cells[0]?.stage === 'ready',
    chief01: out.won ? 0 : chief ? chief.health / chief.healthMax : 1,
  }
}
