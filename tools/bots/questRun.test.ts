// 못골을 깬 저장을 이은 봇이 의뢰판에서 의뢰를 맡아 마친다. 사람이 낼 수 있는 명령만 쓴다.
import { expect, test } from 'vitest'
import { playReplay } from '../../src/sim/replay.ts'
import { runPond } from './pondRun.ts'
import { stageSave } from './stageSave.ts'
import { openStage } from './storyRun.ts'
import { yardSave } from './yardRun.ts'

const world = openStage('stage.pond')

test('의뢰 둘을 맡아 싸우고 그 자리에서 보상을 받는다', { timeout: 120_000 }, () => {
  const save = stageSave('stage.pond', {
    seed: 3,
    cleared: true,
    body: yardSave(3, 'head.pick', 3),
  })
  const run = runPond({ world, seed: 3, save, quests: 2, maxTicks: 72_000 })
  expect(run.problems).toEqual([])
  expect(run.finished).toBe(true)
  expect(run.counts.questTaken).toBeGreaterThanOrEqual(2)
  expect(run.counts.questPaid).toBe(2)
  expect(run.save.quests?.tickets).toBeGreaterThanOrEqual(2)
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.finalHash).toBe(run.finalHash)
})
