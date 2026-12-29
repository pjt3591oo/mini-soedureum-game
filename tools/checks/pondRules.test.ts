// 못골의 진행 규칙(01의 7.2·8.5·11~13·15절, 02의 8.3절, 06의 12절)을 실제 배치 위에서 본다.
// 자리를 옮기고 적을 부르는 데만 디버그 명령을 쓴다. 명령만으로 끝까지 가는 것은 bots/pondRun.test.ts가 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { PACK } from '../../src/data/packs.ts'
import { DROP, ECHO, SAVE_EVERY_TICKS, USE } from '../../src/data/places.ts'
import { FLASK, HEAT, PLAYER_SPEED, SAFE } from '../../src/data/player.ts'
import { SPREE } from '../../src/data/spree.ts'
import { isStageOpen } from '../../src/data/stages.ts'
import { ALTAR, ALTAR_WAVES } from '../../src/data/waves.ts'
import { POND_PACKS } from '../../src/data/world/pondPacks.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { GoalId } from '../../src/shared/goals.ts'
import { BAG_SLOTS } from '../../src/shared/growthLimits.ts'
import { hash } from '../../src/shared/hash.ts'
import type { PoiId, SkillId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import type {
  Command,
  DeepReadonly,
  Item,
  MenuCommand,
  SimEvent,
  Vec2,
} from '../../src/shared/types.ts'
import { insideFrame } from '../../src/sim/ai/attacks.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { randomSave } from '../../src/sim/save/randomSave.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openWorld } from '../../src/sim/world/land.ts'
import { openStage } from '../bots/storyRun.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = openStage('stage.pond')
})

const BELL = { x: 374, z: 881.6 }
const PADDY_BELL = STAGE_MAPS['stage.pond'].layout.usables?.find(
  ({ kind, poi }) => kind === 'bell' && poi === 'poi.paddyBell',
) as Vec2
const CHEST = { x: 632.5, z: 829 }
const VAT = { x: 498.2, z: 907.8 }
const ALTAR_AT = { x: 496.6, z: 763.4 }
const RACK = { x: 508, z: 753.5 }

type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

