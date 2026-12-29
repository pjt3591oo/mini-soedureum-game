import { afterAll, beforeAll, expect, test } from 'vitest'
import { enterStage, STAGE_MAPS } from '../../data/world/stages/index.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { SimView } from '../../sim/view.ts'
import { createMusicDirector } from './director.ts'
import type { MusicInput } from './types.ts'

// 쐐기를 박는 문이 있는 스테이지
beforeAll(() => enterStage('stage.charWood'))
afterAll(() => enterStage('stage.pond'))
const { gates } = STAGE_MAPS['stage.charWood'].layout
const gate = gates.find(({ kind }) => kind === 'wedgeGate')?.at ?? { x: 0, z: 0 }
interface Scene {
  place?: MusicInput['place']
  player?: object
  run?: object | null
  events?: readonly string[]
  [part: string]: unknown
}

/** 틱을 흘리며 읽는다 */
function rig() {
  const director = createMusicDirector()
  let tick = 0
  const read = ({
    place = 'region.pondVillage',
    player,
    run,
    events = [],
    ...more
  }: Scene = {}) => {
    const view = {
      time: { tick },
      player: { x: 0, z: 0, motion: 'idle', ...player },
      run:
        run === null
          ? null
          : { threatened: false, altar: null, wedgesDriven: 0, wedge: 'none', ...run },
      ...{ enemies: [], boss: null, wave: null, ending: null, world: {} },
      ...more,
    } as unknown as SimView
    const list = events.map((type) => ({ type, tick })) as unknown as SimEvent[]
    return director.read({ scene: 'game', view, events: list, place })
  }
  const pass = (seconds: number, scene?: Scene) => {
    let plan = read(scene)
    const { events: _, ...rest } = scene ?? {}
    for (let i = 0; i < seconds * 60; i++) {
      tick += 1
      plan = read(rest)
    }
    return plan
  }
  return { director, read, pass }
}
const foe = (more: object = {}) => ({
  enemies: [{ alive: true, aware: true, elite: null, x: 5, z: 0, ...more }],
})

test('제목은 뷰 없이 정하고, 자리의 곡은 2초 머물러야 바뀐다', () => {
  const { director, read, pass } = rig()
  expect(director.read({ scene: 'title', view: null, events: [], place: null }).tune).toBe('title')
  expect(read().tune).toBe('pond')
  expect(pass(1.8, { place: 'region.charWood' }).tune).toBe('pond')
  expect(read({ place: 'region.pondVillage' }).tune).toBe('pond')
  expect(pass(1.8, { place: 'region.charWood' }).tune).toBe('pond')
  expect(pass(0.4, { place: 'region.charWood' })).toMatchObject({
    tune: 'wood',
    at: 'bar',
    fade: 3,
  })
  expect(pass(5, { place: null }).tune).toBe('wood')
  expect(rig().read({ run: null, place: null }).tune).toBe('yard')
})

test('싸움의 겹은 0.25초에 켜지고 5초 뒤에 꺼진다. 가락은 물러난다', () => {
  const { read, pass } = rig()
  expect(read(foe()).layers.battle).toBe(0)
  expect(pass(0.3, foe()).layers).toMatchObject({ battle: 1, melody: 0.5, peril: 0 })
  expect(pass(4.8).layers.battle).toBe(1)
  expect(pass(0.4).layers).toMatchObject({ battle: 0, melody: 1 })
  expect(pass(1, foe({ x: 30 })).layers.battle).toBe(0)
  expect(pass(1, foe({ aware: false })).layers.battle).toBe(0)
  expect(pass(1, foe({ elite: 'elite.chilling' })).layers).toMatchObject({ battle: 1, peril: 1 })
})

test('제단의 끝 파도는 peril까지, 전투 방의 판은 battle만 켠다', () => {
  const altar = (stage: number) => ({ run: { altar: { phase: 'fight', stage, stages: 3 } } })
  expect(rig().pass(1, altar(0)).layers).toMatchObject({ battle: 1, peril: 0 })
  expect(rig().pass(1, altar(2)).layers).toMatchObject({ battle: 1, peril: 1 })
  expect(rig().pass(1, { wave: { phase: 'fight' } }).layers).toMatchObject({ battle: 1, peril: 0 })
})

