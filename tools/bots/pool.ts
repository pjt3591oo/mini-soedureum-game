import { availableParallelism } from 'node:os'
import { Worker } from 'node:worker_threads'
import type { Job, JobResult } from './job.ts'

/** 조건 하나의 결과. 스레드의 수가 달라도 같다 */
export type Cell = JobResult

/** 스레드 하나가 한 번에 받는 사슬 */
const BATCH = 5

/** 조건마다 사슬 `chains`개를 여러 스레드로 돈다. 결과의 순서는 조건의 순서다 */
export async function runCells(
  cells: readonly { options: Job['options']; chains: number }[],
  seeds: string,
  threads = Math.max(1, availableParallelism() - 3),
): Promise<Cell[]> {
  const jobs: { job: Job; cell: number }[] = []
  cells.forEach(({ options, chains }, cell) => {
    for (let from = 0; from < chains; from += BATCH) {
      jobs.push({ cell, job: { options, seeds, from, to: Math.min(from + BATCH, chains) } })
    }
  })
  const results: JobResult[] = new Array(jobs.length)
  let next = 0
  const runThread = () =>
    new Promise<void>((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url))
      let current = -1
      const give = () => {
        current = next
        next += 1
        if (current < jobs.length) worker.postMessage(jobs[current].job)
        else worker.terminate().then(() => resolve(), reject)
      }
      worker.on('message', (result: JobResult) => {
        results[current] = result
        give()
      })
      worker.on('error', (error) => {
        next = jobs.length
        reject(error)
      })
      give()
    })
  await Promise.all(Array.from({ length: Math.min(threads, jobs.length) }, runThread))

  const merged: Cell[] = cells.map(() => ({ chains: [], ticks: 0, problems: [] }))
  jobs.forEach(({ cell }, i) => {
    merged[cell].chains.push(...results[i].chains)
    merged[cell].ticks += results[i].ticks
    merged[cell].problems.push(...results[i].problems)
  })
  return merged
}
