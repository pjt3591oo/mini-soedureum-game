// 안뜰에서 엔딩까지(07의 2.8절). 쐐기 셋을 박은 저장을 이어 사람이 낼 수 있는 명령만으로 간다.
// 시작 못부터의 완주는 `node tools/bots/ending.ts`가 한 판씩 돌린다.
import { expect, test, vi } from 'vitest'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import { courtyardSave } from './courtyardSave.ts'
import { type PondRunResult, runPond } from './pondRun.ts'

const world = createPondWorld()
vi.setConfig({ testTimeout: 240_000 })
const reload = (save: SaveData): SaveData => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  expect(read.repairs).toEqual([])
  return read.save
}

const expectClean = (run: PondRunResult) => {
  expect(run.problems).toEqual([])
  expect(run.finished, JSON.stringify([run.steps, run.falls, run.stuck], null, 1)).toBe(true)
  expect(run.stuck).toEqual([])
  expect(run.counts.commandRejected ?? 0).toBe(0)
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
}
const tickOf = ({ steps }: PondRunResult, name: string): number => {
  const found = steps.findLast((each) => each.name === name)
  if (!found) throw new Error(`이루지 못했다: ${name}`)
  return found.tick
}

test('안뜰을 지나 종의 혀를 꺾고 엔딩을 본 뒤, 2막과 엔딩 뒤에서 이어 다시 끝낸다', () => {
  const saves: { tick: number; save: SaveData }[] = []
  const run = runPond({
    ...{ world, seed: 2, hand: 'standard', until: 'ending', save: courtyardSave() },
    onSave: (save, _, tick) => saves.push({ tick, save }),
  })
  expectClean(run)
  expect(run.save.level).toBeGreaterThanOrEqual(11)
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.intervalHashes).toEqual(run.intervalHashes)
  expect(again.finalHash).toBe(run.finalHash)

  // 종의 혀와 싸우는 동안과 엔딩 중에는 저장을 요청하지 않는다. 마지막에 들어선 싸움을 본다
  const last = saves.at(-1)
  if (!last) throw new Error('저장을 요청하지 않았다')
  expect(last.tick).toBeLessThanOrEqual(tickOf(run, 'bellTongue.1'))

  // 2막에서 꺼도 안뜰은 그대로이고 종의 혀는 1막부터다
  const { save, entries, ...rest } = run.replay
  const endTick = tickOf(run, 'bellTongue.2') + 600
  const cut = { ...rest, save, endTick, entries: entries.filter(({ tick }) => tick < endTick) }
  const { sim } = playReplay(cut, world)
  expect(sim.view.boss?.phase).toBe(1)
  const second = runPond({
    ...{ world, seed: 3, hand: 'standard', until: 'ending', save: reload(sim.exportSave()) },
  })
  expectClean(second)
  expect(second.steps[0].name).not.toBe('poi.frameCamp')
  expect(tickOf(second, 'bellTongue.1')).toBeLessThan(tickOf(second, 'bellTongue.2'))

  // 엔딩 뒤에는 직전 상태에서 이어지고 최고 등급이 남는다
  const seen = reload(withEnding(last.save, 9))
  expect(seen).toEqual({ ...reload(last.save), ending: { seen: true, bestBells: 9 } })
  const more = runPond({ world, seed: 4, hand: 'standard', until: 'ending', save: seen })
  expectClean(more)
  expect(more.save.ending).toEqual({ seen: true, bestBells: 9 })
})