function stage(save?: SaveData, on: GeneratedWorld = world) {
  let state: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world: on, save },
    trace: (now) => {
      state = now
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(on)
  let events: SimEvent[] = []
  const problems: string[] = []
  const step = (...commands: Command[]) => {
    sim.step(commands)
    events = [...sim.drainEvents()]
    // 열기를 디버그로 낮춘 틱에는 줄어든 까닭이 이벤트에 없다
    const forced = commands.some((each) => each.type === 'debug' && each.op === 'heat')
    if (state) {
      const found = invariants(state, events)
      problems.push(...found.filter((each) => !forced || !each.includes('까닭 없이')))
    }
    return events
  }
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
  const it = {
    ...{ sim, run, player, problems, recorded, step },
    get state() {
      if (!state) throw new Error('첫 틱이 없다')
      return state
    },
    of: <T extends SimEvent['type']>(type: T) =>
      events.filter((each): each is Of<T> => each.type === type),
    /** 지나간 이벤트를 모두 모아 준다 */
    wait(ticks: number, ...commands: Command[]): SimEvent[] {
      const all = [...step(...commands)]
      for (let i = 1; i < ticks; i++) all.push(...step())
      return all
    },
    menu(command: MenuCommand): SimEvent[] {
      sim.applyPaused([command])
      return [...sim.drainEvents()]
    },
    /** 둘레의 적을 모두 치우고 안전해질 때까지 기다린다 */
    calm() {
      for (let i = 0; i < 600; i++) {
        step({ type: 'debug', op: 'kill' })
        if (run.safe) break
      }
      expect(run.safe).toBe(true)
    },
    go(at: Vec2) {
      step({ type: 'debug', op: 'teleport', ...at })
      it.calm()
    },
    /** 감지한 적을 곁에 세운다. 그 칸의 번호를 준다 */
    threaten(): number {
      it.foe(8, 'water', false)
      for (let i = 0; i < 300 && run.safe; i++) step()
      expect(run.safe).toBe(false)
      return sim.view.enemies.findIndex(({ alive, health01 }) => alive && health01 > 0)
    },
    /** 쓰고 그 틱의 이벤트를 준다 */
    use: () => step({ type: 'use' }),
    foe: (away: number, medium: 'water' | 'ash' = 'water', passive = true) =>
      step({
        ...{ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', medium, passive },
        ...{ x: player.x + away, z: player.z },
      }),
  }
  return it
}
const typesOf = (events: readonly SimEvent[]) => events.map(({ type }) => type)
const aimAt = ({ x, z }: Vec2): Command => ({
  ...{ type: 'aim', x: Math.round(x * AIM_STEPS_PER_METER) },
  z: Math.round(z * AIM_STEPS_PER_METER),
})
const item = (itemLevel: number, slot: Item['slot'] = 'slot.tongGloves'): Item => ({
  ...{ slot, tier: 'blackIron', itemLevel, affixes: [] },
})
/** 식은 쇠문이 열리고 물목 종을 울린 저장 */
function begun(change: (save: SaveData) => void = () => {}): SaveData {
  const save = createNewSave(7)
  save.world.coldGateOpen = true
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.sluiceBell']
  save.world.done = ['poi.sluiceBell']
  save.tutorial.boilUnlocked = true
  save.stage = { now: 'stage.pond', cleared: [], away: {} }
  change(save)
  return save
}

/** 앞의 셋을 깨고 식은 능선에 든 저장 */
const onRidge = () =>
  begun((save) => {
    save.stage = { now: 'stage.coldRidge', cleared: STAGE_IDS.slice(0, 3), away: {} }
    save.foremen = { beaten: ['boss.cauldronKeeper', 'boss.charMother'], wedgesDriven: 2 }
  })

/** 물레 야영지 무리(`pack.pondMill`)의 정예가 저장에 남기는 번호. 둘레의 채움 무리에도 정예가 있다 */
const MILL_ELITE = 13889

describe('손으로 놓은 무리', () => {
  test.each(STAGE_IDS)('%s: 생성점이 배치와 같고 난수로 뽑지 않는다', (id) => {
    const placed = (STAGE_MAPS[id].layout.handPacks ?? []).map((each) => each.id)
    const spawned = openStage(id).spawns.map(({ pack }) => pack)
    expect(spawned.sort()).toEqual(placed.sort())
  })

  test.each(STAGE_IDS)('%s: 어느 쪽에서 다가가도 화면 안에서 깨어나지 않는다', (id) => {
    // 01의 9.2절. 무리의 가운데에서 40 m가 되는 순간 화면 안쪽(01의 4.6절)에 선 적이 없어야 한다
    const seen: string[] = []
    for (const { pack, x, z, members } of openStage(id).spawns) {
      for (let degrees = 0; degrees < 360; degrees += 2) {
        const player = {
          x: x + 40 * Math.cos((degrees * Math.PI) / 180),
          z: z + 40 * Math.sin((degrees * Math.PI) / 180),
        }
        if (members.some((each) => insideFrame(player, each))) {
          seen.push(`${pack} ${degrees}도`)
          break
        }
      }
    }
    expect(seen).toEqual([])
    expect(PACK.wakeDistance).toBe(40)
  })

  test('버팀벽 야영지의 쇠침꾼은 위 단에 서고, 북쪽에서 와도 화면 밖에서 깨어난다', () => {
    const it = stage(onRidge(), openStage('stage.coldRidge'))
    const spots = [
      { x: 393, z: 214.5 },
      { x: 386.5, z: 213.5 },
    ]
    const shown = () =>
      it.sim.view.enemies.filter((each) => each.alive && spots.some((at) => distance(each, at) < 1))
    let woke = -1
    for (let z = 160; z < 214 && woke < 0; z += 0.5) {
      it.step({ type: 'debug', op: 'teleport', x: 392, z })
      if (shown().length === 0) continue
      woke = z
      expect(shown()).toHaveLength(2)
      expect(shown().map(({ id }) => id)).toEqual(['enemy.needler', 'enemy.needler'])
      for (const each of shown()) expect(insideFrame(it.player, each)).toBe(false)
    }
    expect(woke).toBeGreaterThan(170)
  })

  test('가운데에서 멀리 놓인 적이 쫓는 동안은 불변식이 울리지 않고, 놓아주고도 남으면 울린다', () => {
    const ridge = openStage('stage.coldRidge')
    const it = stage(onRidge(), ridge)
    it.go({ x: 385, z: 214 })
    const state = it.state as SimState
    const land = state.land
    if (!land) throw new Error('땅이 없다')
    const pack = ridge.spawns.findIndex((each) => each.pack === 'pack.buttressYard')
    const { x, z } = ridge.spawns[pack]
    // 무리의 가운데에서 61 m, 가장 가까운 적의 생성점에서는 59 m
    const player = { x: x - 61, z }
    const check = createInvariants(ridge)
    const broken = (homeX: number) => {
      const enemies = { ...state.enemies, items: [...state.enemies.items] }
      const slot = enemies.items.findIndex(({ alive }) => !alive)
      const foe = Object.assign(Object.create(Object.getPrototypeOf(enemies.items[slot])), {
        ...enemies.items[slot],
        ...{ alive: true, id: 'enemy.shambler', health: 1, healthMax: 1, aware: true },
        ...{ x: x - 30, z, homeX, homeZ: z },
      })
      enemies.items[slot] = foe
      const owners = land.owners.map((each, i) => (i === slot ? { pack, member: 0 } : each))
      const packs = land.packs.map((each, i) =>
        i === pack ? { ...each, awake: true, dead: 0 } : each,
      )
      const spoiled = {
        ...state,
        ...{ enemies, land: { ...land, owners, packs } },
        player: Object.assign(
          Object.create(Object.getPrototypeOf(state.player)),
          state.player,
          player,
        ),
      } as unknown as SimState
      const found = new Set<string>()
      for (let i = 0; i < 900; i++) for (const each of check(spoiled, [])) found.add(each)
      return [...found].filter((each) => each.includes(`떠난 ${pack}번`))
    }
    expect(broken(x - 3)).toEqual([])
    expect(broken(x)).not.toEqual([])
  })

  test('적힌 생명과 방향으로 깨어나고, 보는 쪽을 정한 적은 돌아다니지 않는다', () => {
    const it = stage(begun())
    const lone = POND_PACKS.find(({ id }) => id === 'pack.pondLoneLid')
    if (!lone) throw new Error('없다')
    it.step({ type: 'debug', op: 'teleport', x: lone.at.x - 22, z: lone.at.z })
    it.step()
    const lid = () =>
      it.sim.view.enemies.find(
        (each) => each.alive && each.id === 'enemy.lidbearer' && distance(each, lone.at) < 2,
      )
    const { facing } = lone.members[0]
    expect(facing).toBeDefined()
    expect(lid()?.facing).toBeCloseTo(facing ?? 0)
    const at = { ...(lid() as Vec2) }
    it.wait(300)
    expect(lid()).toMatchObject({ x: at.x, z: at.z })
    expect(lid()?.facing).toBeCloseTo(facing ?? 0)

    const hurt = stage()
    const gatePack = POND_PACKS.find(({ id }) => id === 'pack.pondGate')
    if (!gatePack) throw new Error('없다')
    hurt.step({ type: 'debug', op: 'teleport', x: gatePack.at.x - 20, z: gatePack.at.z + 12 })
    hurt.step()
    expect(hurt.sim.view.enemies.filter((e) => e.alive && e.health01 === 0.5)).toHaveLength(1)
  })
})

test('문설주가 선 칸을 길찾기가 막힌 것으로 안다. 문이 열려도 남고 가운데는 지난다', () => {
  const it = stage(begun())
  it.step()
  const live = openWorld(world, it.state.land)
  const { at } = world.land.layout.gates.find(({ kind }) => kind === 'coldGate') ?? { at: BELL }
  expect(live.walk.clearanceAt(at.x, at.z)).toBeGreaterThan(0)
  const across = [-2.4, 2.4].map((away) => ({
    x: at.x + away * Math.SQRT1_2,
    z: at.z + away * Math.SQRT1_2,
  }))
  for (const post of across) {
    expect(world.walk.clearanceAt(post.x, post.z)).toBeGreaterThan(0)
    expect(live.walk.clearanceAt(post.x, post.z)).toBe(0)
  }
})

describe('가르침의 제한', () => {
  test('첫 곁종 전에는 990을 넘지 못해 끓지 않고, 울리면 끓는다', () => {
    const it = stage()
    it.step({ type: 'debug', op: 'heat', value: 1_000 })
    // 때린 적이 없어 같은 틱에 1이 식는다
    expect(it.player.heat).toBe(HEAT.maxBeforeBell - 1)
    expect(it.player.boil.state).toBe('none')
    it.go(BELL)
    expect(typesOf(it.use())).toContain('bellRung')
    it.step({ type: 'debug', op: 'heat', value: 1_000 })
    expect(it.player.heat).toBe(HEAT.max)
    expect(it.player.boil.state).not.toBe('none')
  })

  test('스킬 칸은 얻기 전에 비어 있고 눌러도 아무 일이 없다', () => {
    const it = stage()
    it.step()
    expect(it.player.skills.map(({ id }) => id)).toEqual([null, null, null])
    expect(it.step({ type: 'skill', slot: 0 })).toEqual([])
    expect(it.run.skills).toEqual([])
  })
})

describe('식은 쇠문', () => {
  const at = { x: 411, z: 913 }
  const door = { x: 412, z: 912 }
  const heavy = (it: ReturnType<typeof stage>) => {
    const all = [...it.step(aimAt(door), { type: 'heavy', phase: 'press' })]
    while (it.player.charge01 < 1) all.push(...it.step())
    all.push(...it.wait(40, { type: 'heavy', phase: 'release' }))
    return all
  }

  test('약공격이 열기를 주고 열이 번졌다 식는다. 약공격으로는 열리지 않는다', () => {
    const it = stage()
    it.go(at)
    it.step({ type: 'debug', op: 'heat', value: 400 })
    const events = [...it.step(aimAt(door), { type: 'light', down: true }), ...it.wait(30)]
    const struck = events.filter((each): each is Of<'gateStruck'> => each.type === 'gateStruck')
    expect(struck[0]).toMatchObject({ gate: 'gate.cold', heat: 2, heavy: false })
    expect(it.player.heat).toBeGreaterThan(400)
    expect(it.run.safe).toBe(false)
    expect(it.run.coldGateOpen).toBe(false)
    const { facilities } = it.sim.view.world
    expect(facilities?.gateHeat['gate.cold']).toBe(2)
    it.step({ type: 'light', down: false })
    it.wait(700)
    expect(facilities?.gateHeat['gate.cold']).toBe(0)
  })

  test('흑열의 강공격은 달구기만 하고 적열의 강공격이 연다', () => {
    const it = stage()
    it.go(at)
    it.step({ type: 'debug', op: 'heat', value: 0 })
    const cold = heavy(it)
    expect(typesOf(cold)).toContain('gateStruck')
    expect(typesOf(cold)).not.toContain('gateOpened')
    // 이 타격이 준 열기로 적열이 되어도 때리기 전의 열색을 본다
    it.step({ type: 'debug', op: 'heat', value: 240 })
    expect(typesOf(heavy(it))).not.toContain('gateOpened')
    it.step({ type: 'debug', op: 'heat', value: 320 })
    expect(heavy(it)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'gateOpened' }),
        expect.objectContaining({ type: 'saveRequested', reason: 'gate' }),
      ]),
    )
    expect(it.sim.view.world.gates['gate.cold']).toBe(true)
    expect(it.sim.exportSave().world.coldGateOpen).toBe(true)
    expect(it.problems).toEqual([])
  })
})

