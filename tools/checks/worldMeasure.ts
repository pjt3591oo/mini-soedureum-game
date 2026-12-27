// 문서의 월드 크기(1,024 m)로 생성 시간과 메모리를 잰다. 배치는 시험용 월드를 늘린 것이다.
// `node --expose-gc tools/checks/worldMeasure.ts [회수]`. 다른 부하가 없을 때 혼자 돌린다.
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { createFullSizeFixture, FIXTURE_TERRAINS } from './worldFixture.ts'

const RUNS = Number(process.argv[2] ?? 9)
const layout = createFullSizeFixture()
const { gc } = globalThis as { gc?: () => void }
if (!gc) {
  console.error('--expose-gc가 있어야 메모리를 잰다')
  process.exit(2)
}

const MB = 1024 * 1024
const used = () => {
  const { heapUsed, arrayBuffers } = process.memoryUsage()
  return { heap: heapUsed / MB, arrays: arrayBuffers / MB }
}
const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]

const totals: number[] = []
const stages = new Map<string, number[]>()
let world: GeneratedWorld | undefined
let highest = 0
gc()
const before = used()
for (let run = 0; run < RUNS; run++) {
  world = undefined
  gc()
  const start = performance.now()
  let last = start
  // 메모리를 읽는 시간은 단계의 시간에서 뺀다
  let reading = 0
  world = generateWorld(layout, {
    terrains: FIXTURE_TERRAINS,
    trace(stage) {
      const now = performance.now()
      stages.set(stage, [...(stages.get(stage) ?? []), now - last])
      const { heap, arrays } = used()
      highest = Math.max(highest, heap + arrays - before.heap - before.arrays)
      last = performance.now()
      reading += last - now
    },
  })
  totals.push(performance.now() - start - reading)
}
gc()
const after = used()
if (!world) throw new Error('회수가 0이다')

const { heights, blocked, clearance, region, land, colliders, spawns } = world
const grids = [heights, blocked, clearance, region, land.shore].reduce(
  (sum, each) => sum + each.byteLength,
  0,
)
const walkable = blocked.reduce((sum, each) => sum + (each === 0 ? 1 : 0), 0)
const ms = (value: number) => `${value.toFixed(0)} ms`
console.log(`${layout.size} m, 충돌체 ${colliders.length}, 무리 ${spawns.length}`)
console.log(`걸을 수 있는 칸 ${(walkable / 1e6).toFixed(3)} km²`)
console.log(
  `생성: 첫 번 ${ms(totals[0])}, 중앙값 ${ms(median(totals))}, 최대 ${ms(Math.max(...totals))} (${RUNS}회)`,
)
for (const [stage, times] of stages) {
  console.log(`  ${stage}: 첫 번 ${ms(times[0])}, 중앙값 ${ms(median(times))}`)
}
console.log(`격자 다섯 장 ${(grids / 1e6).toFixed(2)} MB(10^6 바이트)`)
console.log(
  `남는 메모리: 배열 ${(after.arrays - before.arrays).toFixed(1)} MiB, 힙 ${(after.heap - before.heap).toFixed(1)} MiB`,
)
console.log(`만드는 동안 본 가장 큰 값: ${highest.toFixed(1)} MiB(단계의 끝에서 읽었다)`)
