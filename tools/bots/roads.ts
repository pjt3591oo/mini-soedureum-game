// 긴 실행을 시드마다 돌리고 재생까지 견준다. 실행: node tools/bots/roads.ts [시드 수] [틱] [320|1024]
import { playReplay } from '../../src/sim/replay.ts'
import { generateWorld } from '../../src/sim/world/generate.ts'
import {
  createFullSizeFixture,
  createPackFixture,
  FIXTURE_TERRAINS,
} from '../checks/worldFixture.ts'
import { runRoads } from './roadRun.ts'

const [seeds = 4, ticks = 54_000, size = 320] = process.argv.slice(2).map(Number)
const layout = size === 1024 ? createFullSizeFixture() : createPackFixture()
const world = generateWorld(layout, { terrains: FIXTURE_TERRAINS })
let failed = false
console.log(`${size} m, 무리 ${world.spawns.length}, ${ticks}틱`)
for (let seed = 1; seed <= seeds; seed++) {
  const run = runRoads({ world, seed, ticks, sturdy: seed % 2 === 0 })
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  const same =
    again.finalHash === run.finalHash && again.intervalHashes.join() === run.intervalHashes.join()
  if (!same || run.problems.length > 0) failed = true
  const times = run.times.toSorted()
  const at = (share: number) => times[Math.floor((times.length - 1) * share)].toFixed(3)
  const mean = times.reduce((sum, each) => sum + each, 0) / times.length
  const { replay: _, times: __, intervalHashes: ___, problems, ...rest } = run
  console.log(`시드 ${seed}: 재생 ${same ? '같다' : '다르다'}, 문제 ${problems.length}`)
  for (const each of problems) console.log(`  ${each}`)
  console.log(`  ${JSON.stringify(rest)}`)
  console.log(
    `  틱당 평균 ${mean.toFixed(3)} ms, p50 ${at(0.5)}, p95 ${at(0.95)}, p99 ${at(0.99)}, 최대 ${at(1)}`,
  )
}
process.exitCode = failed ? 1 : 0
