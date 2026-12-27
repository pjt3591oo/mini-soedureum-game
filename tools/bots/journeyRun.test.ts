// 세 지역의 완주(07의 2.7절). 사람이 낼 수 있는 명령만으로 쐐기 셋을 모두 박는다. 분포는 `node tools/bots/journey.ts`가 잰다.
import { expect, test, vi } from 'vitest'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import { runPond } from './pondRun.ts'

const world = createPondWorld()
// 한 판이 40분어치다
vi.setConfig({ testTimeout: 240_000 })
const reload = (save: SaveData): SaveData => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  expect(read).toMatchObject({ save, repairs: [] })
  return read.save
}

test('못골부터 벌, 능선, 숲의 차례로 쐐기 셋을 모두 박는다', () => {
  const saves: SaveData[] = []
  const run = runPond({
    ...{ world, seed: 1, hand: 'standard', until: 'journey' },
    order: ['region.slagFlat', 'region.coldRidge', 'region.charWood'],
    onSave: (save) => saves.push(save),
  })
  expect(run.problems).toEqual([])
  expect(run.finished).toBe(true)
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  expect(run.counts.commandRejected ?? 0).toBe(0)
  expect(run.counts).toMatchObject({
    ...{ pondFinished: 1, forestFinished: 1, allWedgesDriven: 1 },
    ...{ bossSlain: 3, wedgeSeated: 3, wedgeDriven: 3, regionFinished: 3 },
  })
  expect(run.stuck).toEqual([])
  expect(run.save.foremen.wedgesDriven).toBe(3)
  // 제단의 스킬 넷은 모두 얻고, 점수로 익힌 것이 더 있다
  for (const id of ['ringIron', 'bellowsBreath', 'sparkCast', 'anvilStance'] as const) {
    expect(run.save.skills.owned).toContain(`skill.${id}`)
  }
  expect(run.save.skills.owned.length).toBeGreaterThan(4)
  expect(run.save.growth?.slot3).not.toBeNull()
  expect(run.counts['skill.pinNail']).toBeGreaterThan(0)
  expect(run.counts['skill.hammerRush']).toBeGreaterThan(0)
  console.log(
    'GROWN',
    run.ticks,
    run.deaths,
    JSON.stringify([
      run.counts,
      run.save.level,
      run.save.skills,
      run.save.engravings,
      { ...run.save.growth, stash: 0 },
    ]),
  )
  expect(run.save.rattles.worn.every((each) => each !== null)).toBe(true)
  for (const each of saves) reload(each)
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.intervalHashes).toEqual(run.intervalHashes)
  expect(again.finalHash).toBe(run.finalHash)
})

test('숲만 끝낸 저장을 이어 둘째 쐐기를 든 채 다시 잇고 나머지를 끝낸다', () => {
  const forest = runPond({ world, seed: 5, until: 'forest' })
  expect(forest.finished).toBe(true)
  const order = ['region.coldRidge', 'region.slagFlat'] as const
  const saves: SaveData[] = []
  const rest = runPond({
    ...{ world, seed: 5, hand: 'casual', until: 'journey', order, save: reload(forest.save) },
    onSave: (save, reason) => reason === 'foreman' && saves.push(save),
  })
  expect(rest.problems).toEqual([])
  expect(rest.finished).toBe(true)
  expect(rest.counts.forestFinished ?? 0).toBe(0)
  expect(rest.counts).toMatchObject({ regionFinished: 2, allWedgesDriven: 1 })

  const [held] = saves
  expect(held).toMatchObject({ wedgeFrom: 'boss.greatBellows', foremen: { wedgesDriven: 1 } })
  const last = runPond({ world, seed: 6, until: 'journey', order, save: reload(held) })
  expect(last.problems).toEqual([])
  expect(last.finished).toBe(true)
  expect(last.counts).toMatchObject({ bossSlain: 1, wedgeDriven: 2, allWedgesDriven: 1 })
})

test('스킬을 갈아 들고 모루 서기로 도편수의 공격을 받아치며 세 지역을 끝낸다', () => {
  const run = runPond({
    ...{ world, seed: 3, hand: 'standard', until: 'journey', stance: true },
    order: ['region.coldRidge', 'region.slagFlat', 'region.charWood'],
  })
  expect(run.problems).toEqual([])
  expect(run.finished).toBe(true)
  expect(run.counts.commandRejected ?? 0).toBe(0)
  const swaps = run.replay.entries.filter(({ cmd }) => cmd.type === 'equipSkill')
  // 모루 서기는 한 번만 갈아 든다. 나머지는 빈 칸을 채운 것이다
  const stances = swaps.filter(({ cmd }) => 'skill' in cmd && cmd.skill === 'skill.anvilStance')
  expect(stances).toMatchObject([{ cmd: { slot: 0 } }])
  expect(run.counts.parried).toBeGreaterThan(0)
  expect(run.save.skills.slots[0]).toBe('skill.anvilStance')
  expect(new Set(run.save.skills.slots).size).toBe(3)
  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.intervalHashes).toEqual(run.intervalHashes)
  expect(again.finalHash).toBe(run.finalHash)
})
