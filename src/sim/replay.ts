// 명령 기록과 재생(06의 5.3절). 같은 빌드, 같은 JS 엔진에서만 같은 결과를 보장한다.
import { HASH_INTERVAL_TICKS, WORLD_SEED } from '../shared/constants.ts'
import type { Command, MenuCommand } from '../shared/types.ts'
import type { SaveData } from './save/schema.ts'
import { createSim, type SavingSim, type SimOptions } from './sim.ts'
import type { SimWorld } from './world/world.ts'

export interface ReplayEntry {
  /** 명령을 넣기 직전의 틱 번호 */
  tick: number
  /** 멈춘 채 처리한 메뉴 명령이다 */
  paused: boolean
  cmd: Command | MenuCommand
}

/** JSON으로 바꿀 수 있는 기록 */
export interface Replay {
  build: string
  /** 회차를 이은 저장. 새 회차면 null이다 */
  save: SaveData | null
  seeds: { world: number; run: number }
  /** 남아 있는 첫 틱. 0보다 크면 앞이 잘린 기록이라 처음부터 재생할 수 없다 */
  startTick: number
  /** 기록을 내보낸 틱. 명령이 없던 마지막 구간까지 재생하려면 필요하다 */
  endTick: number
  entries: ReplayEntry[]
}

export interface RecordOptions {
  build: string
  runSeed: number
  world: SimWorld
  /** 이을 저장. 있으면 회차 시드는 저장의 것이다 */
  save?: SaveData
  /** 최근 몇 틱을 남길지. 기본은 10분 */
  maxTicks?: number
  trace?: SimOptions['trace']
}

export interface RecordedSim {
  sim: SavingSim
  exportReplay(): Replay
}

/** 들어온 명령을 모두 적는 sim을 만든다. 부르는 쪽은 보통 sim과 똑같이 쓴다 */
export function createRecordedSim({
  build,
  runSeed,
  world,
  save,
  maxTicks = 36_000,
  trace,
}: RecordOptions): RecordedSim {
  const kept: SaveData | null = save ? JSON.parse(JSON.stringify(save)) : null
  const inner = createSim({ runSeed, world, trace, ...(kept && { save: kept }) })
  let entries: ReplayEntry[] = []
  /** `entries`에서 이보다 앞은 창을 벗어났다 */
  let head = 0

  const startTick = () => Math.max(0, inner.view.time.tick - maxTicks)

  const record = (commands: readonly (Command | MenuCommand)[], paused: boolean) => {
    const { tick } = inner.view.time
    // 부르는 쪽이 명령 객체를 다시 쓸 수 있으므로 복사한다
    for (const cmd of commands) entries.push({ tick, paused, cmd: { ...cmd } })
  }

  const dropOld = () => {
    const start = startTick()
    while ((entries[head]?.tick ?? start) < start) head += 1
    if (head > entries.length / 2) {
      entries = entries.slice(head)
      head = 0
    }
  }

  return {
    sim: {
      view: inner.view,
      step(commands) {
        record(commands, false)
        inner.step(commands)
        dropOld()
      },
      applyPaused(commands) {
        record(commands, true)
        inner.applyPaused(commands)
      },
      drainEvents: inner.drainEvents,
      hash: inner.hash,
      exportSave: inner.exportSave,
    },
    exportReplay: () => ({
      build,
      save: kept,
      seeds: { world: WORLD_SEED, run: runSeed },
      startTick: startTick(),
      endTick: inner.view.time.tick,
      entries: entries.slice(head).map((entry) => ({ ...entry, cmd: { ...entry.cmd } })),
    }),
  }
}

export interface ReplayResult {
  sim: SavingSim
  /** 600틱마다의 해시. n번째 값은 (n + 1) × 600틱을 마친 상태다 */
  intervalHashes: number[]
  finalHash: number
}

/** 기록을 처음부터 끝까지 재생한다 */
export function playReplay(replay: Replay, world: SimWorld): ReplayResult {
  if (replay.startTick !== 0) {
    throw new Error(`앞이 잘린 기록이다(${replay.startTick}틱부터). 처음부터 재생할 수 없다`)
  }
  if (replay.seeds.world !== WORLD_SEED) {
    throw new Error(`월드 시드가 다른 기록이다: ${replay.seeds.world} (지금 ${WORLD_SEED})`)
  }
  const { save } = replay
  const sim = createSim({ runSeed: replay.seeds.run, world, ...(save && { save }) })
  const intervalHashes: number[] = []
  const { entries, endTick } = replay
  let next = 0

  // 멈춘 명령은 언제나 같은 번호의 틱 명령보다 먼저 들어왔다
  const takeEntries = (tick: number, paused: boolean) => {
    const commands: (Command | MenuCommand)[] = []
    for (let entry = entries[next]; entry; entry = entries[next]) {
      if (entry.tick !== tick || entry.paused !== paused) break
      commands.push(entry.cmd)
      next += 1
    }
    return commands
  }

  for (let tick = 0; tick < endTick; tick++) {
    sim.applyPaused(takeEntries(tick, true) as MenuCommand[])
    sim.step(takeEntries(tick, false))
    if ((tick + 1) % HASH_INTERVAL_TICKS === 0) intervalHashes.push(sim.hash())
  }
  sim.applyPaused(takeEntries(endTick, true) as MenuCommand[])
  if (next !== entries.length) {
    throw new Error(`기록의 순서가 어긋났다: ${next}번째 명령(${entries[next]?.tick}틱)`)
  }
  return { sim, intervalHashes, finalHash: sim.hash() }
}
