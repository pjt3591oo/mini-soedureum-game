import { beforeEach, expect, test } from 'vitest'
import { journeyOf } from '../data/journey.ts'
import { enterStage, STAGE_MAPS } from '../data/world/stages/index.ts'
import type { StageId } from '../shared/stages.ts'
import type { SimEvent } from '../shared/types.ts'
import { createArenaWorld } from '../sim/arena/world.ts'
import { HINT_IDS } from '../sim/save/catalog.ts'
import { createSim } from '../sim/sim.ts'
import type { SimViewData } from '../sim/view.ts'
import { createHints, HINTS, LOOSE_HINTS } from './hints.ts'

beforeEach(() => enterStage('stage.pond'))

/** 전투 방의 첫 화면을 베껴 고쳐 쓴다 */
function setup(seen?: string[]) {
  const { view } = createSim({ runSeed: 1, world: createArenaWorld() })
  const { player, time, wave } = view
  const copy = structuredClone({
    x: player.x,
    z: player.z,
    health: player.health,
    healthMax: player.healthMax,
    flask: { ...player.flask },
    boil: { ...player.boil },
    skills: player.skills.map((each) => ({ ...each })),
    tempers: [...player.tempers],
  })
  const scene = {
    ...view,
    time: { ...time, tick: 0 },
    player: { ...copy, motion: 'idle', band: 'black', quenchTarget: null },
    wave: { ...wave },
    enemies: [] as unknown[],
    hazards: [] as unknown[],
  } as unknown as SimViewData
  const hints = createHints(seen)
  const at = (tick: number, ...events: Partial<SimEvent>[]) => {
    scene.time.tick = tick
    return hints.update(scene, events as SimEvent[])
  }
  return { scene, at, hints }
}

test('걷기를 알리고, 걸으면 거둔 뒤 적이 다가오면 때리기를 알린다', () => {
  const { scene, at } = setup()
  expect(at(0)).toBe('hint.move')
  scene.player.x += 4
  expect(at(30)).toBeNull()
  scene.enemies = [{ alive: true, x: scene.player.x + 5, z: scene.player.z }] as never
  expect(at(40)).toBeNull()
  expect(at(80)).toBe('hint.lightAttack')
  expect(at(90, { type: 'hitLanded', source: 'light' })).toBeNull()
  expect(at(900)).toBeNull()
})

test('하지 않으면 8초 뒤에 사라지고 한 번만 더 뜬다', () => {
  const { at } = setup()
  expect(at(0)).toBe('hint.move')
  expect(at(479)).toBe('hint.move')
  expect(at(480)).toBeNull()
  expect(at(525)).toBe('hint.move')
  expect(at(1005)).toBeNull()
  expect(at(2000)).toBeNull()
})

test('담금은 다른 안내를 밀어내고, 끓음은 담금까지 밀어낸다', () => {
  const { scene, at } = setup()
  expect(at(0)).toBe('hint.move')
  scene.player.band = 'red'
  scene.player.quenchTarget = { index: 0, gen: 0 }
  expect(at(10)).toBe('hint.quench')
  scene.player.boil.state = 'running'
  expect(at(20)).toBe('hint.boil')
  expect(at(30, { type: 'quenched', executed: false }, { type: 'boilEnded' })).toBeNull()
})

test('뚜껑에 막히면 때리라는 안내를 거두고, 담금과 못물병보다 먼저 깨는 법을 알린다', () => {
  const { scene, at } = setup()
  at(0)
  scene.player.x += 4
  at(5)
  scene.enemies = [{ alive: true, shield: true, x: scene.player.x + 1, z: scene.player.z }] as never
  expect(at(50)).toBe('hint.lightAttack')
  expect(at(60, { type: 'hitBlocked' })).toBe('hint.shield')
  scene.player.health = 1
  scene.player.band = 'red'
  scene.player.quenchTarget = { index: 0, gen: 0 }
  expect(at(300)).toBe('hint.shield')
  expect(at(310, { type: 'shieldBroken' })).toBe('hint.quench')
})

test('사라진 담금 안내는 다른 안내에 자리를 내준 뒤에 다시 뜬다', () => {
  const { scene, at } = setup()
  scene.player.x += 4
  at(0)
  scene.player.band = 'red'
  scene.player.quenchTarget = { index: 0, gen: 0 }
  expect(at(50)).toBe('hint.quench')
  scene.player.health = 1
  expect(at(530)).toBeNull()
  expect(at(575)).toBe('hint.flask')
  expect(at(1009)).toBe('hint.flask')
  expect(at(1010)).toBe('hint.quench')
})

