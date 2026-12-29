// 이어지는 완주(01의 14절). 앞의 두 스테이지는 처음부터 잇고, 나머지는 할 일을 다 한 저장에서 끝 보스와 출구만 본다.
// 사람이 낼 수 있는 명령만 쓴다. 엔딩까지의 한 판은 `node tools/bots/ending.ts`, 스테이지마다의 분포는 `pond.ts`가 잰다.
import { expect, test, vi } from 'vitest'
import { nextStage, STAGES } from '../../src/data/stages.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import { MOST_BELLS } from '../../src/sim/ending.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave } from '../../src/sim/save/codec.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import { POND_SAVE_V1 } from '../checks/pondSaveV1.ts'
import { stageSave } from './stageSave.ts'
import { openStage, reload, runStage, runStory, type StageRun } from './storyRun.ts'

vi.setConfig({ testTimeout: 120_000 })

const expectClean = (run: StageRun) => {
  expect(run.problems).toEqual([])
  expect(run.finished, JSON.stringify([run.steps, run.falls, run.stuck], null, 1)).toBe(true)
  expect(run.stuck).toEqual([])
  expect(run.counts.commandRejected ?? 0).toBe(0)
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  expect(run.same).toBe(true)
}
const tickOf = ({ steps }: StageRun, name: string): number => {
  const found = steps.findLast((each) => each.name === name)
  if (!found) throw new Error(`이루지 못했다: ${name}`)
  return found.tick
}

test('못골에서 숯막 숲까지 이어 첫 쐐기를 박고 찌끼벌로 나간다', () => {
  const runs = runStory({ seed: 1, hand: 'casual', upTo: 'stage.charWood' })
  expect(runs.map(({ stage }) => stage)).toEqual(['stage.pond', 'stage.charWood'])
  for (const run of runs) expectClean(run)
  const { save, counts, replay } = runs[1]
  expect(counts).toMatchObject({ bossSlain: 1, wedgeSeated: 1, wedgeDriven: 1, stageCleared: 1 })
  expect(save.foremen).toEqual({ beaten: ['boss.charMother'], wedgesDriven: 1 })
  expect(stageSaveOf(save)).toMatchObject({
    ...{ now: 'stage.slagFlat', cleared: ['stage.pond', 'stage.charWood'] },
    away: { 'stage.pond': {}, 'stage.charWood': {} },
  })
  // 제단의 둘과, 남은 칸에 점수로 익힌 하나다
  expect(save.skills.slots).toEqual(
    expect.arrayContaining(['skill.ringIron', 'skill.bellowsBreath', 'skill.pinNail']),
  )
  expect(replay.entries.some(({ cmd }) => cmd.type === 'spendSuggested')).toBe(true)
  expect(save.rattles.worn[1]).toBe('rattle.ashWindPouch')
  expect(save.level).toBeGreaterThanOrEqual(5)
})

test('못골만 있던 때의 저장은 숯막 숲의 어귀에서 이어진다', () => {
  const old = decodeSave(POND_SAVE_V1)
  if (old.status !== 'ok') throw new Error(old.status)
  expect(stageSaveOf(old.save)).toMatchObject({ now: 'stage.charWood', cleared: ['stage.pond'] })
  // 3분이면 마을의 종을 지난다
  const run = runStage({ seed: 5, hand: 'casual', save: old.save, maxTicks: 10_800 })
  expect(run.problems).toEqual([])
  expect(run.save.bells.rung).toContain(STAGES['stage.charWood'].village)
  expect(run.counts.pondFinished ?? 0).toBe(0)
  expect(run.stuck).toEqual([])
  reload(run.save)
})

test('쐐기를 든 저장을 이어 출구의 받침에 박는다', () => {
  const saves: SaveData[] = []
  const first = runStage({
    ...{ seed: 6, save: stageSave('stage.charWood', { did: 'all' }) },
    onSave: (save, reason) => reason === 'foreman' && saves.push(save),
  })
  expectClean(first)
  const [held] = saves
  expect(held.foremen).toEqual({ beaten: ['boss.charMother'], wedgesDriven: 0 })
  expect(held.rattles.owned).toContain('rattle.ashWindPouch')
  const rest = runStage({ seed: 6, save: reload(held) })
  expectClean(rest)
  expect(rest.counts).toMatchObject({ wedgeSeated: 1, wedgeDriven: 1, stageCleared: 1 })
  expect(rest.counts.bossSlain ?? 0).toBe(0)
})