describe('곁종', () => {
  test('안전할 때만 울린다. 잠겼으면 막는 적을 알린다', () => {
    const it = stage()
    it.go(BELL)
    expect(it.run.use).toEqual({ kind: 'bell', poi: 'poi.sluiceBell', locked: null })
    const index = it.threaten()
    expect(it.run.use).toEqual({ kind: 'bell', poi: 'poi.sluiceBell', locked: 'foe' })
    const [denied] = it.use().filter((each): each is Of<'useDenied'> => each.type === 'useDenied')
    expect(denied).toMatchObject({ intent: 'use', reason: 'locked', blocker: { index } })
    expect(it.run.bells).toEqual([])
  })

  test('울리면 병이 차고 구역이 밝고 저장을 부르고 되살아날 자리가 된다', () => {
    const it = stage()
    it.step({ type: 'flask' })
    it.go(BELL)
    expect(it.player.flask.charges).toBe(FLASK.charges - 1)
    const { districts } = it.sim.view.world
    expect(districts['district.sluice']).toBeNull()
    const events = it.use()
    const { tick } = it.sim.view.time
    expect(typesOf(events)).toEqual(
      expect.arrayContaining(['bellRung', 'poiDone', 'saveRequested']),
    )
    expect(it.of('bellRung')[0]).toMatchObject({
      ...{ bell: 'poi.sluiceBell', district: 'district.sluice' },
    })
    expect(it.of('saveRequested')).toHaveLength(1)
    expect(it.of('pondFinished')).toHaveLength(0)
    expect(it.player.flask.charges).toBe(FLASK.charges)
    expect(districts['district.sluice']).toBe(tick)
    expect(it.run).toMatchObject({ lastTouched: 'poi.sluiceBell', bells: ['poi.sluiceBell'] })
  })

  test('이미 울렸으면 정비를 열고 경험치를 다시 주지 않는다. 다가가기만 해도 닿는다', () => {
    const it = stage(begun((save) => (save.bells.rung = ['poi.jettyBell', 'poi.sluiceBell'])))
    it.go(BELL)
    const { xp, level } = it.run
    it.step({ type: 'flask' })
    it.wait(60)
    expect(typesOf(it.use())).toEqual(['bellServiceOpened', 'saveRequested'])
    expect(it.run).toMatchObject({ xp, level })
    expect(it.player.flask.charges).toBe(FLASK.charges)
    it.step({ type: 'debug', op: 'teleport', x: 744 + USE.touch + 2, z: 900 })
    expect(it.run.lastTouched).toBe('poi.sluiceBell')
    it.step({ type: 'debug', op: 'teleport', x: 744 + USE.touch - 1, z: 900 })
    it.step()
    expect(it.run.lastTouched).toBe('poi.jettyBell')
  })

  test('불이 들어온 구역의 탕도에서 더 빠르다', () => {
    const speed = (it: ReturnType<typeof stage>) => {
      const [road] = world.land.layout.roads
      const from = road.points.find(({ x, z }) => world.land.districtAt(x, z) === 'district.sluice')
      if (!from) throw new Error('물목 구역에 탕도가 없다')
      it.step({ type: 'debug', op: 'gate', id: 'gate.cold', open: true })
      it.go(from)
      // 길가의 무리를 치우며 오른 몰아치기의 단이 끊길 때까지 기다린다
      it.wait(SPREE.keepTicks + 5)
      it.step({ type: 'move', dir: 3 })
      const { x, z } = it.player
      it.step()
      return distance(it.player, { x, z }) * 60
    }
    expect(speed(stage())).toBeCloseTo(PLAYER_SPEED)
    expect(speed(stage(begun()))).toBeCloseTo(PLAYER_SPEED * 1.2)
  })
})

test('굴림바퀴를 꺾을 때 한 번만 못골을 끝낸다', () => {
  const yard = STAGE_MAPS['stage.pond'].layout.pois.find(({ id }) => id === 'poi.wheelYard')?.at
  if (!yard) throw new Error('터가 없다')
  const it = stage(begun())
  const near = { type: 'debug', op: 'teleport', x: yard.x - 6, z: yard.z + 10 } as const
  it.wait(4, near)
  const events: SimEvent[] = []
  for (let i = 0; i < 400 && it.sim.view.boss; i++) {
    events.push(...it.step({ type: 'debug', op: 'kill' }))
  }
  events.push(...it.wait(400))
  const ends = typesOf(events).filter((type) => type === 'stageCleared' || type === 'pondFinished')
  expect(ends).toEqual(['stageCleared', 'pondFinished'])
  // 깬 땅을 다시 열면 문은 열려 있고 보스는 서지 않는다
  const again = stage(it.sim.exportSave())
  const later = again.wait(120, near)
  expect(again.sim.view.boss).toBeNull()
  expect(typesOf(later)).not.toContain('pondFinished')
})

