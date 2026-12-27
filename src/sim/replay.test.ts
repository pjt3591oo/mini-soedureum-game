import { describe, expect, test } from 'vitest'
import { WORLD_DEF } from '../data/world/worldDef.ts'
import { createRng, nextInt } from '../shared/rng.ts'
import type { Command, MoveDir } from '../shared/types.ts'
import { createRecordedSim, playReplay, type Replay } from './replay.ts'
import { createSimWorld } from './world/world.ts'

const world = createSimWorld({ def: WORLD_DEF })
const TICKS = 6_000

/** 무작위로 걷고 조준하는 회차를 기록한다. 앞부분에서 한 번 멈춘 채 순간 이동한다 */
function recordRun(maxTicks?: number) {
  const recorded = createRecordedSim({ build: 'test', runSeed: 11, world, maxTicks })
  const script = createRng(99)
  // input이 명령 객체를 다시 쓰는 경우까지 보려고 같은 객체를 고쳐 가며 넣는다
  const move = { type: 'move' as const, dir: 0 as MoveDir }
  const aim = { type: 'aim' as const, x: 0, z: 0 }
  const commands: Command[] = [move, aim]
  for (let tick = 0; tick < TICKS; tick++) {
    if (tick === 100) {
      recorded.sim.applyPaused([{ type: 'debug', op: 'teleport', x: 512, z: 512 }])
    }
    if (tick % 20 === 0) move.dir = nextInt(script, 9) as MoveDir
    aim.x = nextInt(script, 1024 * 32)
    aim.z = nextInt(script, 1024 * 32)
    // 끝의 50틱은 명령 없이 둔다
    recorded.sim.step(tick < TICKS - 50 ? commands : [])
  }
  return recorded
}

const recorded = recordRun()
const replay = recorded.exportReplay()
const copy = () => JSON.parse(JSON.stringify(replay)) as Replay

describe('재생', () => {
  test('같은 기록을 두 번 재생한 해시가 600틱 구간마다 같고, 원래 회차와도 같다', () => {
    const first = playReplay(replay, world)
    const second = playReplay(copy(), world)
    expect(first.intervalHashes).toHaveLength(TICKS / 600)
    expect(new Set(first.intervalHashes).size).toBe(TICKS / 600)
    expect(second.intervalHashes).toEqual(first.intervalHashes)
    expect(second.finalHash).toBe(first.finalHash)
    expect(first.finalHash).toBe(recorded.sim.hash())
  })

  test('시드가 다르면 모든 구간의 해시가 다르다', () => {
    const other = copy()
    other.seeds.run += 1
    const expected = playReplay(replay, world).intervalHashes
    const actual = playReplay(other, world).intervalHashes
    expect(actual.filter((each, i) => each === expected[i])).toEqual([])
  })

  test('이동 명령 하나를 바꾸면 그 구간부터 해시가 달라진다', () => {
    const changed = copy()
    const entry = changed.entries.find(({ tick, cmd }) => tick === 2_000 && cmd.type === 'move')
    if (entry?.cmd.type !== 'move') throw new Error('2,000틱의 이동 명령이 없다')
    entry.cmd.dir = entry.cmd.dir === 2 ? 6 : 2

    const expected = playReplay(replay, world).intervalHashes
    const actual = playReplay(changed, world).intervalHashes
    // 2,000틱은 네 번째 구간(1,801~2,400)에 든다
    expect(actual.map((each, i) => each === expected[i])).toEqual([
      ...[true, true, true],
      ...new Array<boolean>(7).fill(false),
    ])
  })

  test('순서가 어긋난 기록은 조용히 넘어가지 않는다', () => {
    const broken = copy()
    broken.entries.reverse()
    expect(() => playReplay(broken, world)).toThrow('순서')
  })

  test('월드 시드가 다른 기록은 거절한다', () => {
    const other = copy()
    other.seeds.world += 1
    expect(() => playReplay(other, world)).toThrow('월드 시드')
  })
})

test.each<[string, Command, Command]>([
  ['aim의 x', { type: 'aim', x: Math.round(-0.3), z: 100 }, { type: 'aim', x: 0, z: 100 }],
  ['aim의 z', { type: 'aim', x: 100, z: -0 }, { type: 'aim', x: 100, z: 0 }],
  ['move', { type: 'move', dir: -0 as MoveDir }, { type: 'move', dir: 0 }],
])('%s의 -0은 JSON을 거쳐 재생해도 같고 0과도 같다', (_, negative, zero) => {
  const hashOf = (command: Command) => {
    const { sim, exportReplay } = createRecordedSim({ build: 'test', runSeed: 1, world })
    sim.step([command])
    const replayed = playReplay(JSON.parse(JSON.stringify(exportReplay())), world)
    expect(replayed.finalHash).toBe(sim.hash())
    return sim.hash()
  }
  expect(hashOf(negative)).toBe(hashOf(zero))
})

test('기록은 최근 구간만 남기고, 앞이 잘린 기록은 재생을 거절한다', () => {
  const trimmed = recordRun(600).exportReplay()
  expect(trimmed).toMatchObject({ startTick: TICKS - 600, endTick: TICKS })
  expect(trimmed.entries[0]?.tick).toBe(TICKS - 600)
  expect(trimmed.entries).toHaveLength((600 - 50) * 2)
  expect(() => playReplay(trimmed, world)).toThrow('잘린')
})
