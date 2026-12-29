// 못골이나 숲을 끝까지 도는 봇의 기록. Chrome에 넣어 돌리므로 Node의 것을 부르지 않는다(flashPond.ts).
import type { Command, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import type { Replay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { runPond } from '../bots/pondRun.ts'
import { openStage, reload } from '../bots/storyRun.ts'
import type { RecordedId } from './flash.ts'

/** 쓰러진 뒤 결과 화면이 열리기 전까지(app/game.tsx의 DEATH_TICKS보다 짧다) */
const FALL_TICKS = 70

export interface Spot {
  x: number
  z: number
  heat: number
}

/** 숯어미가 쓰러진 뒤로 더 재는 틱. 시체가 무너지고 쐐기가 떨어진다 */
const AFTER_SLAIN = 300

export interface PondRecord {
  id: RecordedId
  seed: number
  replay: Replay
  /** 틱마다 내가 있는 자리와 열기. 화면의 싸움이 기록대로인지 견준다 */
  trail: readonly Spot[]
  events: readonly Pick<SimEvent, 'type' | 'tick'>[]
  /** 재는 장면의 첫 틱 */
  start: number
  /** 셀 수 있는 끝. 쓰러지면 결과 화면이 싸움을 덮으므로 거기까지만 센다 */
  end: number
}

/** 장면의 처음과 끝. 거기에 이르기 전에 쓰러지면 끝이 처음보다 앞선다 */
export function sceneOf(id: RecordedId, events: readonly SimEvent[], endTick: number) {
  if (id === 'pond') return { start: 0, end: endTick }
  const met = events.find(({ type }) => type === 'bossFightStarted')?.tick ?? endTick
  if (id === 'forest') {
    const bell = events.find((each) => each.type === 'bellRung' && each.bell === 'poi.stokeBell')
    return { start: bell?.tick ?? endTick, end: met }
  }
  const slain = events.find(({ type }) => type === 'bossSlain')?.tick ?? endTick
  return { start: met, end: Math.min(slain + AFTER_SLAIN, endTick) }
}

export function recordPonds(ids: readonly RecordedId[], seeds: readonly number[]): PondRecord[] {
  return seeds.flatMap((seed) => {
    let save: SaveData | undefined
    return (['stage.pond', 'stage.charWood'] as const).flatMap((stage) => {
      const wanted = ids.filter((id) => (id === 'pond') === (stage === 'stage.pond'))
      if (stage === 'stage.charWood' && wanted.length === 0) return []
      const world = openStage(stage)
      const run = runPond({ world, seed, save })
      save = reload(run.save)
      const { replay } = run
      const { events, trail } = follow(replay, world)
      const fall = events.find(({ type }) => type === 'playerDied')
      const last = fall ? fall.tick + FALL_TICKS : Number.POSITIVE_INFINITY
      return wanted.map((id) => {
        const { start, end } = sceneOf(id, events, replay.endTick)
        const brief = events.map(({ type, tick }) => ({ type, tick }))
        return { id, seed, replay, trail, events: brief, start, end: Math.min(end, last) }
      })
    })
  })
}

function follow({ seeds, entries, endTick, save }: Replay, world: GeneratedWorld) {
  const sim = createSim({ runSeed: seeds.run, world, ...(save && { save }) })
  const events: SimEvent[] = []
  const trail: Spot[] = []
  let next = 0
  for (let tick = 0; tick < endTick; tick++) {
    const queued: Command[] = []
    for (; entries[next]?.tick === tick; next++) {
      const { [next]: entry } = entries
      if (entry.paused) sim.applyPaused([entry.cmd as MenuCommand])
      else queued.push(entry.cmd)
    }
    sim.step(queued)
    events.push(...sim.drainEvents())
    const { x, z, heat } = sim.view.player
    trail.push({ x, z, heat })
  }
  return { events, trail }
}