describe('F의 우선순위', () => {
  test('담글 적이 사거리에 있으면 담금이고, 열기가 모자라도 상호작용으로 새지 않는다', () => {
    const it = stage()
    it.go(BELL)
    it.foe(1.5)
    it.step()
    expect(it.run.use).toBeNull()
    expect(typesOf(it.use())).toEqual(['useDenied'])
    expect(it.of('useDenied')[0]).toMatchObject({ reason: 'lowHeat' })
    it.step({ type: 'debug', op: 'heat', value: 500 })
    expect(typesOf(it.use())).toContain('quenchStarted')
    expect(it.run.bells).toEqual([])
  })

  test('둘이 함께 닿으면 몸이 아니라 커서에 가까운 것을 쓴다', () => {
    const { land } = world
    const chest = { kind: 'chest', poi: 'poi.millCamp', x: 376, z: 882, radius: 0.5 } as const
    const usables = land.layout.usables?.map((each) =>
      each.kind === 'chest' && each.poi === chest.poi ? chest : each,
    )
    const both = { ...world, land: { ...land, layout: { ...land.layout, usables } } }
    const it = stage(undefined, both)
    it.go(BELL)
    it.step(aimAt(chest))
    expect(it.run.use).toMatchObject({ kind: 'chest' })
    it.step(aimAt({ x: 374, z: 880 }))
    expect(it.run.use).toMatchObject({ kind: 'bell' })
  })

  test('방금 때렸으면 적이 없어도 잠기고, 까닭을 달리 알린다', () => {
    const it = stage()
    it.go({ x: 411, z: 913 })
    it.step(aimAt({ x: 412, z: 912 }), { type: 'light', down: true })
    for (let i = 0; i < 60 && it.run.safe; i++) it.step()
    it.step({ type: 'light', down: false }, { type: 'debug', op: 'teleport', ...BELL })
    for (let i = 0; i < 40; i++) it.step({ type: 'debug', op: 'kill' })
    expect(it.run).toMatchObject({ threatened: false, use: { kind: 'bell', locked: 'calm' } })
    expect(it.use()).toMatchObject([{ type: 'useDenied', reason: 'locked', blocker: null }])
    it.wait(SAFE.ticks)
    expect(it.run.use).toMatchObject({ locked: null })
  })

  test('쓸 것이 없으면 소리도 내지 않는다', () => {
    const it = stage()
    it.step()
    expect(it.run.use).toBeNull()
    expect(it.use()).toEqual([])
  })
})

describe('담금통과 상자', () => {
  test('담금통은 열기 없이 3단 질김과 병 하나를 주고 5분 뒤에 찬다', () => {
    const it = stage(begun())
    it.step({ type: 'flask' })
    it.go(VAT)
    const { flask } = it.player
    const before = flask.charges
    expect(typesOf(it.use())).toEqual(expect.arrayContaining(['vatUsed', 'temperGained']))
    expect(it.of('vatUsed')[0]).toMatchObject({ vat: 'poi.oilVat', medium: 'oil' })
    expect(it.player.tempers).toMatchObject([{ kind: 'tough', stage: 3 }])
    expect(it.player.flask.charges).toBe(before + 1)
    const vatsEmpty: Readonly<Record<string, boolean>> =
      it.sim.view.world.facilities?.vatsEmpty ?? {}
    expect(vatsEmpty['poi.oilVat']).toBe(true)
    it.wait(30)
    expect(it.run.use).toBeNull()
    it.wait(USE.vatRefillTicks - 30)
    expect(vatsEmpty['poi.oilVat']).toBe(false)
  })

  test('상자는 한 번 열리고 네 점과 첫 상자의 장화가 가방에 바로 들고 못물병 한 칸이 찬다. 넣은 뒤에 저장한다', () => {
    const it = stage(begun())
    it.go(CHEST)
    it.step({ type: 'flask' })
    it.calm()
    it.wait(SAFE.ticks)
    const had = it.run.itemsTaken
    const { charges } = it.player.flask
    const events = typesOf(it.use())
    expect(events).toEqual(expect.arrayContaining(['chestOpened', 'poiDone', 'flaskCharged']))
    expect(events.lastIndexOf('lootTaken')).toBeLessThan(events.indexOf('saveRequested'))
    expect(it.of('lootTaken').map(({ drop }) => drop)).toEqual([null, null, null, null, null])
    expect(it.of('lootDropped')).toEqual([])
    expect(it.player.flask.charges).toBe(charges + 1)
    expect(it.run.chests).toEqual(['poi.millCamp'])
    expect(it.sim.view.world.facilities?.chestsOpen['poi.millCamp']).toBe(true)
    expect(it.run.itemsTaken).toBe(had + 5)
    const kept = it.sim.exportSave()
    expect(kept.world.chests).toEqual(['poi.millCamp'])
    // 정예가 떨어뜨려 아직 줍지 않은 것도 저장에는 든다
    const lying = it.sim.view.drops.filter(({ alive }) => alive).length
    expect(kept.bag.filter((each) => each !== null)).toHaveLength(
      Math.min(had + 5 + lying, BAG_SLOTS),
    )
    it.step()
    expect(it.run.use).toBeNull()
    expect(it.problems).toEqual([])
  })

  test('병이 가득하면 상자를 열어도 넘치지 않는다', () => {
    const it = stage(begun())
    it.go(CHEST)
    expect(typesOf(it.use())).not.toContain('flaskCharged')
    expect(it.player.flask.charges).toBe(FLASK.charges)
  })

  test('바닥의 장비는 줍기 전에 저장해도 남는다. 지금의 가방은 바뀌지 않는다', () => {
    const it = stage(begun())
    it.step({ type: 'debug', op: 'teleport', x: 640, z: 845 })
    it.step()
    it.step({ type: 'debug', op: 'kill' })
    const lying = it.sim.view.drops.filter(({ alive }) => alive).length
    expect(lying).toBeGreaterThan(0)
    const had = it.run.bag.filter((each) => each !== null).length
    const kept = it.sim.exportSave()
    expect(kept.bag.filter((each) => each !== null)).toHaveLength(had + lying)
    expect(kept.tally?.items).toBe(it.run.itemsTaken + lying)
    expect(it.run.bag.filter((each) => each !== null)).toHaveLength(had)
  })

  test('가방이 가득 차면 바닥에 남고 한 번만 알린다. 자리가 나면 줍는다', () => {
    const full = begun((save) => save.bag.fill(item(1)))
    const it = stage(full)
    it.go(CHEST)
    const events = [...it.use()]
    expect(it.of('lootDropped')).toHaveLength(5)
    const drop = it.sim.view.drops.find(({ alive }) => alive)
    if (!drop) throw new Error('떨어진 것이 없다')
    events.push(...it.wait(120, { type: 'debug', op: 'teleport', x: drop.x, z: drop.z }))
    expect(typesOf(events).filter((type) => type === 'bagFull')).toHaveLength(1)
    expect(drop).toMatchObject({ alive: true, full: true })
    const { scrap } = it.run
    it.calm()
    expect(typesOf(it.menu({ type: 'salvage', index: 3 }))).toEqual([
      'scrapGained',
      'saveRequested',
    ])
    expect(it.run.scrap).toBeGreaterThan(scrap)
    expect(typesOf(it.wait(2))).toContain('lootTaken')
  })

  test('5×5 밖으로 나간 드롭은 사라진다', () => {
    const it = stage(begun((save) => save.bag.fill(item(1))))
    it.go(CHEST)
    it.use()
    it.step({ type: 'debug', op: 'teleport', x: BELL.x, z: BELL.z })
    expect(it.sim.view.drops.filter(({ alive }) => alive)).toHaveLength(0)
  })
})

