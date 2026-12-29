import { expect, test } from 'vitest'
import { XP_TO_NEXT } from '../data/levels.ts'
import { STAGE_MAPS } from '../data/world/stages/index.ts'
import type { EnemyView, SimView } from '../sim/view.ts'
import type { PondProgress } from './goals.ts'
import { createPondBridge, eliteOf, levelShare } from './pondBridge.ts'
import { reviveLine, scarLine } from './pondResult.ts'

const START: PondProgress = {
  coldGateOpen: false,
  bells: [],
  chests: [],
  done: [],
  rackTaken: false,
  wedge: 'none',
  stage: { cleared: [] },
}
test('경험치 막대는 다 차기 전에 가득으로 보이지 않는다', () => {
  expect(levelShare(1, 0)).toBe(0)
  expect(levelShare(1, XP_TO_NEXT[0] - 1)).toBe(0.99)
  expect(levelShare(12, 0)).toBe(1)
})

const enemy = (x: number, over: Partial<EnemyView> = {}) =>
  ({
    alive: true,
    id: 'enemy.shambler',
    elite: 'elite.echoing',
    health01: 0.5,
    x,
    z: 0,
    ...over,
  }) as EnemyView
const viewOf = (tick: number, ...enemies: EnemyView[]) =>
  ({ time: { tick }, player: { x: 0, z: 0 }, world: { gates: {} }, enemies }) as unknown as SimView

test('가까운 정예 하나만 띄운다', () => {
  expect(eliteOf(viewOf(0, enemy(9), enemy(4, { health01: 0.001 })))).toEqual({
    mod: 'elite.echoing',
    enemy: 'enemy.shambler',
    health01: 0.005,
  })
  expect(eliteOf(viewOf(0, enemy(15), enemy(3, { elite: null }), enemy(2, { alive: false })))).toBe(
    null,
  )
})

test('알림은 sim의 시간으로 꺼진다', () => {
  const { hud, publish, levelUp, saved } = createPondBridge()
  const now = { level: 3, xp: 0, progress: START, use: null, useLocked: null }
  publish(viewOf(600), now)
  levelUp(3, true)
  saved('saved')
  publish(viewOf(600 + 119), now)
  expect([hud.levelUp.value, hud.save.value]).toEqual([3, 'saved'])
  publish(viewOf(600 + 120), now)
  expect([hud.levelUp.value, hud.save.value]).toEqual([3, 'none'])
  publish(viewOf(600 + 240), now)
  expect(hud.levelUp.value).toBe(0)
})

test('부활하는 곳', () => {
  expect(reviveLine('poi.sluiceBell')).toBe('물목 종에서 다시 일어난다')
  expect(reviveLine(null)).toBe('시작 못에서 다시 일어난다')
  expect(reviveLine('poi.ashBell', 'boss.charMother')).toBe('숯어미 터의 어귀에서 다시 일어난다')
  expect(reviveLine('poi.stepBell', 'boss.greatBellows')).toBe('큰풀무 터의 어귀에서 다시 일어난다')
  expect(scarLine('boss.greatBellows', 0)).toBe(null)
  expect(scarLine(null, 20)).toBe(null)
  expect(scarLine('boss.greatBellows', 20)).toContain('큰풀무의 생명이 20%')
})

test('제단의 파도를 버티는 동안에는 화살표를 거둔다', () => {
  const { hud, publish } = createPondBridge()
  const now = { level: 1, xp: 0, progress: START, use: null, useLocked: null }
  const view = { ...viewOf(0), player: { x: 460, z: 980 } }
  publish({ ...view, run: { altar: null, done: [] } } as unknown as SimView, now)
  expect(hud.goalWay.value).not.toBe('')
  publish({ ...view, run: { altar: { wave: 1 }, done: [] } } as unknown as SimView, now)
  expect(hud.goalWay.value).toBe('')
})

test('도편수와 싸우는 동안에는 막대와 판과 재바람을 띄우고 화살표와 정예를 거둔다', () => {
  const { hud, publish } = createPondBridge()
  const now = { level: 6, xp: 0, progress: START, use: null, useLocked: null }
  const boss = {
    ...{ id: 'boss.charMother', health01: 0.503, plates: 2, platesMax: 3, phase: 0 },
    ...{ wind01: 0.5, groggy01: 0, guard01: 0.5 },
  }
  const view = { ...viewOf(0, enemy(4)), player: { x: 0, z: 0 } }
  publish({ ...view, boss } as unknown as SimView, now)
  expect([hud.boss.value, hud.bossHealth.value, hud.bossPlates.value]).toEqual([
    ...['boss.charMother', 0.505, 2],
  ])
  expect([hud.bossWind.value, hud.elite.value, hud.goalWay.value]).toEqual([0.5, '', ''])
  expect(hud.bossGuard.value).toBe(0.5)
  publish({ ...view, boss: null } as unknown as SimView, now)
  expect([hud.boss.value, hud.elite.value]).toEqual([null, 'elite.echoing|enemy.shambler'])
})

test('고비를 넘긴 줄은 5초 뒤에 거둔다', () => {
  const { hud, publish, pass } = createPondBridge()
  const now = { level: 1, xp: 0, progress: START, use: null, useLocked: null }
  publish(viewOf(60), now)
  pass('pond')
  publish(viewOf(60 + 299), now)
  expect(hud.passage.value).toBe('pond')
  publish(viewOf(60 + 300), now)
  expect(hud.passage.value).toBe(null)
})

test('깎인 채 시작한 싸움은 시작할 때의 상처만 적고, 큰풀무는 바람의 단계를 알린다', () => {
  const { hud, publish } = createPondBridge()
  const now = { level: 6, xp: 0, progress: START, use: null, useLocked: null }
  const boss = {
    ...{ id: 'boss.greatBellows', health01: 0.8, plates: 3, platesMax: 3, phase: 0 },
    ...{ wind01: 0, groggy01: 0, guard01: 0, bellows: { stage: 'blow', stage01: 0.25 } },
  }
  const show = (each: unknown) => publish({ ...viewOf(0), boss: each } as unknown as SimView, now)
  show(boss)
  expect([hud.bossScar.value, hud.bellows.value, hud.bellows01.value]).toEqual([20, 'blow', 0.25])
  show({ ...boss, health01: 0.3, bellows: { stage: 'still', stage01: 0 } })
  expect([hud.bossScar.value, hud.bellows.value]).toEqual([20, 'still'])
  show(null)
  show({ ...boss, health01: 1 })
  expect(hud.bossScar.value).toBe(0)
})

test('할 일과 가는 쪽을 함께 알리고, 도편수와 싸우는 동안에는 가리키지 않는다', () => {
  const { hud, publish } = createPondBridge()
  const { start } = STAGE_MAPS['stage.pond'].layout
  const now = { level: 3, xp: 0, progress: START, use: null, useLocked: null }
  const view = { ...viewOf(0), player: { ...start } } as unknown as SimView
  publish(view, now)
  expect(hud.goal.value).toBe('coldGate')
  expect(hud.goalWay.value).toMatch(/^-?\d+:\d+$/)
  publish({ ...view, boss: { id: 'boss.millWheel' } } as unknown as SimView, now)
  expect(hud.goalWay.value).toBe('')
})
