import { describe, expect, test } from 'vitest'
import { PLAYER_SPEED } from '../data/player.ts'
import { WORLD_DEF } from '../data/world/worldDef.ts'
import type { Command, MoveDir } from '../shared/types.ts'
import { createSim } from './sim.ts'
import { createState } from './state.ts'
import { advanceClocks } from './systems/advanceClocks.ts'
import { createSimWorld } from './world/world.ts'

const world = createSimWorld({ def: WORLD_DEF })
const { start } = WORLD_DEF
const D = Math.SQRT1_2

function run(commands: readonly Command[], ticks: number) {
  const sim = createSim({ runSeed: 1, world })
  sim.step(commands)
  for (let i = 1; i < ticks; i++) sim.step([])
  return sim
}

describe('걷기', () => {
  // 01의 4.2절 표. 화면 위(W)가 북동이고 시계 방향으로 돈다
  test.each<[MoveDir, string, number, number]>([
    [1, 'W', D, -D],
    [2, 'W+D', 1, 0],
    [3, 'D', D, D],
    [4, 'S+D', 0, 1],
    [5, 'S', -D, D],
    [6, 'S+A', -1, 0],
    [7, 'A', -D, -D],
    [8, 'W+A', 0, -1],
  ])('방향 %i(%s)로 1초에 6.8 m를 간다', (dir, _, x, z) => {
    const { player } = run([{ type: 'move', dir }], 60).view
    expect(player.x - start.x).toBeCloseTo(x * PLAYER_SPEED, 9)
    expect(player.z - start.z).toBeCloseTo(z * PLAYER_SPEED, 9)
    expect(player.motion).toBe('run')
  })

  test('0을 받으면 멈추고 동작 시계를 새로 센다', () => {
    const sim = run([{ type: 'move', dir: 2 }], 10)
    expect(sim.view.player.motionTick).toBe(9)
    const { x } = sim.view.player
    sim.step([{ type: 'move', dir: 0 }])
    expect(sim.view.player).toMatchObject({ x, motion: 'idle', motionTick: 0 })
  })

  test('월드 가장자리 30 m를 넘지 못한다', () => {
    const { player } = run([{ type: 'move', dir: 4 }], 3_000).view
    expect(player).toMatchObject({ x: start.x, z: 994 })
  })

  test('직전 위치를 남겨 화면이 보간할 수 있다', () => {
    const { player } = run([{ type: 'move', dir: 2 }], 2).view
    expect(player.x - player.px).toBeCloseTo(PLAYER_SPEED / 60, 9)
  })
})

describe('명령', () => {
  test('조준점 쪽을 본다. 남쪽이 +90도다', () => {
    const aim: Command = { type: 'aim', x: start.x * 32, z: (start.z + 5) * 32 }
    expect(run([aim], 1).view.player.facing).toBeCloseTo(Math.PI / 2, 12)
  })

  test('멈춘 채 순간 이동하면 틱이 그대로고 직전 위치도 옮겨진다', () => {
    const sim = run([{ type: 'move', dir: 2 }], 5)
    sim.applyPaused([{ type: 'debug', op: 'teleport', x: 500, z: 600 }])
    expect(sim.view.time.tick).toBe(5)
    expect(sim.view.player).toMatchObject({ x: 500, z: 600, px: 500, pz: 600 })
  })

  test('잘못된 명령은 상태를 바꾸지 않고 까닭을 이벤트로 낸다', () => {
    const sim = createSim({ runSeed: 1, world })
    const before = sim.hash()
    const bad = [
      { type: 'move', dir: 9 },
      { type: 'aim', x: 0.5, z: 0 },
      { type: 'debug', op: 'teleport', x: Number.NaN, z: 0 },
      { type: 'fly' },
    ] as unknown as Parameters<typeof sim.applyPaused>[0]
    sim.applyPaused(bad)
    expect(sim.hash()).toBe(before)
    expect(sim.drainEvents()).toEqual([
      { type: 'commandRejected', tick: 0, command: 'move', reason: 'invalid' },
      { type: 'commandRejected', tick: 0, command: 'aim', reason: 'invalid' },
      { type: 'commandRejected', tick: 0, command: 'debug', reason: 'invalid' },
      { type: 'commandRejected', tick: 0, command: 'fly', reason: 'unknown' },
    ])
    expect(sim.drainEvents()).toEqual([])
  })
})

describe('시계', () => {
  test('슬로모 24틱 동안 세계 틱은 3틱에 한 번씩 8번 돈다', () => {
    const state = createState(1, world)
    state.slowmoLeft = 24
    const ages: number[] = []
    let worldTicks = 0
    for (let i = 0; i < 24; i++) {
      advanceClocks(state)
      ages.push(state.slowmoPhase)
      expect(state.worldTickSpan).toBe(3)
      if (state.worldTicks) worldTicks += 1
    }
    expect(worldTicks).toBe(8)
    expect(ages.slice(0, 6)).toEqual([0, 1, 2, 0, 1, 2])
    advanceClocks(state)
    expect(state).toMatchObject({ tick: 25, worldTicks: true, worldTickSpan: 1, slowmoPhase: 0 })
  })

  test('슬로모 중에 다시 채우면 위상을 잇는다', () => {
    const state = createState(1, world)
    state.slowmoLeft = 24
    advanceClocks(state)
    state.slowmoLeft = 24
    advanceClocks(state)
    expect(state.slowmoPhase).toBe(1)
  })

  test('히트스톱은 넣은 틱 수만큼만 멈춘다', () => {
    const state = createState(1, world)
    state.player.freezeTicks = 3
    const frozen = Array.from({ length: 5 }, () => {
      advanceClocks(state)
      return state.player.frozen
    })
    expect(frozen).toEqual([true, true, true, false, false])
  })
})