describe('성장', () => {
  test('처치가 경험치와 쇳조각을 주고 레벨이 오르면 몸이 자라며 저장을 부른다', () => {
    const it = stage(begun((save) => Object.assign(save, { xp: 409 })))
    it.calm()
    const { healthMax } = it.player
    const { power } = it.run.stats
    const { kills } = it.run
    it.step({ type: 'debug', op: 'health', value: 0.5 })
    it.foe(5)
    const events = it.step({ type: 'debug', op: 'kill' })
    expect(typesOf(events)).toEqual(
      expect.arrayContaining(['enemyDied', 'levelUp', 'scrapGained', 'saveRequested']),
    )
    expect(it.run.kills).toBeGreaterThan(kills)
    expect(it.run.level).toBe(2)
    expect(it.player.healthMax).toBeGreaterThan(healthMax)
    expect(it.player.health / it.player.healthMax).toBeCloseTo(0.5)
    expect(it.run.stats.power).toBeGreaterThan(power)
    expect(it.problems).toEqual([])
  })

  test('적이 가까이 없을 때만 갈아 끼운다. 벗은 것은 그 칸에 들어가고 피해와 생명이 바뀐다', () => {
    const strong: Item = {
      ...{ slot: 'slot.head', head: 'head.broad', tier: 'redCopper', itemLevel: 2 },
      affixes: [{ id: 'affix.damage', value: 4 }],
    }
    const it = stage(
      begun((save) => {
        save.bag[2] = strong
        save.bag[5] = item(2)
      }),
    )
    it.calm()
    const { bag } = it.run
    const { power, healthMax } = it.run.stats
    expect(typesOf(it.menu({ type: 'equip', index: 2 }))).toEqual(['gearWorn', 'saveRequested'])
    expect(it.player.head).toBe('head.broad')
    expect(it.run.bag).not.toBe(bag)
    expect(it.run.bag[2]).toMatchObject({ slot: 'slot.head', head: 'head.pick' })
    expect(it.run.stats.power).toBeGreaterThan(power)
    it.menu({ type: 'equip', index: 5 })
    expect(it.run.stats.healthMax).toBeGreaterThan(healthMax)
    expect(it.player.health).toBe(it.player.healthMax)

    expect(it.menu({ type: 'equip', index: 9 })).toMatchObject([{ reason: 'unavailable' }])
    expect(it.menu({ type: 'equip', index: 24 })).toMatchObject([{ reason: 'invalid' }])
    it.threaten()
    expect(it.menu({ type: 'equip', index: 2 })).toMatchObject([{ reason: 'unavailable' }])
    expect(it.menu({ type: 'salvage', index: 2 })).toMatchObject([{ reason: 'unavailable' }])
    expect(it.menu({ type: 'chooseHead', head: 'head.twin' })).toMatchObject([
      { reason: 'unavailable' },
    ])
  })

  test('장비의 힘이 때린 피해에 든다', () => {
    const hitWith = (level: number) => {
      const it = stage(
        begun((save) => {
          save.equipped['slot.head'] = { ...item(level, 'slot.head'), head: 'head.pick' }
        }),
      )
      it.calm()
      it.foe(1.6)
      it.step(aimAt({ x: it.player.x + 2, z: it.player.z }), { type: 'light', down: true })
      for (let i = 0; i < 60; i++) {
        const [hit] = it.of('hitLanded')
        if (hit) return hit.critical ? hit.damage / 1.5 : hit.damage
        it.step()
      }
      throw new Error('맞지 않았다')
    }
    expect(hitWith(3) / hitWith(1)).toBeCloseTo(1.08)
  })
})

test('방울은 울린 곁종 곁에서, 적이 없을 때, 가진 것만 단다', () => {
  const it = stage(begun((save) => (save.rattles.owned = ['rattle.downbeat'])))
  const wear = { type: 'wearRattle', ring: 0, rattle: 'rattle.downbeat' } as const
  it.go(VAT)
  expect(it.menu(wear)).toMatchObject([{ reason: 'unavailable' }])
  it.go(BELL)
  expect(it.menu({ ...wear, rattle: 'rattle.twiceQuench' })).toMatchObject([
    { reason: 'unavailable' },
  ])
  it.threaten()
  expect(it.menu(wear)).toMatchObject([{ reason: 'unavailable' }])
  it.calm()
  expect(typesOf(it.menu(wear))).toEqual(['gearWorn', 'saveRequested'])
  expect(it.run.rings[0]).toBe('rattle.downbeat')
  // 둘째 고리는 쐐기를 박아야 열린다
  expect(it.menu({ ...wear, ring: 1 })).toMatchObject([{ reason: 'unavailable' }])
})