test('강공격을 덜 모으고 놓으면 끝까지 모으라고 알린다. 구르기로 끊은 것은 아니다', () => {
  const run = (after: string) => {
    const { scene, at } = setup()
    at(0)
    scene.player.x += 4
    at(30)
    Object.assign(scene.player, { motion: 'charge', charge01: 0.5 })
    at(200)
    Object.assign(scene.player, { motion: after, charge01: 0 })
    return [at(210), at(260)]
  }
  expect(run('idle')).toContain('hint.charge')
  expect(run('roll')).not.toContain('hint.charge')
})

test('쇠문과 종의 안내는 곁에 있는 동안 떠 있고, 떠나면 거두고 돌아오면 다시 뜬다', () => {
  const { scene, at } = setup(['hint.move'])
  const gate = STAGE_MAPS['stage.pond'].layout.gates.find(({ kind }) => kind === 'coldGate')
    ?.at ?? { x: 0, z: 0 }
  const run = {
    coldGateOpen: false,
    bells: [],
    rattles: [],
    skills: [],
    itemsTaken: 0,
    use: null as unknown,
  }
  Object.assign(scene, { run })
  Object.assign(scene.player, { x: gate.x + 3, z: gate.z })
  expect(at(100)).toBe('hint.gateHeat')
  expect(at(2000)).toBe('hint.gateHeat')
  Object.assign(scene.player, { band: 'red' })
  expect(at(2010)).toBeNull()
  expect(at(2060)).toBe('hint.gateBreak')
  scene.player.x = gate.x + 40
  expect(at(2070)).toBeNull()
  scene.player.x = gate.x + 3
  expect(at(2120)).toBe('hint.gateBreak')
  expect(at(2130, { type: 'gateOpened' })).toBeNull()
  run.coldGateOpen = true
  run.use = { kind: 'bell' }
  expect(at(2200)).toBe('hint.sideBell')
  expect(at(2210, { type: 'bellRung' })).toBeNull()
  expect(at(2300)).toBeNull()
})

test('쐐기는 끼우고, 두드려 달구고, 희게 달궈지면 모아 박으라고 차례로 알린다', () => {
  const { scene, at } = setup(['hint.move'])
  enterStage('stage.charWood')
  const { socket } = journeyOf(STAGE_MAPS['stage.charWood'])
  if (!socket) throw new Error('받침이 없다')
  const run = { bells: [], rattles: [], skills: [], itemsTaken: 0, wedge: 'held', wedgesDriven: 0 }
  Object.assign(scene, { run: { ...run, use: { kind: 'wedge' } } })
  Object.assign(scene.player, { x: socket.x, z: socket.z + 1.3 })
  expect(at(0)).toBe('hint.wedge')
  Object.assign(scene, { run: { ...run, use: null, wedge: 'seated' } })
  expect(at(10, { type: 'wedgeSeated' })).toBeNull()
  expect(at(60)).toBe('hint.driveWedge')
  scene.player.band = 'white'
  expect(at(70)).toBeNull()
  expect(at(120)).toBe('hint.strikeWedge')
  expect(at(130, { type: 'wedgeDriven' })).toBeNull()
  expect(at(200)).toBeNull()
})

test('숯어미와 싸우면 외피판과 재바람을 알린다. 재바람은 떠 있던 것을 밀어낸다', () => {
  const { scene, at } = setup(['hint.move', 'hint.quench'])
  const boss = { id: 'boss.charMother', plates: 3, wind01: 0 }
  Object.assign(scene, { boss })
  scene.player.band = 'red'
  expect(at(0)).toBe('hint.shellPlate')
  // 첫 재바람은 600틱에 분다. 읽을 틈을 두고 4초 전에 뜬다
  expect(at(359)).toBe('hint.shellPlate')
  expect(at(360)).toBe('hint.ashWind')
  expect(at(600)).toBe('hint.ashWind')
  expect(at(841)).toBeNull()
  expect(at(910)).toBe('hint.shellPlate')
  expect(at(920, { type: 'quenched', executed: false, platesBroken: 2 })).toBeNull()
})

test('저장에 적힌 안내는 다시 띄우지 않는다', () => {
  const { at, hints } = setup(['hint.move', '없는 안내'])
  expect(at(0)).toBeNull()
  expect(hints.known()).toEqual(['hint.move'])
})

test('띄우는 안내는 모두 저장이나 저장 곁에 적을 수 있다', () => {
  const lost = HINTS.map(({ id }) => id).filter((id) => !HINT_IDS.includes(id))
  // 저장의 표에 없는 것은 app이 저장 곁에 적는다. 표에 더했으면 여기서 지운다
  expect(lost.toSorted()).toEqual([...LOOSE_HINTS].sort())
})