test('숯어미를 꺾은 뒤 비문, 서쪽 고개 제단, 재 덮인 굴, 둘레길 굴에 들른다', () => {
  const visits = ['poi.ledgerPlate', 'poi.westPassAltar', 'poi.charPit', 'poi.nearPit'] as const
  const save = stageSave('stage.charWood', { did: 'all' })
  const run = runStage({ seed: 1, hand: 'standard', save, visits })
  expectClean(run)
  expect(run.save.world.done).toEqual(expect.arrayContaining([...visits]))
  expect(run.save.world.chests).toEqual(expect.arrayContaining(['poi.charPit', 'poi.nearPit']))
  // 첫 시렁, 숯어미, 굴 둘
  expect(run.save.rattles.owned).toHaveLength(4)
  expect(run.save.skills.owned).toContain('skill.runnerHook')
  reload(run.save)
})

test.each([
  ['stage.slagFlat', 2],
  ['stage.coldRidge', 3],
] as const)('%s: 끝 보스를 꺾고 쐐기 %i개째를 박고 나간다', (stage, wedges) => {
  const run = runStage({ seed: 1, hand: 'casual', save: stageSave(stage, { did: 'all' }) })
  expectClean(run)
  expect(run.counts).toMatchObject({ bossSlain: 1, wedgeDriven: 1, stageCleared: 1, stageLeft: 1 })
  expect(run.save.foremen.wedgesDriven).toBe(wedges)
  expect(stageSaveOf(run.save).now).toBe(nextStage(stage))
  reload(run.save)
})

test('모루 서기를 갈아 들고 솥지기의 공격을 받아친다', () => {
  const save = stageSave('stage.slagFlat', { did: 'all' })
  save.skills.owned = ['skill.anvilStance', ...save.skills.owned]
  const run = runStage({ seed: 3, hand: 'standard', stance: true, save: reload(save) })
  expectClean(run)
  const swaps = run.replay.entries.filter(({ cmd }) => cmd.type === 'equipSkill')
  // 모루 서기는 한 번만 갈아 든다. 나머지는 빈 칸을 채운 것이다
  const stances = swaps.filter(({ cmd }) => 'skill' in cmd && cmd.skill === 'skill.anvilStance')
  expect(stances).toMatchObject([{ cmd: { slot: 0 } }])
  expect(run.counts.parried).toBeGreaterThan(0)
  expect(run.save.skills.slots[0]).toBe('skill.anvilStance')
  expect(new Set(run.save.skills.slots).size).toBe(3)
})

test('가라앉은 거리로 내려가 옛 종지기를 꺾고 올라와 대주조당으로 나간다', () => {
  const save = stageSave('stage.sunkenStreet', { did: 'all' })
  const run = runStage({ seed: 1, hand: 'casual', save })
  expectClean(run)
  expect(run.counts).toMatchObject({ bossSlain: 1, stageCleared: 1, stageLeft: 1 })
  expect(run.counts.wedgeTaken ?? 0).toBe(0)
  expect(run.save.ringerDown).toBe(true)
  expect(stageSaveOf(run.save).now).toBe('stage.greatFoundry')
  reload(run.save)
})

test('종의 혀를 꺾고 엔딩을 본 뒤, 2막과 엔딩 뒤에서 이어 다시 끝낸다', () => {
  const saves: { tick: number; save: SaveData }[] = []
  const run = runStage({
    ...{ seed: 2, hand: 'standard', save: stageSave('stage.greatFoundry', { did: 'all' }) },
    onSave: (save, _, tick) => saves.push({ tick, save }),
  })
  expectClean(run)
  // 종의 혀와 싸우는 동안과 엔딩 중에는 저장을 요청하지 않는다. 마지막에 들어선 싸움을 본다
  const last = saves.at(-1)
  if (!last) throw new Error('저장을 요청하지 않았다')
  expect(last.tick).toBeLessThanOrEqual(tickOf(run, 'bellTongue.1'))

  // 2막에서 꺼도 한 일은 그대로이고 종의 혀는 1막부터다
  const { save, entries, ...rest } = run.replay
  const endTick = tickOf(run, 'bellTongue.2') + 600
  const cut = { ...rest, save, endTick, entries: entries.filter(({ tick }) => tick < endTick) }
  const { sim } = playReplay(cut, openStage('stage.greatFoundry'))
  expect(sim.view.boss?.phase).toBe(1)
  const second = runStage({ seed: 3, hand: 'standard', save: reload(sim.exportSave()) })
  expectClean(second)
  expect(tickOf(second, 'bellTongue.1')).toBeLessThan(tickOf(second, 'bellTongue.2'))

  // 엔딩 뒤에는 직전 상태에서 이어지고, 최고 등급과 깬 스테이지가 남는다
  const seen = reload(withEnding(last.save, MOST_BELLS))
  expect(seen).toEqual({
    ...reload(last.save),
    ending: { seen: true, bestBells: MOST_BELLS },
    stage: { ...last.save.stage, cleared: [...STAGE_IDS] },
  })
  const more = runStage({ seed: 4, hand: 'standard', save: seen })
  expectClean(more)
  expect(more.save.ending).toEqual({ seen: true, bestBells: MOST_BELLS })
})
