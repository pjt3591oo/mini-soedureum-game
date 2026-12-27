// 1,024 m 시험용 월드에서 sim의 틱당 시간과 힙이 느는 양을 잰다. 다른 부하가 있으면 값을 믿을 수 없다.
// 실행: node --expose-gc --max-semi-space-size=512 tools/checks/motionMeasure.ts

import { createRng, nextInt } from '../../src/shared/rng.ts'
import type { Command, MoveDir } from '../../src/shared/types.ts'
import { createArenaWorld } from '../../src/sim/arena/world.ts'
import { createSim } from '../../src/sim/sim.ts'
import { generateWorld } from '../../src/sim/world/generate.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { createFullSizeFixture, FIXTURE_TERRAINS } from './worldFixture.ts'

const TICKS = 18_000
const ENEMIES = ['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger'] as const

/** 적 40마리를 데리고 걷고 구르고 휘두른다. 600틱마다 새 자리에서 다시 시작한다 */
function measure(name: string, world: SimWorld) {
  const sim = createSim({ runSeed: 1, world })
  const script = createRng(5)
  const { player } = sim.view
  const { size } = world.walk
  const times: number[] = []
  const flows: number[] = []
  const heap: number[] = []
  const nothing: Command[] = []
  let start = 0
  for (let tick = 0; tick < TICKS; tick++) {
    if (tick % 600 === 0) {
      let [x, z] = [player.x, player.z]
      while (world.land) {
        x = 8 + nextInt(script, size - 16) + 0.5
        z = 8 + nextInt(script, size - 16) + 0.5
        if (world.walk.clearanceAt(x, z) > 4) break
      }
      const commands: Command[] = [{ type: 'debug', op: 'kill' }]
      if (world.land) commands.push({ type: 'debug', op: 'teleport', x, z })
      sim.step(commands)
      for (let i = 0; i < 90; i++) sim.step(nothing)
      sim.applyPaused([{ type: 'revive' }])
      sim.step([
        { type: 'debug', op: 'health', value: 1 },
        ...Array.from(
          { length: 40 },
          (_, i): Command => ({
            ...{ type: 'debug', op: 'spawn', enemy: ENEMIES[i % 3] },
            ...{ x: player.x + ((i % 8) - 3.5) * 2.5, z: player.z + (Math.floor(i / 8) - 2) * 3 },
          }),
        ),
      ])
      sim.drainEvents()
      globalThis.gc?.()
    }
    if (tick % 600 === 1) start = process.memoryUsage().heapUsed
    if (tick % 40 === 0) sim.applyPaused([{ type: 'debug', op: 'health', value: 1 }])
    const moves: Command[] =
      tick % 30 === 0
        ? [
            { type: 'move', dir: nextInt(script, 9) as MoveDir },
            { type: tick % 90 ? 'use' : 'roll' },
          ]
        : nothing
    const from = performance.now()
    sim.step(moves)
    const took = performance.now() - from
    if (sim.view.time.tick % 15 === 1) flows.push(took)
    times.push(took)
    // 598틱 동안 는 힙이다. 신세대가 넉넉해야 사이에 수거되지 않는다
    if (tick % 600 === 599) heap.push((process.memoryUsage().heapUsed - start) / 598)
    if (tick % 60 === 0) sim.drainEvents()
  }
  const at = (list: number[], share: number) =>
    list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) * share)]
  const mean = times.reduce((sum, each) => sum + each, 0) / times.length
  console.log(
    `${name}: 평균 ${mean.toFixed(3)} ms, p50 ${at(times, 0.5).toFixed(3)}, p95 ${at(times, 0.95).toFixed(3)}, p99 ${at(times, 0.99).toFixed(3)}, 최대 ${at(times, 1).toFixed(2)}`,
  )
  console.log(
    `  흐름장을 만드는 틱: p50 ${at(flows, 0.5).toFixed(3)}, p95 ${at(flows, 0.95).toFixed(3)} · 틱당 새 객체 ${at(heap, 0.5).toFixed(0)} B`,
  )
}

measure('전투장', createArenaWorld())
const from = performance.now()
const world = generateWorld(createFullSizeFixture(), { terrains: FIXTURE_TERRAINS })
console.log(`생성 ${(performance.now() - from).toFixed(0)} ms (${world.def.size} m)`)
measure('시험용 월드', world)
