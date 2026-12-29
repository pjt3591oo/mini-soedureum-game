// 스테이지 하나의 완주를 손과 시드마다 돌려 표로 낸다. 여섯을 잇는 한 판은 ending.ts다.
// 실행: node tools/bots/pond.ts [시드 수] [손,손|all] [스테이지] [json 파일|-] [직업|-] [detour]
// 스테이지는 `stage.`을 뺀 이름이고(pond, charWood, …) 빼면 못골이다. 못골 밖은 막 들어선 저장(stageSave.ts)에서 잇는다.
// 손은 능숙(standard), 보통(casual), 초보(beginner)다. 하나라도 못 끝내거나 정한 시간을 넘기거나 60초 넘게 막히면 실패로 끝난다.
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import { jobPart, withJobSkill } from '../../src/sim/save/schema.ts'
import type { HandId } from './bot.ts'
import type { PondRunResult } from './pondRun.ts'
import { stageSave } from './stageSave.ts'
import { runStage } from './storyRun.ts'

interface Job {
  hand: HandId
  seed: number
  detour: boolean
  stage: StageId
  job?: JobId
}
type Row = Job & {
  same: boolean
  bag: number
} & Omit<PondRunResult, 'replay' | 'intervalHashes'>

/** 못골은 15분(07의 M2 통과 기준), 나머지는 지역 하나의 25분(07의 M3b 통과 기준)이다 */
const goalOf = (stage: StageId): number => (stage === 'stage.pond' ? 15 : 25)
/** 처음 5분 */
const FIRST_TICKS = 18_000

function runJob({ stage, job, ...rest }: Job): Row {
  const isFirst = stage === 'stage.pond'
  const save = stageSave(stage, { seed: rest.seed })
  const { replay, intervalHashes, ...run } = runStage({
    ...rest,
    ...(isFirst ? { job } : { save: job ? withJobSkill({ ...save, ...jobPart(job) }) : save }),
  })
  const { equipped } = run.save
  const bag = Object.values(equipped).filter(isFound).length
  return { ...rest, ...run, ...(job && { job }), bag }
}

/** 시작 장비가 아닌 것 */
const isFound = ({ itemLevel, affixes }: { itemLevel: number; affixes: readonly unknown[] }) =>
  itemLevel > 1 || affixes.length > 0

if (isMainThread) await main()
else {
  parentPort?.on('message', (job: Job) => parentPort?.postMessage(runJob(job)))
}

async function main(): Promise<void> {
  const given = process.argv.slice(2).map((each) => (each === '-' ? undefined : each))
  const [seeds = '10', names = 'all', name = 'pond', file, job, side] = given
  const stage = STAGE_IDS.find((id) => id === `stage.${name}`)
  if (!stage) throw new Error(`없는 스테이지다: ${name}`)
  const hands = (
    names === 'all' ? ['standard', 'casual', 'beginner'] : names.split(',')
  ) as HandId[]
  const jobs = hands.flatMap((hand) =>
    Array.from(
      { length: Number(seeds) },
      (_, i): Job => ({
        ...{ hand, seed: i + 1, detour: side === 'detour' },
        stage,
        ...(job && { job: job as JobId }),
      }),
    ),
  )
  const rows = await runAll(jobs)
  let failed = false
  for (const hand of hands) if (!report(rows.filter((row) => row.hand === hand))) failed = true
  if (file) writeFileSync(file, JSON.stringify(rows))
  process.exitCode = failed ? 1 : 0
}

/** 결과의 순서는 일감의 순서다 */
function runAll(jobs: readonly Job[]): Promise<Row[]> {
  const rows: Row[] = new Array(jobs.length)
  const threads = Math.min(jobs.length, Math.max(1, availableParallelism() - 6))
  let next = 0
  const runThread = () =>
    new Promise<void>((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url))
      let current = -1
      const give = () => {
        current = next
        next += 1
        if (current < jobs.length) worker.postMessage(jobs[current])
        else worker.terminate().then(() => resolve(), reject)
      }
      worker.on('message', (row: Row) => {
        rows[current] = row
        give()
      })
      worker.on('error', reject)
      give()
    })
  return Promise.all(Array.from({ length: threads }, runThread)).then(() => rows)
}

