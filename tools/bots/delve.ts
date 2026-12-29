// 깊은 거푸집 한 판의 길이와 난이도. 실행: node tools/bots/delve.ts depth=0 seed=1 job=job.quencher hand=standard
// 더 고를 것: level(이야기), gate, hard, help, end(elites | boss.anvilBack | boss.millWheel), save(저장 json), count(시드를 이어 도는 판 수)
// endless=1이면 바닥 없는 거푸집을 쓰러질 때까지 내려간다. 그때 depth는 저장이 연 되울림의 단계다
// 불변식이나 재생이 어긋나거나, 이기지도 쓰러지지도 못하면 실패로 끝난다.
import { readFileSync } from 'node:fs'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { type DelveRunOptions, delveStage, runDelve } from './delveRun.ts'
import { openStage } from './storyRun.ts'

const args = Object.fromEntries(process.argv.slice(2).map((each) => each.split('=')))
const { depth = '0', seed = '1', count = '1', level, save: file, endless, ...names } = args
const read = file && JSON.parse(readFileSync(file, 'utf8'))
const { gate } = names as Partial<DelveRunOptions>
const world = openStage(delveStage(gate))
const clock = (ticks: number) => (ticks / TICKS_PER_SEC / 60).toFixed(1)
let failed = false
let won = 0
for (let i = 0; i < Number(count); i++) {
  const run = runDelve({
    ...{ world, seed: Number(seed) + i, depth: Number(depth) },
    ...(level && { level: Number(level) }),
    ...(endless && { endless: true, maxTicks: 500_000 }),
    ...(read && { save: read.last ?? read }),
    ...(names as Partial<DelveRunOptions>),
  })
  const same = playReplay(JSON.parse(JSON.stringify(run.replay)), world).finalHash === run.finalHash
  const { result, card } = run
  if (endless) {
    const { floor = 0, blessings = [] } = result?.endless ?? {}
    console.log(
      `시드 ${Number(seed) + i} 바닥 없는 거푸집: 깬 층 ${floor}, ${result?.outcome ?? '못 끝냄'}, ${clock(run.ticks)}분, 처치 ${result?.kills}, 한때 적 ${run.most}, 병 ${run.flasks}`,
    )
    for (const each of run.floors) {
      console.log(
        `  ${each.floor}층 ${clock(each.ticks)}분, 생명 ${Math.round(each.health01 * 100)}%, ${each.blessing}`,
      )
    }
    console.log(`  덕 ${blessings.map(({ id, stack }) => `${id.slice(9)}${stack}`).join(' ')}`)
  }
  if (result?.outcome === 'won') won += 1
  console.log(
    `깊이 ${depth} 시드 ${Number(seed) + i} ${card?.hard} ${card?.help} ${result?.end ?? ''}: ${result?.outcome ?? '못 끝냄'} ${clock(run.ticks)}분(제한 ${clock(result?.parTicks ?? 0)}분${result?.fast ? ', 안에' : ''}), 방 ${result?.cleared}/${result?.rooms}, 처치 ${result?.kills}`,
  )
  console.log(
    `  방마다 ${run.rooms.map(clock).join(' ')}분, 한때 적 ${run.most}, 병 ${run.flasks}, 상자 ${run.chests}, 장비 ${result?.items}, 이름쇠 ${result?.named.length}, 쇳조각 ${result?.scrap}`,
  )
  const hurt = Object.entries(run.hurt).sort((a, b) => b[1] - a[1])
  console.log(
    `  맞은 것 ${hurt
      .slice(0, 8)
      .map((each) => each.join(' '))
      .join(', ')}`,
  )
  console.log(
    `  재생 ${same ? '같다' : '다르다'}, 불변식 어긋남 ${run.problems.length}`,
    ...run.problems.slice(0, 5),
  )
  failed ||= !same || run.problems.length > 0 || !result
}
console.log(`이긴 판 ${won}/${count}`)
process.exitCode = failed ? 1 : 0
