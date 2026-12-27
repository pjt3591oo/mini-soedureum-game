// 굴과 들판의 사건을 보는 시험의 회차. 틱마다 불변식을 보고 사건을 모은다.
import type { Command, DeepReadonly, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'

export const goTo = ({ x, z }: Vec2): Command => ({ type: 'debug', op: 'teleport', x, z })
export const HEAL: Command = { type: 'debug', op: 'health', value: 1 }
export const KILL: Command = { type: 'debug', op: 'kill' }

/** 쓰고 다시 읽은 저장. 고칠 것이 있으면 던진다 */
export function reload(save: SaveData): SaveData {
  const { text, repairs } = encodeSave(save)
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  if (repairs.length + read.repairs.length > 0) throw new Error(`${repairs} ${read.repairs}`)
  return read.save
}

/** 못골을 끝내고 숯막 숲에 들 수 있는 이야기의 저장 */
export function storySave(): SaveData {
  const save = createNewSave(11)
  save.level = 6
  save.bells = { rung: ['poi.gateBell', 'poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.gateBell', 'poi.sluiceBell']
  save.world.done = ['poi.gateBell', 'poi.sluiceBell']
  save.world.coldGateOpen = true
  save.tutorial.boilUnlocked = true
  return reload(save)
}

export function play(world: SimWorld, save: SaveData) {
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'deep', runSeed: 7, world, save },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const broken: string[] = []
  const events: SimEvent[] = []
  const drain = () => {
    const out = [...sim.drainEvents()]
    events.push(...out)
    return out
  }
  const step = (commands: Command[] = [], ticks = 1) => {
    const all: SimEvent[] = []
    for (let i = 0; i < ticks; i++) {
      sim.step(i === 0 ? commands : [])
      const out = drain()
      all.push(...out)
      if (seen) broken.push(...invariants(seen, out))
    }
    return all
  }
  step()
  const menu = (...commands: Parameters<typeof sim.applyPaused>[0]) => {
    sim.applyPaused(commands)
    return drain()
  }
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
  /** 시험에서만 상태를 고친다 */
  const state = () => seen as unknown as SimState
  return { ...recorded, sim, run, player, step, menu, state, broken, events }
}
export type Play = ReturnType<typeof play>
