// 세 지역을 여섯 차례로 돌아 쐐기 셋을 모두 박는 완주를 손과 시드마다 돌려 표로 낸다.
// 실행: node tools/bots/journey.ts [시드 수] [손,손|all] [차례,차례|all] [json 파일]
// 차례는 지역의 머리글자다. c 숯막 숲, s 찌끼벌, r 식은 능선. csr이면 숲, 벌, 능선이다.
// 하나라도 못 끝내거나 60초 넘게 막히거나 불변식과 재생이 어긋나면 실패로 끝난다. 시간은 목표와 견주어 적기만 한다.
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { JOURNEY, type JourneyRegionId } from '../../src/data/journey.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import type { HandId } from './bot.ts'
import { type PondRunResult, runPond } from './pondRun.ts'

const REGIONS: Readonly<Record<string, JourneyRegionId>> = {
  c: 'region.charWood',
  s: 'region.slagFlat',
  r: 'region.coldRidge',
}
const NAMES: Readonly<Record<JourneyRegionId, string>> = {
  'region.charWood': '숲',
  'region.slagFlat': '벌',
  'region.coldRidge': '능선',
}
const ORDERS = ['csr', 'crs', 'scr', 'src', 'rcs', 'rsc'] as const

interface Job {
  hand: HandId
  seed: number
  order: string
}
type Row = Job & { same: boolean } & Omit<PondRunResult, 'replay' | 'intervalHashes'>

/** 지역 하나의 목표(07의 M3b 통과 기준, 분) */
const REGION_MINUTES = [20, 25] as const
/** 첫째, 둘째, 셋째 쐐기를 박을 때의 레벨(03의 5절) */
const LEVELS = [
  [5.21, 5.38],
  [7.32, 7.5],
  [9.62, 9.73],
] as const

const regionsOf = (order: string) => [...order].map((each) => REGIONS[each])

function runJob(world: ReturnType<typeof createPondWorld>, job: Job): Row {
  const { replay, intervalHashes, ...run } = runPond({
    ...{ world, seed: job.seed, hand: job.hand, until: 'journey' },
    order: regionsOf(job.order),
  })
  const again = playReplay(JSON.parse(JSON.stringify(replay)), world)
  const same =
    again.finalHash === run.finalHash && again.intervalHashes.join() === intervalHashes.join()
  return { ...job, ...run, same }
}

const minutesOf = (ticks: number) => ticks / TICKS_PER_SEC / 60
const middle = (all: readonly number[]) => all.toSorted((a, b) => a - b)[all.length >> 1]
const spread = (all: readonly number[], digits = 0) =>
  all.length === 0
    ? '없음'
    : `${middle(all).toFixed(digits)} (${Math.min(...all).toFixed(digits)}~${Math.max(...all).toFixed(digits)})`
const mean = (all: readonly number[]) => all.reduce((sum, each) => sum + each, 0) / all.length

if (isMainThread) await main()
else {
  const world = createPondWorld()
  parentPort?.on('message', (job: Job) => parentPort?.postMessage(runJob(world, job)))
}

