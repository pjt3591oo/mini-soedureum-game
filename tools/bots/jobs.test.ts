// 직업마다 못골의 첫 싸움을 짧게 돈다. 완주는 아니다. 사람이 낼 수 있는 명령만 쓰고, 고유 스킬을 쓰는지와 불변식과 재생을 본다.
import { expect, test } from 'vitest'
import { JOB_IDS } from '../../src/shared/jobs.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { encodeSave } from '../../src/sim/save/codec.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import { runPond } from './pondRun.ts'

const world = createPondWorld()
/** 2분 */
const TICKS = 7_200

test.each(JOB_IDS)('%s: 첫 2분을 싸우며 나아간다', (job) => {
  const run = runPond({ world, seed: 1, job, maxTicks: TICKS })
  expect(run.problems.filter((each) => !each.includes('끝내지'))).toEqual([])
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  expect(run.counts.enemyDied).toBeGreaterThan(10)
  expect(run.counts.skillUsed).toBeGreaterThan(2)
  expect(run.save.job ?? 'job.quencher').toBe(job)
  expect(encodeSave(run.save).repairs).toEqual([])
  expect(playReplay(JSON.parse(JSON.stringify(run.replay)), world).finalHash).toBe(run.finalHash)
})