describe('스킬 바꾸기', () => {
  const RING = 'skill.ringIron'
  const BREATH = 'skill.bellowsBreath'
  const SPARKS = 'skill.sparkCast'
  const STANCE = 'skill.anvilStance'
  const owning = (...slots: (SkillId | null)[]) =>
    begun((save) => {
      save.skills = {
        owned: [STANCE, BREATH, RING, SPARKS].sort() as SkillId[],
        slots: [slots[0] ?? null, slots[1] ?? null, slots[2] ?? null],
      }
    })
  const put = (slot: number, skill: string) =>
    ({ type: 'equipSkill', slot, skill }) as Extract<Command, { type: 'equipSkill' }>
  const idsOf = (it: ReturnType<typeof stage>) => it.player.skills.map(({ id }) => id)

  test('없는 칸이나 ID, 갖지 않은 스킬, 곁의 적, 쓰러진 몸이면 거절하고 아무것도 바꾸지 않는다', () => {
    const it = stage(
      begun((save) => {
        save.skills = { owned: [BREATH, RING], slots: [RING, BREATH, null] }
      }),
    )
    it.calm()
    const refused = (command: ReturnType<typeof put>, reason: string) => {
      const before = it.sim.hash()
      expect(it.menu(command)).toMatchObject([{ type: 'commandRejected', reason }])
      expect(it.sim.hash()).toBe(before)
    }
    for (const slot of [-1, 3, 0.5, '0', null]) refused(put(slot as number, RING), 'invalid')
    for (const id of ['skill.none', 'toString', 7, null]) refused(put(0, id as string), 'invalid')
    refused(put(2, SPARKS), 'unavailable')
    it.threaten()
    expect(it.run.threatened).toBe(true)
    refused(put(2, RING), 'unavailable')
    it.calm()
    expect(typesOf(it.menu(put(2, RING)))).toEqual(['saveRequested'])
    it.step({ type: 'debug', op: 'health', value: 0 })
    it.step()
    refused(put(0, RING), 'unavailable')
  })

  test('곁종에서 멀어도 듣고, 이미 그 칸에 있으면 아무 일이 없다', () => {
    const it = stage(owning(RING, BREATH, SPARKS))
    it.go(VAT)
    expect(it.menu(put(1, BREATH))).toEqual([])
    expect(it.menu(put(1, STANCE))).toMatchObject([{ type: 'saveRequested', reason: 'skill' }])
    expect(idsOf(it)).toEqual([RING, STANCE, SPARKS])
    expect(it.problems).toEqual([])
  })

  test('다른 칸에 있던 스킬이면 두 칸이 바뀌고 재사용이 따라간다', () => {
    const it = stage(owning(RING, BREATH, null))
    it.calm()
    it.step({ type: 'skill', slot: 0 })
    it.wait(40)
    const left = it.player.skills[0].cooldownLeft
    expect(left).toBeGreaterThan(100)
    it.menu(put(1, RING))
    expect(it.player.skills).toMatchObject([
      { id: BREATH, cooldownLeft: 0 },
      { id: RING, cooldownLeft: left, cooldownTicks: 150 },
      { id: null },
    ])
    // 빈칸과도 바뀐다
    it.menu(put(2, RING))
    expect(idsOf(it)).toEqual([BREATH, null, RING])
    expect(it.player.skills[2].cooldownLeft).toBe(left)
    expect(it.of('useDenied')).toEqual([])
    it.step({ type: 'skill', slot: 2 })
    expect(it.of('useDenied')).toMatchObject([{ reason: 'cooldown' }])
    expect(it.problems).toEqual([])
  })

  test('내렸다가 다시 들어도 재사용이 이어지고, 내려 둔 동안에도 줄어든다', () => {
    const it = stage(owning(RING, BREATH, SPARKS))
    it.calm()
    it.step({ type: 'skill', slot: 0 })
    it.wait(40)
    const left = it.player.skills[0].cooldownLeft
    it.menu(put(0, STANCE))
    expect(it.player.skills[0]).toMatchObject({ id: STANCE, cooldownLeft: 0 })
    expect(it.player.benched).toMatchObject([{ id: RING, cooldownLeft: left }])
    it.wait(100)
    expect(it.player.benched).toMatchObject([{ cooldownLeft: left - 100 }])
    it.menu(put(1, RING))
    expect(it.player.skills[1]).toMatchObject({ id: RING, cooldownLeft: left - 100 })
    expect(it.player.benched).toBeUndefined()
    // 다 돌면 빠진다
    it.menu(put(1, BREATH))
    it.wait(left)
    expect(it.player.benched).toBeUndefined()
    expect(it.problems).toEqual([])
  })

  test('되살아나면 내려 둔 스킬의 재사용도 없어진다', () => {
    const it = stage(owning(RING, BREATH, SPARKS))
    it.calm()
    it.step({ type: 'skill', slot: 0 })
    it.wait(40)
    it.menu(put(0, STANCE))
    it.step({ type: 'debug', op: 'health', value: 0 })
    it.step({ type: 'revive' })
    expect(it.player.benched).toBeUndefined()
  })

  test('눌러 둔 스킬은 바꾸면 나가지 않는다', () => {
    const it = stage(owning(RING, BREATH, SPARKS))
    it.calm()
    it.step({ type: 'skill', slot: 0 })
    it.wait(10)
    it.step({ type: 'skill', slot: 1 })
    it.menu(put(1, STANCE))
    expect(it.wait(60).filter(({ type }) => type === 'skillUsed')).toEqual([])
  })

  test('저장을 풀어 이으면 고른 차례 그대로다', () => {
    const it = stage(owning(RING, BREATH, SPARKS))
    it.calm()
    it.menu(put(0, STANCE))
    it.menu(put(2, STANCE))
    const save = it.sim.exportSave()
    expect(save.skills.slots).toEqual([SPARKS, BREATH, STANCE])
    const { text, repairs } = encodeSave(save)
    expect(repairs).toEqual([])
    const read = decodeSave(text)
    if (read.status !== 'ok') throw new Error(read.status)
    expect(read.repairs).toEqual([])
    const again = stage(read.save)
    again.step()
    expect(idsOf(again)).toEqual([SPARKS, BREATH, STANCE])
    expect([...again.run.skills]).toEqual([STANCE, BREATH, RING, SPARKS].sort())
  })

  test('아무 때나 바꾸고 써도 불변식이 서고 재생이 같다', () => {
    const it = stage(owning(RING, BREATH, SPARKS))
    it.calm()
    const all = [RING, BREATH, SPARKS, STANCE]
    let swaps = 0
    let casts = 0
    for (let i = 0; i < 400; i++) {
      const pick = hash(i, 'pick')
      swaps += it.menu(put(pick % 3, all[(pick >>> 8) % 4])).length
      casts += it
        .wait(7 + (pick % 23), { type: 'skill', slot: ((pick >>> 16) % 3) as 0 | 1 | 2 })
        .filter(({ type }) => type === 'skillUsed').length
      if (i % 90 === 60) it.threaten()
      if (i % 90 === 70) it.calm()
    }
    expect(swaps).toBeGreaterThan(150)
    expect(casts).toBeGreaterThan(30)
    expect(it.problems).toEqual([])
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  })
})

describe('되울림 정예', () => {
  const elite = () => {
    const it = stage(begun())
    it.step({ type: 'debug', op: 'teleport', x: 640, z: 845 })
    it.step()
    const index = it.sim.view.enemies.findIndex((each) => each.alive && each.elite !== null)
    expect(index).toBeGreaterThanOrEqual(0)
    const { x, z } = it.sim.view.enemies[index]
    return { it, x, z }
  }

  test('죽은 자리에 54틱의 예고가 차고 플레이어만 다친다. 정예는 저장된다', () => {
    const { it, x, z } = elite()
    it.step({ type: 'debug', op: 'teleport', x: x + 2, z })
    // 채움 무리의 정예도 함께 깨어 있다. 저마다 한 번씩 터진다
    const elites = it.sim.view.enemies.filter((each) => each.alive && each.elite !== null).length
    it.step({ type: 'debug', op: 'health', value: 1 }, { type: 'debug', op: 'kill' })
    const [started] = it.of('telegraphStarted')
    expect(started).toMatchObject({ attack: 'elite.echoing', ground: true, ticks: ECHO.ticks })
    expect(it.sim.view.hazards.filter(({ alive }) => alive)).toHaveLength(elites)
    const events = it.wait(ECHO.ticks)
    expect(typesOf(events)).toContain('playerHurt')
    const struck = events.filter(({ type }) => type === 'attackStruck')
    expect(struck.filter((each) => 'hit' in each && each.hit)).toHaveLength(1)
    expect(it.sim.exportSave().world.deadElites).toHaveLength(elites)
    expect(it.problems).toEqual([])
  })

  test('벗어나 있으면 다치지 않는다', () => {
    const { it, x, z } = elite()
    it.step({ type: 'debug', op: 'teleport', x: x + 6, z: z + 3 })
    it.step({ type: 'debug', op: 'kill' })
    const events = it.wait(ECHO.ticks)
    expect(events.find(({ type }) => type === 'attackStruck')).toMatchObject({ hit: false })
  })
})

