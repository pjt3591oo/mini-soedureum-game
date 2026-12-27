// 선택 자리에 들르는 완주. 숲을 끝낸 뒤 비문, 고개 제단, 굴 둘을 사람이 낼 수 있는 명령만으로 끝낸다.
import { expect, test, vi } from 'vitest'
import { playReplay } from '../../src/sim/replay.ts'
import { encodeSave } from '../../src/sim/save/codec.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import { runPond } from './pondRun.ts'

const world = createPondWorld()
vi.setConfig({ testTimeout: 240_000 })

test('첫 쐐기를 박은 뒤 비문, 서쪽 고개 제단, 재 덮인 굴, 둘레길 굴을 끝낸다', () => {
  const visits = ['poi.ledgerPlate', 'poi.westPassAltar', 'poi.charPit', 'poi.nearPit'] as const
  const run = runPond({ world, seed: 1, hand: 'standard', until: 'forest', visits })
  expect(run.problems).toEqual([])
  expect(run.finished, JSON.stringify([run.steps, run.falls, run.stuck], null, 1)).toBe(true)
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  expect(run.counts.commandRejected ?? 0).toBe(0)
  expect(run.save.world.done).toEqual(expect.arrayContaining([...visits]))
  expect(run.save.world.chests).toEqual(expect.arrayContaining(['poi.charPit', 'poi.nearPit']))
  // 첫 시렁, 숯어미, 굴 둘
  expect(run.save.rattles.owned).toHaveLength(4)
  expect(run.save.skills.owned).toContain('skill.runnerHook')
  expect(run.stuck).toEqual([])
  expect(encodeSave(run.save).repairs).toEqual([])
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.finalHash).toBe(run.finalHash)
})
