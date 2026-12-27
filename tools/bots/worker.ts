// 사슬 묶음 하나를 치르는 스레드. `pool.ts`가 띄운다.
import { parentPort } from 'node:worker_threads'
import { type Job, runJob } from './job.ts'

parentPort?.on('message', (job: Job) => {
  parentPort?.postMessage(runJob(job))
})
