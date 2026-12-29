// 첫 스테이지의 완주의 축소 표본. 사람이 낼 수 있는 명령만으로 끝나는지, 불변식과 재생과 저장이 서는지 본다.
// 분포는 `node tools/bots/pond.ts 30 all`이 잰다. 그 뒤의 스테이지는 storyRun.test.ts다.
import { expect, test, vi } from 'vitest'
import { journeyOf } from '../../src/data/journey.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import { reload, runStage } from './storyRun.ts'

// 한 판이 10분어치다
vi.setConfig({ testTimeout: 120_000 })
/** 제 길에서 끝내야 하는 지점. 배치의 이름 순이다 */
const { steps } = journeyOf(STAGE_MAPS['stage.pond'])
const MAIN = [...new Set(steps.flatMap(({ poi }) => poi ?? []))].sort()

test.each([
  { seed: 1, hand: 'standard', detour: false },
  { seed: 2, hand: 'novice', detour: true },
  { seed: 4, hand: 'beginner', detour: false },
] as const)(
  '시드 $seed · $hand: 시작 못에서 굴림바퀴를 꺾고 숯막 숲으로 나간다',
  ({ seed, hand, detour }) => {
    const saves: SaveData[] = []
    const run = runStage({ seed, hand, detour, onSave: (save) => saves.push(save) })
    expect(run.problems).toEqual([])
    expect(run.finished, JSON.stringify([run.steps, run.falls, run.stuck], null, 1)).toBe(true)
    // 디버그 명령을 하나도 쓰지 않았다
    expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
    expect(run.counts.commandRejected ?? 0).toBe(0)
    for (const once of ['bossSlain', 'stageCleared', 'pondFinished', 'stageLeft']) {
      expect(run.counts[once], once).toBe(1)
    }

    const { save } = run
    expect(save.world.done).toEqual(detour ? [...MAIN, 'poi.jettyBell'].sort() : MAIN)
    expect(save.world).toMatchObject({
      chests: ['poi.millCamp', 'poi.raceCamp'],
      coldGateOpen: true,
    })
    expect(stageSaveOf(save)).toMatchObject({ now: 'stage.charWood', cleared: ['stage.pond'] })
    // 물레 야영지의 정예. 길에서 만난 채움 무리의 정예가 더해질 수 있다
    expect(stageSaveOf(save).away['stage.pond']?.deadElites.length).toBeGreaterThan(0)
    // 떼를 쓸다 제단보다 먼저 레벨 3이 되면 레벨의 스킬이 첫 칸에 든다
    expect(save.skills.slots).toContain('skill.ringIron')
    expect(save.rattles.worn[0]).not.toBeNull()
    // 샛길에 들르지 않아도 레벨 3이고, 20분 안에 끝나고, 60초 넘게 막히지 않는다
    expect(save.level).toBeGreaterThanOrEqual(3)
    expect(save.level).toBeLessThanOrEqual(detour ? 4 : 3)
    expect(run.ticks).toBeLessThan(72_000)
    expect(run.stuck).toEqual([])
    expect(run.same).toBe(true)

    // 저장을 부른 때마다 고칠 것 없는 저장이 나온다
    expect(saves.length).toBeGreaterThan(5)
    for (const each of saves) expect(reload(each)).toEqual(each)
  },
)

test('쓰러져도, 도중에 저장하고 이어도 끝까지 간다', () => {
  // 떼를 쓸며 줍는 생명 방울 덕에 못골에서는 서투른 봇도 거의 쓰러지지 않는다. 그래서 한 번씩 쓰러뜨린다
  const saves: SaveData[] = []
  const first = runStage({
    ...{ seed: 3, hand: 'beginner', fallAt: 8_000, maxTicks: 20_000 },
    onSave: (save, reason) => reason === 'bell' && saves.push(save),
  })
  expect(first.problems).toEqual([])
  expect(first.deaths).toBeGreaterThan(0)
  const last = saves.at(-1)
  if (!last) throw new Error('종에서 저장하지 않았다')
  const rest = runStage({ seed: 3, save: reload(last), fallAt: 4_000 })
  expect(rest.problems).toEqual([])
  expect(rest.finished).toBe(true)
  expect(rest.deaths).toBeGreaterThan(0)
  expect(rest.save.world.done).toEqual(MAIN)
  expect(rest.same).toBe(true)
})