describe('제단과 첫 시렁', () => {
  const { stages } = ALTAR_WAVES['wave.pondAltar']
  const start = (save = begun()) => {
    const it = stage(save)
    it.go(ALTAR_AT)
    expect(typesOf(it.use())).toContain('altarStarted')
    return it
  }
  /** 파도를 하나씩 불러 치운다 */
  const beat = (it: ReturnType<typeof stage>, count: number) => {
    const all: SimEvent[] = []
    for (let wave = 0; wave < count; wave++) {
      for (let i = 0; i < ALTAR.restTicks + 5 && it.run.altar?.phase !== 'fight'; i++) {
        all.push(...it.step())
      }
      expect(it.run.altar).toMatchObject({ stage: wave, left: stages[wave].length })
      all.push(...it.step({ type: 'debug', op: 'kill' }), ...it.step())
    }
    return all
  }

  test('파도 셋을 버티면 울림쇠가 빈 칸에 들어오고 방울 하나를 고른다', () => {
    const it = start()
    const events = beat(it, 3)
    const started = events.filter((each): each is Of<'waveStarted'> => each.type === 'waveStarted')
    expect(started.map(({ wave, count }) => [wave, count])).toEqual([
      ...[0, 1, 2].map((wave) => [wave, stages[wave].length]),
    ])
    expect(typesOf(events)).toEqual(
      expect.arrayContaining(['altarCleared', 'skillGained', 'saveRequested']),
    )
    expect(it.player.skills[0].id).toBe('skill.ringIron')
    expect(it.run.done).toContain('poi.pondAltar')
    expect(it.run.altar).toBeNull()
    expect(it.sim.exportSave().world.spentSpawns).toHaveLength(13)

    expect(it.run.rackOffer).toHaveLength(3)
    expect(it.sim.view.world.facilities?.rattlesLeft['poi.pondAltar']).toBe(3)
    const take = {
      type: 'takeRattle',
      rack: 'poi.pondAltar',
      rattle: 'rattle.twiceQuench',
    } as const
    // 시렁에서 먼 곳에서는 고르지 못한다
    it.go({ x: 497, z: 766 })
    expect(it.menu(take)).toMatchObject([{ reason: 'unavailable' }])
    it.go(RACK)
    expect(it.run.use).toMatchObject({ kind: 'rack', locked: null })
    // 둘레를 치운 수가 25의 배수를 넘으면 쇳울림도 이 틱에 터진다
    expect(typesOf(it.use()).filter((type) => type !== 'spreeBurst')).toEqual(['rackOpened'])
    expect(typesOf(it.menu(take))).toEqual(['rattleGained', 'saveRequested'])
    expect(it.player.wornRattles).toEqual(['rattle.twiceQuench'])
    expect(it.run).toMatchObject({ rackTaken: true, rackOffer: [] })
    expect(it.menu({ ...take, rattle: 'rattle.downbeat' })).toMatchObject([
      { reason: 'unavailable' },
    ])
    it.step()
    expect(it.run.use).toBeNull()
    expect(it.problems).toEqual([])
  })

  test('24 m를 벗어나면 처음부터고, 이미 받은 자리의 보상은 다시 주지 않는다', () => {
    const it = start()
    beat(it, 1)
    const { xp, level } = it.run
    it.step({ type: 'debug', op: 'teleport', x: 498, z: 762 + ALTAR.leaveRadius + 2 })
    expect(typesOf([...it.of('altarReset')])).toEqual(['altarReset'])
    expect(it.run.altar).toBeNull()
    it.go(ALTAR_AT)
    const after = { xp: it.run.xp, level: it.run.level }
    expect(after.level * 1_000 + after.xp).toBeGreaterThanOrEqual(level * 1_000 + xp)
    it.use()
    const events = beat(it, 1)
    expect(typesOf(events)).toContain('enemyDied')
    expect(typesOf(events)).not.toContain('scrapGained')
    expect(it.run).toMatchObject(after)
  })

  test('죽고 되살아나도 처음부터다. 마지막 곁종 앞에서 가득 찬 몸으로 일어난다', () => {
    const it = start()
    beat(it, 1)
    for (let i = 0; i < ALTAR.restTicks + 5 && it.run.altar?.phase !== 'fight'; i++) it.step()
    it.step({ type: 'debug', op: 'health', value: 0 })
    it.wait(30)
    expect(it.player.motion).toBe('dead')
    const events = it.menu({ type: 'revive' })
    expect(typesOf(events)).toEqual(expect.arrayContaining(['altarReset', 'revived']))
    expect(distance(it.player, BELL)).toBeLessThan(USE.touch)
    expect(it.player).toMatchObject({ health: it.player.healthMax, heat: 0, tempers: [] })
    expect(it.player.flask.charges).toBe(FLASK.charges)
    it.go(ALTAR_AT)
    expect(it.run.use).toMatchObject({ kind: 'altar' })
    expect(it.problems).toEqual([])
  })
})

describe('죽음과 부활', () => {
  test('죽은 몸은 떨어진 장비를 줍지 않는다', () => {
    const it = stage(begun((save) => save.bag.fill(item(1))))
    it.go(CHEST)
    it.use()
    it.menu({ type: 'salvage', index: 0 })
    const had = it.run.itemsTaken
    it.step({ type: 'debug', op: 'health', value: 0 })
    const drop = it.sim.view.drops.find(({ alive }) => alive)
    it.step({ type: 'debug', op: 'teleport', x: drop?.x ?? 0, z: drop?.z ?? 0 })
    it.wait(DROP.settleTicks + 5)
    expect(it.run.itemsTaken).toBe(had)
  })

  test('일어나자마자 종을 쓸 수 있다', () => {
    const it = stage(begun())
    it.go({ x: 640, z: 860 })
    it.threaten()
    it.wait(5, { type: 'debug', op: 'health', value: 0 })
    it.menu({ type: 'revive' })
    it.step()
    expect(it.run).toMatchObject({ safe: true, use: { kind: 'bellService', locked: null } })
  })

  test('울린 곁종이 없으면 시작 지점이고, 죽은 적은 돌아오지 않는다', () => {
    const it = stage()
    it.step({ type: 'debug', op: 'teleport', x: 390, z: 930 })
    it.step()
    it.step({ type: 'debug', op: 'kill' })
    const { kills, scrap } = it.run
    expect(kills).toBeGreaterThan(0)
    it.step({ type: 'debug', op: 'health', value: 0 })
    it.step()
    it.menu({ type: 'revive' })
    expect(distance(it.player, world.def.start)).toBeLessThan(0.5)
    it.step({ type: 'debug', op: 'teleport', x: 390, z: 930 })
    it.wait(3)
    expect(it.run).toMatchObject({ kills, scrap })
    expect(it.state.land?.packs.some(({ dead }) => dead !== 0)).toBe(true)
  })
})