function report(rows: readonly Row[]): boolean {
  const seconds = (ticks: number) => (ticks / TICKS_PER_SEC).toFixed(0)
  const minutes = (ticks: number) => (ticks / TICKS_PER_SEC / 60).toFixed(1)
  const middle = (all: readonly number[]) =>
    all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)]
  const spread = (all: readonly number[], show: (value: number) => string | number = String) =>
    `${show(middle(all))} (${show(Math.min(...all))}~${show(Math.max(...all))})`
  const tally = (names: readonly string[]) => {
    const counts = new Map<string, number>()
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
    const sorted = [...counts].sort((a, b) => b[1] - a[1])
    return sorted.map(([name, count]) => `${name} ${count}`).join(', ') || '없음'
  }
  const [{ hand, stage }] = rows
  const goal = goalOf(stage)
  const done = rows.filter(({ finished }) => finished)
  const falls = rows.flatMap((row) => row.falls)
  const early = rows.filter((row) => row.falls.some(({ tick }) => tick < FIRST_TICKS))
  const late = done.filter(({ ticks }) => ticks > goal * 60 * TICKS_PER_SEC)
  const stuck = rows.flatMap((row) => row.stuck)
  const broken = rows.filter(({ same, problems }) => !same || problems.length > 0)
  console.log(`\n■ ${stage} ${hand} ${rows.length}판`)
  console.log(`  완주 ${done.length}/${rows.length}, ${goal}분 넘김 ${late.length}`)
  console.log(
    `  시간(분) ${spread(
      rows.map(({ ticks }) => ticks),
      minutes,
    )}`,
  )
  console.log(`  죽음 ${spread(rows.map(({ deaths }) => deaths))}, 모두 ${falls.length}`)
  console.log(`  죽은 자리 ${tally(falls.map(({ place }) => place))}`)
  console.log(`  죽을 때 남은 병 ${tally(falls.map(({ flasks }) => String(flasks)))}`)
  console.log(`  처음 5분에 죽은 판 ${early.length}`)
  const names = done[0]?.steps.map(({ name }) => name) ?? []
  const legs = names.map((name) => {
    const all = done.flatMap(({ steps }) => {
      const at = steps.findIndex((each) => each.name === name)
      return at < 0 ? [] : [steps[at].tick - (steps[at - 1]?.tick ?? 0)]
    })
    return `${name} ${spread(all, seconds)}`
  })
  console.log(`  구간(초) ${legs.join(' / ')}`)
  const curve = names.map((name) => {
    const at = done.flatMap(({ steps }) => steps.filter((each) => each.name === name))
    const mean = (pick: (each: (typeof at)[number]) => number) =>
      at.reduce((sum, each) => sum + pick(each), 0) / at.length
    const [level, gear] = [mean((each) => each.level), mean((each) => each.itemLevel)]
    return `${name} ${level.toFixed(2)}·${gear.toFixed(2)}·${mean((each) => each.kills).toFixed(0)}`
  })
  console.log(`  레벨·장비·처치 ${curve.join(' / ')}`)
  console.log(
    `  레벨 ${tally(rows.map(({ save }) => String(save.level)))}, 경험치 ${spread(rows.map(({ xpTotal }) => xpTotal))}`,
  )
  console.log(
    `  처치 ${spread(rows.map(({ save }) => save.tally?.kills ?? 0))}, 주운 장비 ${spread(rows.map(({ save }) => save.tally?.items ?? 0))}, 갈아 낀 부위 ${spread(rows.map(({ bag }) => bag))}`,
  )
  console.log(`  지나친 무리 ${tally(rows.flatMap(({ passed }) => Object.keys(passed)))}`)
  console.log(
    `  60초 넘게 막힘 ${stuck.length}${stuck
      .slice(0, 5)
      .map(
        ({ task, x, z, ticks }) =>
          ` [${task} (${x.toFixed(0)}, ${z.toFixed(0)}) ${seconds(ticks)}초]`,
      )
      .join('')}`,
  )
  console.log(`  불변식이나 재생이 어긋난 판 ${broken.length}`)
  for (const { seed, problems } of broken) console.log(`    시드 ${seed}: ${problems[0] ?? '재생'}`)
  return (
    done.length === rows.length && late.length === 0 && stuck.length === 0 && broken.length === 0
  )
}