test('박은 쐐기마다 종이 쌓인다', () => {
  expect(rig().read({ run: { wedgesDriven: 2 } }).layers).toMatchObject({
    ...{ wedgeOne: 1, wedgeTwo: 1, wedgeThree: 0 },
  })
})

test('도편수의 곡은 바로 시작하고 막, 그로기, 멎음을 따른다', () => {
  const boss = (more: object) => ({
    boss: { id: 'boss.greatBellows', phase: 0, health01: 1, groggy01: 0, ...more },
  })
  const { read } = rig()
  expect(read(boss({}))).toMatchObject({ tune: 'greatBellows', at: 'now' })
  expect(read(boss({})).layers).toMatchObject({ melody: 0.8, battle: 1, peril: 0 })
  expect(read(boss({ phase: 1 })).layers).toMatchObject({ melody: 1, peril: 1 })
  expect(read(boss({ groggy01: 0.5 })).layers).toMatchObject({ melody: 0, battle: 0.6 })
  const still = read(boss({ bellows: { stage: 'still' } })).layers
  expect(Object.entries(still).filter(([, level]) => level > 0)).toEqual([['pulse', 1]])
  const tongue = { id: 'boss.bellTongue', health01: 0 }
  expect(read(boss(tongue)).tune).toBe('tongueOne')
  const { read: turn, pass } = rig()
  turn(boss(tongue))
  const second = boss({ ...tongue, phase: 1 })
  expect(turn(second)).toMatchObject({ tune: 'tongueTwo', at: 'bar' })
  // 마디를 기다리는 사이 겹이 바뀌어도 그 자리에서 갈아타지 않는다
  expect(pass(2, second).at).toBe('bar')
  expect(turn(boss({ ...tongue, phase: 1, groggy01: 0.5 })).at).toBe('bar')
  expect(pass(1, second).at).toBe('now')
})

test('도편수가 쓰러지면 6초, 쐐기가 박히면 5초 고요하다', () => {
  const { read, pass } = rig()
  read()
  const dead = { boss: { id: 'boss.charMother', phase: 1, health01: 0, groggy01: 0 } }
  expect(read({ ...dead, events: ['bossSlain'] })).toMatchObject({ tune: null, fade: 2.5 })
  expect(pass(5.8).tune).toBeNull()
  expect(pass(0.4).tune).toBe('pond')
  expect(read({ events: ['wedgeDriven'] })).toMatchObject({ tune: null, fade: 0.8 })
  expect(pass(5.1).tune).toBe('pond')
})

test('끼운 쐐기의 곡은 문 가까이에서 가장 뜨거운 쐐기를 따라 쌓인다', () => {
  const scene = (wedges: string[], far = 5) => ({
    ...{ player: { x: gate.x + far, z: gate.z }, run: { wedge: 'seated' } },
    world: { facilities: { wedges } },
  })
  const { read } = rig()
  expect(read(scene(['cold', 'socket', 'socket'])).tune).toBe('wedge')
  expect(read(scene(['cold', 'socket', 'socket'])).layers).toMatchObject({ base: 1, pulse: 0 })
  expect(read(scene(['driven', 'hot', 'socket'])).layers).toMatchObject({ melody: 1, peril: 0 })
  expect(read(scene(['driven', 'driven', 'bright'])).layers.peril).toBe(1)
  expect(read(scene(['cold'], 20)).tune).toBe('pond')
})

test('쓰러지면 바탕만, 엔딩은 잇다가 고요해지고 끝에 제 곡이 온다', () => {
  const { read } = rig()
  const dead = read({ player: { motion: 'dead' } })
  expect(dead).toMatchObject({ tune: 'pond', layers: { base: 0.6, melody: 0, pulse: 0 } })
  expect(read({ ending: { step: 'quench' } })).toMatchObject({
    tune: 'pond',
    layers: { base: 0.4 },
  })
  expect(read({ ending: { step: 'striking' } }).tune).toBeNull()
  expect(read({ ending: { step: 'done' } }).tune).toBe('ending')
})