describe('저장', () => {
  test('새 회차의 저장은 처음 저장과 같다', () => {
    const save = stage().sim.exportSave()
    expect(save).toEqual({
      ...{ ...createNewSave(7), tally: { kills: 0, items: 0 } },
      stage: { now: 'stage.pond', cleared: [], away: {} },
    })
    expect(encodeSave(save).repairs).toEqual([])
  })

  test('아무 저장이나 불러와 곧바로 내보내면 그대로다', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const save = randomSave(seed)
      // 저장이 선 땅에서 연다. 떠나 있는 땅의 자취도 하나 접어 둔다
      const { now, cleared } = stageSaveOf(save)
      const here = isStageOpen(now, cleared)
        ? now
        : (STAGE_IDS.find((id) => !cleared.includes(id)) ?? 'stage.pond')
      const other = STAGE_IDS[(STAGE_IDS.indexOf(here) + 1) % STAGE_IDS.length]
      const { trail, world: kept } = save
      const away = { [other]: { trail, deadElites: [...kept.deadElites] } }
      save.stage = { now: here, cleared, away }
      const world = openStage(here)
      const back = createSim({ runSeed: 1, world, save }).exportSave()
      const { tally: _, goals, quests, ...rest } = back
      // 모음집만은 가진 것으로 채워진다(01의 12.8절). 적힌 것은 빠지지 않고, 다시 열면 그대로다
      const [was, has] = [save.growth?.found, back.growth?.found]
      if (rest.growth && save.growth) rest.growth = { ...rest.growth, found: was }
      // 공적도 옛 저장에서 채워진다(02의 18절). 적힌 셈과 단계는 줄지 않는다
      const { goals: told, quests: papers, ...plain } = save
      expect(rest).toEqual(plain)
      expect(quests).toEqual(papers)
      expect(goals?.counts).toEqual(told?.counts)
      for (const [id, step] of Object.entries(told?.done ?? {}))
        expect(goals?.done?.[id as GoalId]).toBeGreaterThanOrEqual(step)
      expect(has?.uniques ?? []).toEqual(expect.arrayContaining(was?.uniques ?? []))
      expect(has?.pieces ?? []).toEqual(expect.arrayContaining(was?.pieces ?? []))
      const again = createSim({ runSeed: 1, world, save: back }).exportSave()
      expect(again.growth).toEqual(back.growth)
      expect(again.goals).toEqual(back.goals)
      expect(encodeSave(back).repairs).toEqual([])
    }
  })

  /** 파일을 거친 왕복 */
  const reload = (save: SaveData): SaveData => {
    const { text, repairs } = encodeSave(save)
    expect(repairs).toEqual([])
    const read = decodeSave(text)
    if (read.status !== 'ok') throw new Error(read.status)
    expect(read.repairs).toEqual([])
    return read.save
  }

  test('저장하고 이은 회차가 저장하지 않은 회차와 똑같은 저장에 이른다', () => {
    const kept = stage(begun())
    // 등잔집 길의 무리에서 얻은 것과 앞선 병, 전리품 스트림이 저장을 건너간다
    kept.go({ x: 478, z: 888 })
    // 바닥에 남은 장비는 저장할 때 가방으로 들어가 두 회차가 달라진다. 모두 줍고 떠난다
    for (let i = 0; i < 40; i++) {
      const drop = kept.sim.view.drops.find(({ alive }) => alive)
      if (!drop) break
      kept.go({ x: drop.x, z: drop.z })
      kept.wait(DROP.settleTicks + 5)
    }
    expect(kept.sim.view.drops.some(({ alive }) => alive)).toBe(false)
    kept.go(BELL)
    // 몰아치기는 저장하지 않는다. 끊긴 뒤에 저장해야 두 회차의 경험치가 같다
    kept.wait(SPREE.keepTicks + 5)
    kept.use()
    const next = stage(reload(kept.sim.exportSave()))
    expect(next.sim.exportSave()).toEqual(kept.sim.exportSave())

    // 가까운 무리는 이은 쪽에서만 다시 나오므로 만나지 않은 곳에서 같은 일을 한다
    const [a, b] = [kept, next].map((it) => {
      it.go(CHEST)
      it.use()
      it.wait(DROP.settleTicks + 5)
      it.go({ x: 634, z: 830 })
      it.calm()
      if (it.run.bag[0]) it.menu({ type: 'equip', index: 0 })
      it.go(ALTAR_AT)
      it.use()
      for (let i = 0; i < 1_000 && !it.run.done.includes('poi.pondAltar'); i++) {
        it.step({ type: 'debug', op: 'kill' })
      }
      it.go(RACK)
      it.menu({ type: 'takeRattle', rack: 'poi.pondAltar', rattle: 'rattle.downbeat' })
      it.go(PADDY_BELL)
      it.use()
      expect(it.problems).toEqual([])
      return it.sim.exportSave()
    })
    expect(a.level).toBeGreaterThan(1)
    expect(a.tally?.items).toBeGreaterThan(0)
    expect(a.bells.lastTouched).toBe('poi.paddyBell')
    expect(b).toEqual(a)
  })

  test('이은 회차는 곁종 앞에서 가득 찬 몸으로 시작하고, 정예는 돌아오지 않고, 등은 켜져 있다', () => {
    const it = stage(begun())
    it.go(CHEST)
    it.use()
    const save = reload(it.sim.exportSave())
    expect(save.world.deadElites).toContain(MILL_ELITE)
    const next = stage(save)
    expect(distance(next.player, BELL)).toBeLessThan(1)
    expect(next.player).toMatchObject({ health: next.player.healthMax, heat: 0 })
    expect(next.sim.view.world.districts['district.sluice']).toBeLessThan(-1_000)
    expect(next.sim.view.world.districts['district.jetty']).toBeNull()
    expect(next.sim.view.world.gates['gate.cold']).toBe(true)
    next.step({ type: 'debug', op: 'teleport', x: 640, z: 845 })
    next.step()
    const awake = next.sim.view.enemies.filter(({ alive }) => alive)
    expect(awake.length).toBeGreaterThan(5)
    // 멀리 있는 채움 무리의 정예는 아직 살아 있다. 물레 야영지에서만 본다
    const mill = awake.filter((each) => distance(each, { x: 621, z: 837 }) < 12)
    expect(mill.length).toBeGreaterThan(5)
    expect(mill.every(({ elite }) => elite === null)).toBe(true)
    expect(next.run.chests).toEqual(['poi.millCamp'])
    expect(next.problems).toEqual([])
  })

  test('첫 끓음의 기다림은 회차에 한 번이고 저장을 건너간다', () => {
    const it = stage(begun())
    expect(it.sim.exportSave().tutorial.seen).toEqual([])
    it.step({ type: 'debug', op: 'heat', value: 1_000 })
    it.step({ type: 'flask' })
    it.wait(3)
    expect(it.player.boil.state).toBe('none')
    expect(it.sim.exportSave().tutorial.seen).toEqual(['hint.boil'])
  })

  test('안전한 채로 60초마다 저장을 부르고, 싸우는 동안에는 미룬다', () => {
    const it = stage()
    it.step()
    const calls = (events: readonly SimEvent[]) =>
      events.filter((each): each is Of<'saveRequested'> => each.type === 'saveRequested')
    expect(calls(it.wait(SAVE_EVERY_TICKS - 2))).toEqual([])
    expect(calls(it.wait(2))).toMatchObject([{ reason: 'periodic' }])
    it.wait(SAVE_EVERY_TICKS - 400)
    it.threaten()
    // 싸우는 동안 60초가 지난다
    for (let i = 0; i < 8; i++) {
      expect(calls(it.wait(60, { type: 'debug', op: 'health', value: 1 }))).toEqual([])
    }
    it.step({ type: 'debug', op: 'kill' })
    expect(calls(it.wait(SAFE.ticks + 5)).map(({ reason }) => reason)).toContain('periodic')
  })

  test('이은 회차의 기록도 재생이 같다', () => {
    const it = stage(begun((save) => (save.scrap = 33)))
    it.go(BELL)
    it.use()
    it.wait(50)
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    expect(replay.save.scrap).toBe(33)
    const again = playReplay(replay, world)
    expect(again.finalHash).toBe(it.sim.hash())
    expect(again.sim.exportSave()).toEqual(it.sim.exportSave())
  })
})

test('새 지점은 화면 안쪽에 처음 들어올 때 한 번 알린다', () => {
  const it = stage()
  const found: PoiId[] = []
  for (const at of [BELL, { x: 376, z: 882 }, BELL]) {
    it.step({ type: 'debug', op: 'teleport', ...at })
    found.push(...it.of('poiFound').map(({ poi }) => poi))
  }
  expect(found).toEqual(['poi.sluiceBell'])
})
