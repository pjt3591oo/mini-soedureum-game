// 시작 못에서 엔딩까지, 또는 되울림 한 단계의 완주 한 판. 스테이지마다의 때와 죽음, 막힘을 적는다.
// 실행: node tools/bots/ending.ts [시드] [손] [직업|-] [저장을 남길 json|-] [이을 저장 json|-] [되울림의 단계]
// 못 끝내거나 60초 넘게 막히거나 불변식과 재생이 어긋나면 실패로 끝난다.
import { readFileSync, writeFileSync } from 'node:fs'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import type { HandId } from './bot.ts'
import { runStory, type StageRun } from './storyRun.ts'

const given = process.argv.slice(2).map((each) => (each === '-' ? undefined : each))
const [seed = '1', hand = 'casual', job, file, from, echo] = given
const saves: SaveData[] = []
const clock = (tick: number) => (tick / TICKS_PER_SEC / 60).toFixed(1)
const report = (run: StageRun) => {
  saves.push(run.save)
  const { stage, finished, ticks, deaths, same, problems, counts } = run
  console.log(
    `■ ${stage} ${finished ? '끝냄' : '못 끝냄'} ${clock(ticks)}분, 죽음 ${deaths}, 거절 ${counts.commandRejected ?? 0}, 재생 ${same ? '같다' : '다르다'}, 불변식 어긋남 ${problems.length}`,
    ...problems.slice(0, 3),
  )
  for (const { name, tick, level, itemLevel, kills } of run.steps) {
    console.log(
      `  ${clock(tick)}분 ${name} 레벨 ${level} 장비 ${itemLevel.toFixed(1)} 처치 ${kills}`,
    )
  }
  for (const { tick, place, flasks } of run.falls) {
    console.log(`  쓰러짐 ${clock(tick)}분 ${place} 병 ${flasks}`)
  }
  for (const { tick, ticks: long, task, x, z } of run.stuck) {
    const seconds = (long / TICKS_PER_SEC).toFixed(0)
    console.log(`  막힘 ${clock(tick)}분 ${task} (${x.toFixed(0)}, ${z.toFixed(0)}) ${seconds}초`)
  }
}
const read = from && JSON.parse(readFileSync(from, 'utf8'))
const runs = runStory({
  ...{ seed: Number(seed), hand: hand as HandId, onStage: report },
  ...(job && { job: job as JobId }),
  ...(read && { save: (read.last ?? read) as SaveData }),
  ...(echo && { echo: Number(echo) }),
})
const last = runs[runs.length - 1]
if (file) writeFileSync(file, JSON.stringify({ saves, last: last.save }))
const fine = runs.every(({ finished, same, stuck, problems }) => {
  return finished && same && stuck.length + problems.length === 0
})
process.exitCode = fine && last.stage === STAGE_IDS.at(-1) ? 0 : 1