test('나방 안내는 떼가 화면 안에 들어온 뒤에 뜬다', () => {
  const { scene, at } = setup(['hint.move'])
  const { x, z } = scene.player
  Object.assign(scene, { moths: [{ alive: true, x: x + 9, z }] })
  expect(at(0)).toBeNull()
  Object.assign(scene, { moths: [{ alive: true, x: x + 6, z }] })
  expect(at(10)).toBe('hint.moths')
})

test('쐐기를 두드리라는 안내는 이 땅의 받침 앞에서만 뜬다', () => {
  enterStage('stage.slagFlat')
  const socketOf = (id: StageId) => journeyOf(STAGE_MAPS[id]).socket
  const { scene, at } = setup(['hint.move'])
  const run = { bells: [], rattles: [], skills: [], itemsTaken: 0, wedge: 'seated' }
  Object.assign(scene, { run: { ...run, wedgesDriven: 1, use: null } })
  Object.assign(scene.player, socketOf('stage.charWood'))
  expect(at(0)).toBeNull()
  Object.assign(scene.player, socketOf('stage.slagFlat'))
  expect(at(10)).toBe('hint.driveWedge')
})

test('큰풀무와 싸우면 바람을 가리는 법을, 멎으면 모루를 알린다. 재바람은 알리지 않는다', () => {
  const { scene, at } = setup(['hint.move', 'hint.shellPlate'])
  const boss = { id: 'boss.greatBellows', plates: 3, bellows: { stage: 'lead' } }
  Object.assign(scene, { boss })
  expect(at(0)).toBe('hint.shelter')
  expect(at(481)).toBeNull()
  Object.assign(scene, { boss: { ...boss, bellows: { stage: 'still' } } })
  expect(at(540)).toBe('hint.anvil')
  expect(at(550, { type: 'anvilStruck' })).toBeNull()
  expect(at(900)).toBeNull()
})

test('기름 자리, 쇠침꾼, 덩이쇠, 바람 구간을 처음 만나면 알린다', () => {
  const first = (change: (scene: SimViewData) => void) => {
    const { scene, at } = setup(['hint.move', 'hint.lightAttack'])
    change(scene)
    return at(0)
  }
  const foe = (id: string, away: number) => (scene: SimViewData) => {
    scene.enemies = [{ alive: true, id, x: scene.player.x + away, z: scene.player.z }] as never
  }
  expect(first(foe('enemy.needler', 12))).toBe('hint.needler')
  expect(first(foe('enemy.needler', 20))).toBeNull()
  expect(first(foe('enemy.lump', 6))).toBe('hint.lump')
  expect(first(({ player }) => Object.assign(player, { drain: 'windZone' }))).toBe('hint.coolDrain')
  expect(
    first((scene) => {
      const { x, z } = scene.player
      Object.assign(scene, { fields: [{ alive: true, kind: 'oilPatch', x: x + 3, z }] })
    }),
  ).toBe('hint.oil')
})

test('칸보다 스킬이 많아지면 바꿔 드는 법을 알리고, 바꿔 들면 거둔다', () => {
  const { scene, at, hints } = setup(['hint.move'])
  const run = { bells: [], rattles: [], itemsTaken: 0, wedge: 'none', wedgesDriven: 1, use: null }
  const skills = ['skill.anvilStance', 'skill.bellowsBreath', 'skill.ringIron']
  Object.assign(scene, { run: { ...run, skills, threatened: false } })
  expect(at(0)).toBeNull()
  Object.assign(scene, {
    run: { ...run, skills: [...skills, 'skill.sparkCast'], threatened: false },
  })
  Object.assign(scene, { boss: { id: 'boss.cauldronKeeper', plates: 3 } })
  expect(at(5)).not.toBe('hint.equipSkill')
  Object.assign(scene, { boss: null })
  expect(at(10)).toBe('hint.equipSkill')
  hints.learn('hint.equipSkill')
  expect(at(20)).toBeNull()
})

test('지도, 문양, 길잡이 빛은 조용할 때 차례로 알린다', () => {
  const { scene, hints } = setup(['hint.move'])
  const run = {
    bells: [] as string[],
    skills: [],
    rattles: [],
    threatened: false,
    growth: null as unknown,
  }
  Object.assign(scene, { run })
  let tick = 0
  const at = (guided = false) => {
    scene.time.tick = tick += 600
    return hints.update(scene, [], guided)
  }
  expect(at()).toBeNull()
  run.bells = ['poi.gateBell']
  run.threatened = true
  expect(at()).toBeNull()
  run.threatened = false
  expect(at()).toBe('hint.map')
  hints.learn('hint.map')
  expect(at()).toBeNull()
  run.growth = { nextEngraving: 0, engravings: [null, null, null] }
  expect(at()).toBe('hint.engraving')
  run.growth = { nextEngraving: null, engravings: ['engraving.any', null, null] }
  expect(at()).toBeNull()
  expect(at(true)).toBe('hint.guideLight')
})