async function main(): Promise<void> {
  const [seeds = '10', names = 'all', paths = 'all', file] = process.argv.slice(2)
  const hands = (
    names === 'all' ? ['standard', 'casual', 'beginner'] : names.split(',')
  ) as HandId[]
  const orders = paths === 'all' ? [...ORDERS] : paths.split(',')
  const jobs = hands.flatMap((hand) =>
    orders.flatMap((order) =>
      Array.from({ length: Number(seeds) }, (_, i): Job => ({ hand, seed: i + 1, order })),
    ),
  )
  const rows = await runAll(jobs)
  if (file) writeFileSync(file, JSON.stringify(rows))
  let failed = false
  for (const hand of hands) {
    for (const order of orders) {
      const own = rows.filter((row) => row.hand === hand && row.order === order)
      if (!report(own)) failed = true
    }
  }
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

/** 이 지역에 든 틱. 앞 쐐기를 박은 때(첫 지역은 쐐기문 종)부터 제 쐐기를 박을 때까지다 */
function spanOf({ steps }: Row, index: number): number | null {
  const tickOf = (name: string) => steps.find((each) => each.name === name)?.tick
  const driven = (i: number) => (i === 0 ? 'wedgeDriven' : `wedgeDriven${i + 1}`)
  const from = tickOf(index === 0 ? 'poi.gateBell' : driven(index - 1))
  const to = tickOf(driven(index))
  return from === undefined || to === undefined ? null : to - from
}

function report(rows: readonly Row[]): boolean {
  const tally = (names: readonly string[]) => {
    const counts = new Map<string, number>()
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
    const sorted = [...counts].sort((a, b) => b[1] - a[1])
    return sorted.map(([name, count]) => `${name} ${count}`).join(', ') || '없음'
  }
  const [{ hand, order }] = rows
  const path = regionsOf(order)
  const done = rows.filter(({ finished }) => finished)
  const falls = rows.flatMap((row) => row.falls)
  const stuck = rows.flatMap((row) => row.stuck)
  const broken = rows.filter(({ same, problems }) => !same || problems.length > 0)
  console.log(`\n■ ${hand} ${path.map((each) => NAMES[each]).join(' → ')} ${rows.length}판`)
  const times = rows.map(({ ticks }) => minutesOf(ticks))
  console.log(`  완주 ${done.length}/${rows.length}, 모두(분) ${spread(times, 1)}`)
  path.forEach((region, i) => {
    const spans = rows.flatMap((row) => {
      const ticks = spanOf(row, i)
      return ticks === null ? [] : [minutesOf(ticks)]
    })
    const [least, most] = REGION_MINUTES
    const within = spans.filter((each) => each >= least && each <= most).length
    const at = rows.flatMap(({ steps }) =>
      steps.filter(({ name }) => name === (i === 0 ? 'wedgeDriven' : `wedgeDriven${i + 1}`)),
    )
    const yard = JOURNEY.find((each) => each.region === region)?.steps.at(-1)?.poi ?? ''
    const [low, high] = LEVELS[i]
    console.log(
      `  ${i + 1} ${NAMES[region]}: ${spread(spans, 1)}분, 목표 ${least}~${most}분 안 ${within}/${spans.length}` +
        ` / 터에서 죽음 ${falls.filter(({ place }) => place === yard).length}` +
        ` / 박을 때 레벨 ${at.length ? mean(at.map(({ level }) => level)).toFixed(2) : '-'}(기대 ${low}~${high})` +
        `, 장비 ${at.length ? mean(at.map(({ itemLevel }) => itemLevel)).toFixed(2) : '-'}` +
        `, 처치 ${at.length ? mean(at.map(({ kills }) => kills)).toFixed(0) : '-'}`,
    )
  })
  console.log(
    `  죽음 ${spread(rows.map(({ deaths }) => deaths))}, 모두 ${falls.length}: ${tally(falls.map(({ place }) => place))}`,
  )
  console.log(`  죽을 때 남은 병 ${tally(falls.map(({ flasks }) => String(flasks)))}`)
  // 도편수와 싸우며 60초 동안 생명을 5%도 줄이지 못한 것은 길이 막힌 것과 나누어 적는다
  const [fights, blocks] = [true, false].map((yard) =>
    stuck.filter(({ task }) => (task === 'yard') === yard),
  )
  for (const [name, all] of [
    ['길이나 할 일에서', blocks],
    ['도편수와 싸우며', fights],
  ] as const) {
    const spots = all
      .slice(0, 3)
      .map(
        ({ task, x, z, ticks }) =>
          ` [${task} (${x.toFixed(0)}, ${z.toFixed(0)}) ${(ticks / TICKS_PER_SEC).toFixed(0)}초]`,
      )
    console.log(`  ${name} 60초 넘게 막힘 ${all.length}${spots.join('')}`)
  }
  console.log(`  불변식이나 재생이 어긋난 판 ${broken.length}`)
  for (const { seed, problems } of broken) console.log(`    시드 ${seed}: ${problems[0] ?? '재생'}`)
  return done.length === rows.length && stuck.length === 0 && broken.length === 0
}
