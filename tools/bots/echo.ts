// 되울림 한 단계의 완주 한 판. 도편수 셋을 돌고 종의 혀를 꺾을 때까지 걸린 때와 죽음, 막힘을 적는다.
// 실행: node tools/bots/echo.ts [단계] [시드] [손] [차례] [이을 저장 json]
// 저장은 ending.ts가 남긴 파일(`last`)이나 저장 하나다. 빼면 레벨 10의 안뜰 저장을 레벨 12로 올려 쓴다. 이름쇠도 벼린 단도 없는 손이다.
// 못 끝내거나 60초 넘게 막히거나 불변식과 재생이 어긋나면 실패로 끝난다.
import { readFileSync } from 'node:fs'
import type { JourneyRegionId } from '../../src/data/journey.ts'
import { LEVEL_MAX } from '../../src/data/levels.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import type { HandId } from './bot.ts'
import { courtyardSave } from './courtyardSave.ts'
import { runPond } from './pondRun.ts'

const REGIONS: Readonly<Record<string, JourneyRegionId>> = {
  c: 'region.charWood',
  s: 'region.slagFlat',
  r: 'region.coldRidge',
}
const [tier = '1', seed = '1', hand = 'standard', path = 'csr', file] = process.argv.slice(2)
const read = file && JSON.parse(readFileSync(file, 'utf8'))
const save: SaveData = read ? (read.last ?? read) : { ...courtyardSave(), level: LEVEL_MAX, xp: 0 }
const world = createPondWorld()
const run = runPond({
  ...{ world, seed: Number(seed), hand: hand as HandId, until: 'echo', echo: Number(tier) },
  ...{ order: [...path].map((each) => REGIONS[each]), save },
})
const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
const same =
  again.finalHash === run.finalHash && again.intervalHashes.join() === run.intervalHashes.join()
const clock = (tick: number) => (tick / TICKS_PER_SEC / 60).toFixed(1)
console.log(
  `되울림 ${tier}단계 ${hand} ${path} 시드 ${seed}: ${run.finished ? '꺾음' : '못 끝냄'} ${clock(run.ticks)}분, 죽음 ${run.deaths}`,
)
for (const { name, tick, itemLevel, kills } of run.steps) {
  console.log(`  ${clock(tick)}분 ${name} 장비 ${itemLevel.toFixed(1)} 처치 ${kills}`)
}
for (const { tick, place, flasks } of run.falls) {
  console.log(`  쓰러짐 ${clock(tick)}분 ${place} 병 ${flasks}`)
}
for (const { tick, ticks, task, x, z } of run.stuck) {
  console.log(
    `  막힘 ${clock(tick)}분 ${task} (${x.toFixed(0)}, ${z.toFixed(0)}) ${(ticks / TICKS_PER_SEC).toFixed(0)}초`,
  )
}
const { echo, growth } = run.save
console.log(
  `  이름쇠 ${echo?.named.length ?? 0}, 벼린 단 ${growth?.mastery?.rank ?? 0}, 연 단계 ${echo?.open}`,
)
console.log(`  거절된 명령 ${run.counts.commandRejected ?? 0}, 재생 ${same ? '같다' : '다르다'}`)
console.log(`  불변식 어긋남 ${run.problems.length}`, ...run.problems.slice(0, 5))
process.exitCode = run.finished && same && run.stuck.length + run.problems.length === 0 ? 0 : 1
