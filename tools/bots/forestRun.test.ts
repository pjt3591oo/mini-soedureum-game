// 숲까지의 완주(07의 2.6절). 사람이 낼 수 있는 명령만으로 첫 쐐기를 박는 데까지 간다. 분포는 `node tools/bots/pond.ts 30 all forest`가 잰다.
import { expect, test, vi } from 'vitest'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { POND_SAVE_V1 } from '../checks/pondSaveV1.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import { runPond } from './pondRun.ts'

const world = createPondWorld()
// 한 판이 15~30분어치다
vi.setConfig({ testTimeout: 120_000 })
const FOREST = [
  ...['poi.ashBell', 'poi.charAltar', 'poi.charMotherYard', 'poi.eavesVat'],
  ...['poi.kilnCamp', 'poi.logCamp', 'poi.stokeBell'],
]
const reload = (save: SaveData): SaveData => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  expect(read).toMatchObject({ save, repairs: [] })
  return read.save
}

test.each([
  { seed: 1, hand: 'standard' },
  { seed: 2, hand: 'casual' },
  { seed: 3, hand: 'beginner' },
] as const)('시드 $seed · $hand: 시작 못에서 첫 쐐기를 박을 때까지 끝낸다', ({ seed, hand }) => {
  const saves: SaveData[] = []
  const run = runPond({
    ...{ world, seed, hand, until: 'forest' },
    onSave: (save) => saves.push(save),
  })
  expect(run.problems).toEqual([])
  expect(run.finished).toBe(true)
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  expect(run.counts.commandRejected ?? 0).toBe(0)
  for (const once of ['pondFinished', 'bossSlain', 'wedgeDriven', 'forestFinished']) {
    expect(run.counts[once], once).toBe(1)
  }
  expect(run.stuck).toEqual([])
  expect(run.ticks).toBeLessThan(40 * 60 * TICKS_PER_SEC)

  const { save } = run
  expect(save.world.done).toEqual(expect.arrayContaining(FOREST))
  expect(save.foremen).toEqual({ beaten: ['boss.charMother'], wedgesDriven: 1 })
  // 제단의 둘과, 남은 칸에 점수로 익힌 하나다
  expect(save.skills.slots).toEqual(
    expect.arrayContaining(['skill.ringIron', 'skill.bellowsBreath', 'skill.pinNail']),
  )
  expect(run.replay.entries.some(({ cmd }) => cmd.type === 'spendSuggested')).toBe(true)
  expect(save.rattles.worn[1]).toBe('rattle.ashWindPouch')
  // 03의 기준선은 5.2~5.4다. 덜 잡고 지나온 판이 4로 끝날 수 있다
  expect(save.level).toBeGreaterThanOrEqual(4)
  for (const each of saves) reload(each)

  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.intervalHashes).toEqual(run.intervalHashes)
  expect(again.finalHash).toBe(run.finalHash)
})

test('못골만 있던 때의 저장을 이어 숲을 끝낸다', () => {
  const old = decodeSave(POND_SAVE_V1)
  if (old.status !== 'ok') throw new Error(old.status)
  const run = runPond({ world, seed: 5, hand: 'casual', until: 'forest', save: old.save })
  expect(run.problems).toEqual([])
  expect(run.finished).toBe(true)
  expect(run.counts.pondFinished ?? 0).toBe(0)
  expect(run.save.foremen.wedgesDriven).toBe(1)
})

test('쐐기를 든 저장을 이어 되돌아와 박는다', () => {
  const saves: SaveData[] = []
  const first = runPond({
    ...{ world, seed: 6, until: 'forest' },
    onSave: (save, reason) => reason === 'foreman' && saves.push(save),
  })
  expect(first.finished).toBe(true)
  const [held] = saves
  expect(held.foremen).toEqual({ beaten: ['boss.charMother'], wedgesDriven: 0 })
  expect(held.rattles.owned).toContain('rattle.ashWindPouch')
  const rest = runPond({ world, seed: 6, until: 'forest', save: reload(held) })
  expect(rest.problems).toEqual([])
  expect(rest.finished).toBe(true)
  expect(rest.counts).toMatchObject({ wedgeSeated: 1, wedgeDriven: 1, forestFinished: 1 })
  expect(rest.counts.bossSlain ?? 0).toBe(0)
})
