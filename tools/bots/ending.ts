// 시작 못에서 엔딩까지의 완주 한 판. 구간마다의 때와 죽음, 막힘을 적는다.
// 실행: node tools/bots/ending.ts [시드] [손] [차례] [저장을 남길 json 파일] [직업]. 차례는 journey.ts와 같다(csr이면 숲, 벌, 능선).
// 못 끝내거나 60초 넘게 막히거나 불변식과 재생이 어긋나면 실패로 끝난다.
import { writeFileSync } from 'node:fs'
import type { JourneyRegionId } from '../../src/data/journey.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { playReplay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import type { HandId } from './bot.ts'
import { runPond } from './pondRun.ts'

const REGIONS: Readonly<Record<string, JourneyRegionId>> = {
  c: 'region.charWood',
  s: 'region.slagFlat',
  r: 'region.coldRidge',
}

const [seed = '1', hand = 'casual', path = 'csr', file, job] = process.argv.slice(2)
const order = [...path].map((each) => REGIONS[each])
const world = createPondWorld()
const saves: { reason: string; tick: number; save: SaveData }[] = []
const run = runPond({
  ...{ world, seed: Number(seed), hand: hand as HandId, until: 'ending', order },
  ...(job && { job: job as JobId }),
  onSave: (save, reason, tick) => saves.push({ reason, tick, save: structuredClone(save) }),
})
const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
const same =
  again.finalHash === run.finalHash && again.intervalHashes.join() === run.intervalHashes.join()
const clock = (tick: number) => (tick / TICKS_PER_SEC / 60).toFixed(1)
console.log(
  `${hand} ${path} 시드 ${seed}: ${run.finished ? '엔딩' : '못 끝냄'} ${clock(run.ticks)}분, 죽음 ${run.deaths}`,
)
for (const { name, tick, level, itemLevel, kills } of run.steps) {
  console.log(`  ${clock(tick)}분 ${name} 레벨 ${level} 장비 ${itemLevel.toFixed(1)} 처치 ${kills}`)
}
for (const { tick, place, flasks } of run.falls) {
  console.log(`  쓰러짐 ${clock(tick)}분 ${place} 병 ${flasks}`)
}
for (const { tick, ticks, task, x, z } of run.stuck) {
  console.log(
    `  막힘 ${clock(tick)}분 ${task} (${x.toFixed(0)}, ${z.toFixed(0)}) ${(ticks / TICKS_PER_SEC).toFixed(0)}초`,
  )
}
console.log(`  거절된 명령 ${run.counts.commandRejected ?? 0}, 재생 ${same ? '같다' : '다르다'}`)
console.log(`  불변식 어긋남 ${run.problems.length}`, ...run.problems.slice(0, 5))
if (file) writeFileSync(file, JSON.stringify({ steps: run.steps, saves, last: run.save }))
process.exitCode = run.finished && same && run.stuck.length + run.problems.length === 0 ? 0 : 1
