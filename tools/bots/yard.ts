// 숯어미전을 손, 메머리, 담금의 짝마다 돌려 표로 낸다. 실행: node tools/bots/yard.ts [시드 수] [플레이어 레벨]
// 불변식이 깨지거나 재생이 갈라지거나, 능숙한 손의 승률이 60%에 못 미치거나, K-9의 어느 계열이 0회면 실패로 끝난다.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { HEAD_IDS } from '../../src/data/heads.ts'
import type { HeadId } from '../../src/shared/ids.ts'
import { playReplay } from '../../src/sim/replay.ts'
import type { HandId } from './bot.ts'
import type { YardPlan } from './yardBot.ts'
import { runYard, type YardRunResult } from './yardRun.ts'
import { createYardWorld } from './yardWorld.ts'

interface Job {
  hand: HandId
  head: HeadId
  plan: YardPlan
  seed: number
  level: number
}
type Row = Job & { same: boolean } & Omit<YardRunResult, 'replay' | 'intervalHashes'>

const NAMES: Partial<Record<HandId, string>> = {
  standard: '능숙',
  casual: '보통',
  beginner: '초보',
}
/** 07의 M4 관문 */
const LEAST_WINS = 0.6

function runJob(world: ReturnType<typeof createYardWorld>, job: Job): Row {
  const { replay, intervalHashes, ...run } = runYard({ world, ...job })
  const again = playReplay(JSON.parse(JSON.stringify(replay)), world)
  const same =
    again.finalHash === run.finalHash && again.intervalHashes.join() === intervalHashes.join()
  return { ...job, ...run, same }
}

async function main(): Promise<void> {
  const [seeds = '20', level = '4'] = process.argv.slice(2)
  const jobs = (Object.keys(NAMES) as HandId[]).flatMap((hand) =>
    HEAD_IDS.flatMap((head) =>
      (['long', 'often'] as const).flatMap((plan) =>
        Array.from({ length: Number(seeds) }, (_, i) => ({
          ...{ hand, head, plan, seed: i + 1, level: Number(level) },
        })),
      ),
    ),
  )
  const rows = await runAll(jobs)
  const problems = rows.flatMap((row) => row.problems.map((each) => `${labelOf(row)}: ${each}`))
  const split = rows.filter(({ same }) => !same)
  console.log(`숯어미 레벨 ${rows[0].bossLevel}, 플레이어 레벨 ${level}, 칸마다 ${seeds}판`)
  let failed = problems.length > 0 || split.length > 0
  for (const hand of Object.keys(NAMES) as HandId[]) {
    const mine = rows.filter((row) => row.hand === hand)
    line(`${NAMES[hand]} 모두`, mine)
    for (const head of HEAD_IDS) {
      for (const plan of ['long', 'often'] as const) {
        line(
          `  ${head} ${plan === 'long' ? '긴 백열' : '잦은 담금'}`,
          mine.filter((row) => row.head === head && row.plan === plan),
        )
      }
      // K-9. 재바람 사이에 담금이 한 번은 되는가
      const between = mine.filter((row) => row.head === head).flatMap((row) => row.between)
      if (hand === 'standard' && mean(between) < 1) failed = true
    }
    if (hand === 'standard' && winsOf(mine) < LEAST_WINS) failed = true
  }
  console.log(`불변식이 깨진 줄 ${problems.length}, 재생이 갈라진 판 ${split.length}`)
  for (const each of problems.slice(0, 10)) console.log(`  ${each}`)
  process.exitCode = failed ? 1 : 0
}

const labelOf = ({ hand, head, plan, seed }: Job) => `${hand}/${head}/${plan}/${seed}`
const mean = (values: readonly number[]) =>
  values.length === 0 ? 0 : values.reduce((sum, each) => sum + each, 0) / values.length
const winsOf = (rows: readonly Row[]) => mean(rows.map(({ won }) => Number(won)))

function line(name: string, rows: readonly Row[]): void {
  const won = rows.filter((row) => row.won)
  const seconds = won.map(({ ticks }) => ticks / 60).sort((a, b) => a - b)
  const at = (share: number) =>
    seconds.length === 0 ? '-' : seconds[Math.floor(share * (seconds.length - 1))].toFixed(0)
  const between = rows.flatMap((row) => row.between)
  const some = mean(between.map((count) => Number(count > 0)))
  const avg = (pick: (row: Row) => number, digits = 1) => mean(rows.map(pick)).toFixed(digits)
  console.log(
    [
      `${name}: 승률 ${(100 * winsOf(rows)).toFixed(0)}%`,
      `이긴 시간 중앙 ${at(0.5)}초(10~90% ${at(0.1)}~${at(0.9)})`,
      `남은 생명 ${avg((row) => row.health01, 2)}, 병 ${avg((row) => row.flasksUsed)}`,
      `담금 ${avg((row) => row.quenches)}(완전 ${avg((row) => row.perfects)})`,
      `재바람 사이 담금 ${mean(between).toFixed(2)}회, 한 번 이상 ${(100 * some).toFixed(0)}%`,
      `그로기 ${avg((row) => row.groggy)}, 나방 쓸음 ${avg((row) => row.mothsKilled)} 닿음 ${avg((row) => row.mothsTouched)}`,
      `맞음 ${avg((row) => row.counts.playerHurt ?? 0)}, 진 판의 보스 생명 ${mean(rows.filter((row) => !row.won).map((row) => row.bossHealth01)).toFixed(2)}`,
    ].join(' | '),
  )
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

if (isMainThread) await main()
else {
  const world = createYardWorld()
  parentPort?.on('message', (job: Job) => parentPort?.postMessage(runJob(world, job)))
}
