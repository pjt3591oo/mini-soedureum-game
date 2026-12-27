import { describe, expect, test } from 'vitest'
import { WORLD_DEF } from '../data/world/worldDef.ts'
import type { Command, MenuCommand } from '../shared/types.ts'
import { createSim } from '../sim/sim.ts'
import { createSimWorld } from '../sim/world/world.ts'
import { createLoop } from './loop.ts'

const TICK_MS = 1000 / 60

function setup() {
  const sim = createSim({ runSeed: 1, world: createSimWorld({ def: WORLD_DEF }) })
  const log = {
    collected: 0,
    stepsWithInput: 0,
    alphas: [] as number[],
    eventCounts: [] as number[],
    gaps: [] as number[],
    menu: [] as MenuCommand[],
    isHeld: false,
  }
  /** 순간 입력처럼 한 번만 내주는 명령 */
  let queued: Command[] = []
  const loop = createLoop({
    sim,
    input: {
      collect: () => {
        log.collected += 1
      },
      takeForTick: () => {
        const commands = queued
        queued = []
        if (commands.length > 0) log.stepsWithInput += 1
        return commands
      },
    },
    takeMenuCommands: () => log.menu.splice(0),
    isHeld: () => log.isHeld,
    consume: (_, events) => log.eventCounts.push(events.length),
    draw: (_, alpha) => log.alphas.push(alpha),
    onFrameGap: (elapsed) => {
      log.gaps.push(elapsed)
      loop.pause()
    },
  })
  const press = (command: Command) => queued.push(command)
  return { sim, log, loop, press, tick: () => sim.view.time.tick }
}

describe('고정 스텝', () => {
  test.each([30, 60, 120, 144])('%i Hz 화면에서 1초에 60틱쯤 돈다', (hz) => {
    const { loop, tick } = setup()
    loop.resume()
    for (let frame = 0; frame <= hz; frame++) loop.frame((frame * 1000) / hz)
    // 나눗셈의 끝자리 때문에 마지막 틱 하나는 다음 프레임으로 넘어갈 수 있다
    expect(Math.abs(tick() - 60)).toBeLessThanOrEqual(1)
  })

  test('남은 시간을 alpha로 넘긴다', () => {
    const { loop, log, tick } = setup()
    loop.resume()
    loop.frame(0)
    loop.frame(TICK_MS * 2.25)
    expect(tick()).toBe(2)
    expect(log.alphas.at(-1)).toBeCloseTo(0.25, 9)
  })

  test('한 프레임에 5틱까지만 따라잡고 넘친 시간은 버린다', () => {
    const { loop, log, tick } = setup()
    loop.resume()
    loop.frame(0)
    loop.frame(200)
    expect(tick()).toBe(5)
    // 상한이 5틱보다 조금이라도 크면 남은 몫이 여기 나온다
    expect(log.alphas.at(-1)).toBe(0)
    loop.frame(200 + TICK_MS * 0.5)
    expect(tick()).toBe(5)
  })

  test('한 프레임에 여러 틱이 돌아도 순간 입력은 첫 틱에만 싣는다', () => {
    const { loop, log, press } = setup()
    loop.resume()
    loop.frame(0)
    press({ type: 'move', dir: 1 })
    loop.frame(TICK_MS * 3.5)
    expect(log.stepsWithInput).toBe(1)
  })

  test('250 ms를 넘은 프레임은 sim을 돌리지도 그리지도 않는다', () => {
    const { loop, log, tick } = setup()
    loop.resume()
    loop.frame(0)
    loop.frame(250)
    expect(log.gaps).toEqual([])
    const drawn = log.alphas.length
    loop.frame(501)
    expect(log.gaps).toEqual([251])
    expect(tick()).toBe(5)
    expect(log.alphas).toHaveLength(drawn)
    expect(loop.running).toBe(false)
  })
})

describe('멈춤', () => {
  test('틱이 멈추고 메뉴 명령만 처리하며, alpha는 마지막 값을 유지한다', () => {
    const { loop, log, sim, tick } = setup()
    loop.resume()
    loop.frame(0)
    loop.frame(TICK_MS * 1.5)
    loop.pause()
    log.menu.push({ type: 'debug', op: 'teleport', x: 500, z: 500 })
    loop.frame(TICK_MS * 3)
    expect(tick()).toBe(1)
    expect(sim.view.player.x).toBe(500)
    expect(log.alphas.at(-1)).toBeCloseTo(0.5, 9)
  })

  test('이어 하면 멈춘 동안의 시간을 따라잡지 않는다', () => {
    const { loop, tick } = setup()
    loop.resume()
    loop.frame(0)
    loop.frame(TICK_MS * 1.9)
    loop.pause()
    for (let i = 1; i <= 100; i++) loop.frame(TICK_MS * (1.9 + i))
    loop.resume()
    loop.frame(TICK_MS * 102.4)
    expect(tick()).toBe(1)
  })

  test('advance는 정한 만큼만 진행하고 마지막 상태를 한 번 그린다', () => {
    const { loop, log, tick } = setup()
    loop.advance(3)
    expect(tick()).toBe(3)
    expect(log.alphas).toEqual([1])
    loop.resume()
    expect(() => loop.advance(1)).toThrow()
  })
})

test('이벤트는 프레임마다 한 번 비워서 넘긴다', () => {
  const { loop, log, press } = setup()
  loop.resume()
  loop.frame(0)
  press({ type: 'aim', x: 0.5, z: 0 })
  loop.frame(TICK_MS * 1.5)
  loop.frame(TICK_MS * 1.6)
  expect(log.eventCounts).toEqual([0, 1, 0])
  expect(log.collected).toBe(3)
})

test('월드가 준비되지 않으면 틱을 멈추고 화면은 계속 그린다. 풀려도 밀린 시간을 몰아서 돌지 않는다', () => {
  const { loop, log, tick } = setup()
  loop.resume()
  let now = 0
  const run = (frames: number) => {
    for (let i = 0; i < frames; i++) {
      now += TICK_MS + 0.001
      loop.frame(now)
    }
  }
  run(30)
  const before = tick()
  expect(before).toBeGreaterThan(20)
  log.isHeld = true
  const drawn = log.alphas.length
  run(60)
  expect(tick()).toBe(before)
  expect(log.alphas.length - drawn).toBe(60)
  log.isHeld = false
  run(2)
  expect(tick() - before).toBeLessThanOrEqual(2)
  run(30)
  expect(tick() - before).toBeGreaterThan(25)
})
