// 못골 완주의 축소 표본. 사람이 낼 수 있는 명령만으로 끝나는지, 불변식과 재생과 저장이 서는지 본다.
import { expect, test } from 'vitest'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createPondWorld } from '../checks/pondWorld.ts'
import { runPond } from './pondRun.ts'

const world = createPondWorld()
/** 제 길에서 끝내야 하는 지점. 배치의 이름 순이다 */
const MAIN = ['poi.gateBell', 'poi.millCamp', 'poi.oilVat', 'poi.pondAltar', 'poi.sluiceBell']

test.each([
  { seed: 1, hand: 'standard', detour: false },
  { seed: 2, hand: 'novice', detour: true },
  { seed: 3, hand: 'casual', detour: false },
  { seed: 4, hand: 'beginner', detour: false },
] as const)('시드 $seed · $hand: 시작 못에서 쐐기문 종까지 끝낸다', ({ seed, hand, detour }) => {
  const saves: SaveData[] = []
  const run = runPond({ world, seed, hand, detour, onSave: (save) => saves.push(save) })
  expect(run.problems).toEqual([])
  expect(run.finished).toBe(true)
  // 디버그 명령을 하나도 쓰지 않았다
  expect(run.replay.entries.filter(({ cmd }) => cmd.type === 'debug')).toEqual([])
  expect(run.counts.commandRejected ?? 0).toBe(0)
  expect(run.counts.pondFinished).toBe(1)

  const { save } = run
  expect(save.world.done).toEqual(detour ? [...MAIN, 'poi.jettyBell'].sort() : MAIN)
  expect(save.world).toMatchObject({ chests: ['poi.millCamp'], coldGateOpen: true })
  // 물레 야영지의 정예. 길에서 만난 채움 무리의 정예가 더해질 수 있다
  expect(save.world.deadElites).toContain(13889)
  // 떼를 쓸다 제단보다 먼저 레벨 3이 되면 레벨의 스킬이 첫 칸에 든다
  expect(save.skills.slots).toContain('skill.ringIron')
  expect(save.rattles.worn[0]).not.toBeNull()
  // 샛길에 들르지 않아도 레벨 3이고, 15분 안에 끝나고, 60초 넘게 막히지 않는다
  expect(save.level).toBe(3)
  expect(run.ticks).toBeLessThan(54_000)
  expect(run.stuck).toEqual([])

  const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
  expect(again.intervalHashes).toEqual(run.intervalHashes)
  expect(again.finalHash).toBe(run.finalHash)

  // 저장을 부른 때마다 고칠 것 없는 저장이 나온다
  expect(saves.length).toBeGreaterThan(5)
  for (const each of saves) {
    const { text, repairs } = encodeSave(each)
    expect(repairs).toEqual([])
    expect(decodeSave(text)).toMatchObject({ status: 'ok', save: each, repairs: [] })
  }
})

test('도중에 저장하고 이어도 끝까지 간다', () => {
  const saves: SaveData[] = []
  runPond({ world, seed: 3, onSave: (save, reason) => reason === 'bell' && saves.push(save) })
  const [first] = saves
  expect(first.bells.rung).toEqual(['poi.sluiceBell'])
  const rest = runPond({ world, seed: 3, save: JSON.parse(JSON.stringify(first)) })
  expect(rest.problems).toEqual([])
  expect(rest.finished).toBe(true)
  expect(rest.save.world.done).toEqual(MAIN)
  expect(playReplay(rest.replay, world).finalHash).toBe(rest.finalHash)
})

test('쓰러져도 되살아나 끝까지 간다', () => {
  // 떼를 쓸며 줍는 생명 방울 덕에 못골에서는 서투른 봇도 거의 쓰러지지 않는다. 그래서 한 번씩 쓰러뜨린다
  const runs = [1, 2, 3].map((seed) =>
    runPond({ world, seed, hand: 'beginner', fallAt: 4_000 * seed }),
  )
  expect(runs.every(({ finished }) => finished)).toBe(true)
  expect(runs.flatMap(({ problems }) => problems)).toEqual([])
  expect(runs.every(({ deaths }) => deaths > 0)).toBe(true)
}, 60_000)
