// 숲의 진행 규칙(01의 11~14절, 02의 4.2절)을 실제 배치 위에서 본다. 자리를 옮기고 적을 부르는 데만 디버그 명령을 쓴다.
// 명령만으로 끝까지 가는 것은 bots/storyRun.test.ts가 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { CHAR_MOTHER, FOREMAN } from '../../src/data/bosses.ts'
import { ASH_WIND_POUCH } from '../../src/data/chimes.ts'
import { scrapOf, xpOf } from '../../src/data/levels.ts'
import { ROLL, SAFE } from '../../src/data/player.ts'
import { STAGES } from '../../src/data/stages.ts'
import { CHAR_YARD_BOSS } from '../../src/data/world/forestPlaces.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { PoiId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { EMPTY_TRAIL } from '../../src/sim/save/trail.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openStage } from '../bots/storyRun.ts'
import { POND_SAVE_V1 } from './pondSaveV1.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = openStage('stage.charWood')
})

type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Of<T> => each.type === type)
const typesOf = (events: readonly SimEvent[]) => events.map(({ type }) => type)
const debug = (command: object) => ({ type: 'debug', ...command }) as Command

const read = (text: string): SaveData => {
  const found = decodeSave(text)
  if (found.status !== 'ok') throw new Error(found.status)
  expect(found.repairs).toEqual([])
  return found.save
}
const TOWN: PoiId = STAGES['stage.charWood'].village
/** 못골을 끝낸 저장. `change`로 숲의 진행을 더한다 */
function pondDone(change: (save: SaveData) => void = () => {}): SaveData {
  const save = read(POND_SAVE_V1)
  // 스테이지가 생기기 전의 저장이다. 숲의 마을에서 여는 것과 같다
  save.stage = { now: 'stage.charWood', cleared: ['stage.pond'], away: {} }
  save.trail = EMPTY_TRAIL
  save.world.deadElites = []
  save.world.found = [...save.world.found, TOWN].sort()
  save.world.done = [...save.world.done, TOWN].sort()
  save.bells = {
    rung: ['poi.gateBell', TOWN, 'poi.sluiceBell'],
    lastTouched: TOWN,
  }
  change(save)
  return save
}
/** 숯어미를 꺾고 쐐기를 든 저장 */
const holding = () =>
  pondDone((save) => {
    save.foremen.beaten = ['boss.charMother']
    save.rattles.owned = ['rattle.ashWindPouch', 'rattle.downbeat']
    save.world.found = [...save.world.found, 'poi.charMotherYard' as PoiId].sort()
    save.world.done = [...save.world.done, 'poi.charMotherYard' as PoiId].sort()
  })

const LAYOUT = STAGE_MAPS['stage.charWood'].layout
const SOCKETS = LAYOUT.heatables.filter(({ kind }) => kind === 'wedge').map(({ at }) => at)
const beside = ({ x, z }: Vec2) => ({ x, z: z + 1.3 })
const usable = (poi: PoiId, kind: string) => {
  const found = LAYOUT.usables?.find((each) => each.poi === poi && each.kind === kind)
  if (!found) throw new Error(`쓸 것이 없다: ${poi}`)
  return found
}

function enter(save: SaveData) {
  const problems: string[] = []
  const invariants = createInvariants(world)
  let events: SimEvent[] = []
  const sim = createSim({
    ...{ runSeed: 1, world, save },
    trace: (state) => {
      now = state
    },
  })
  let now: Parameters<typeof invariants>[0] | null = null
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
  const step = (...commands: Command[]) => {
    sim.step(commands)
    events = [...sim.drainEvents()]
    // 디버그로 낮춘 열기에는 까닭이 없다
    const forced = commands.some((each) => each.type === 'debug')
    if (now) {
      problems.push(...invariants(now, events).filter((each) => !forced || !each.includes('까닭')))
    }
    return events
  }
  const wait = (ticks: number, ...commands: Command[]) => {
    const all = [...step(...commands)]
    for (let i = 1; i < ticks; i++) all.push(...step())
    return all
  }
  const calm = () => {
    for (let i = 0; i < 600; i++) {
      step(debug({ op: 'kill' }))
      if (run.safe) break
    }
    expect(run.safe).toBe(true)
  }
  const go = (at: Readonly<Vec2>) => {
    step(debug({ op: 'teleport', x: at.x, z: at.z }))
    calm()
  }
  const aim = ({ x, z }: Readonly<Vec2>): Command => ({
    ...{ type: 'aim', x: Math.round(x * AIM_STEPS_PER_METER) },
    z: Math.round(z * AIM_STEPS_PER_METER),
  })
  /** `heat`로 달군 채 강공격으로 `at`을 친다 */
  const heavy = (at: Readonly<Vec2>, heat: number) => {
    const all = [...step(aim(at), { type: 'heavy', phase: 'press' })]
    for (let i = 0; i < 90 && player.charge01 < 1; i++) all.push(...step())
    all.push(...step(debug({ op: 'heat', value: heat })))
    all.push(...step({ type: 'heavy', phase: 'release' }), ...wait(40))
    return all
  }
  return {
    sim,
    run,
    player,
    problems,
    step,
    wait,
    calm,
    go,
    aim,
    heavy,
    use: () => step({ type: 'use' }),
  }
}

describe('쐐기', () => {
  test('들지 않았으면 받침은 아무것도 아니다', () => {
    const it = enter(pondDone())
    it.go(beside(SOCKETS[0]))
    expect(it.run).toMatchObject({ use: null, wedge: 'none', wedgesDriven: 0 })
    expect(it.player.wedgeInHand).toBe(false)
  })

  test('출구의 받침에 끼우면 손을 떠난다', () => {
    const it = enter(holding())
    expect(it.player.wedgeInHand).toBe(true)
    it.go(beside(SOCKETS[0]))
    expect(it.run.use).toEqual({ kind: 'wedge', poi: TOWN, locked: null })
    expect(of(it.use(), 'wedgeSeated')).toMatchObject([{ index: 0, ...SOCKETS[0] }])
    expect(it.run).toMatchObject({ use: null, wedge: 'seated', wedgesDriven: 0 })
    expect(it.player.wedgeInHand).toBe(false)
    expect(it.sim.view.world.facilities?.wedges).toEqual(['cold'])
    expect(it.problems).toEqual([])
  })

  test('안전하지 않으면 끼우지 못한다', () => {
    const it = enter(holding())
    it.go(beside(SOCKETS[0]))
    const { x, z } = it.player
    it.step(debug({ op: 'spawn', enemy: 'enemy.shambler', x: x + 7, z }))
    for (let i = 0; i < 300 && it.run.safe; i++) it.step()
    expect(typesOf(it.use())).toContain('useDenied')
    expect(it.run.wedge).toBe('held')
  })

  test('황열까지는 달궈지기만 하고, 백열의 강공격에 한 번 박힌다', () => {
    const it = enter(holding())
    const [at] = SOCKETS
    it.go(beside(at))
    it.use()
    const yellow = it.heavy(at, 700)
    expect(of(yellow, 'wedgeStruck')).toMatchObject([{ index: 0, heat: 3, heavy: true }])
    expect(typesOf(yellow)).not.toContain('wedgeDriven')
    expect(it.sim.view.world.facilities?.wedges[0]).toBe('bright')
    // 백열이어도 약공격으로는 박히지 않는다
    it.wait(30, debug({ op: 'heat', value: 900 }))
    const light = [
      ...it.wait(2, { type: 'light', down: true }),
      ...it.wait(40, { type: 'light', down: false }),
    ]
    expect(typesOf(light)).toContain('wedgeStruck')
    expect(it.run.wedgesDriven).toBe(0)

    const { banks, gates } = it.sim.view.world
    expect(it.sim.view.world.sootStage).toBe(3)
    expect(banks['bank.charWood']).toBe(false)
    const events = it.heavy(at, 850)
    expect(of(events, 'wedgeDriven')).toMatchObject([{ index: 0, sootStage: 2, ...at }])
    expect(of(events, 'forestFinished')).toHaveLength(1)
    expect(of(events, 'stageCleared')).toMatchObject([{ stage: 'stage.charWood' }])
    expect(of(events, 'saveRequested').map(({ reason }) => reason)).toContain('wedge')
    expect(it.run).toMatchObject({ wedge: 'none', wedgesDriven: 1 })
    expect(it.sim.view.world.sootStage).toBe(2)
    expect(it.sim.view.world.facilities?.wedges).toEqual(['driven'])
    expect(banks['bank.charWood']).toBe(true)
    expect(gates).toMatchObject({ 'gate.charWoodExit': true, 'gate.charMother': true })
    // 늘어난 고리에 놀던 방울이 달린다
    expect(it.run.rings).toEqual(['rattle.downbeat', 'rattle.ashWindPouch', null])
    it.wait(SAFE.ticks)
    expect(it.run.use).toBeNull()
    expect(typesOf(it.heavy(at, 850))).not.toContain('wedgeStruck')
    expect(it.problems).toEqual([])

    // 박은 저장을 이으면 그을음 단과 고리가 그대로이고 숲의 끝을 다시 알리지 않는다
    const text = encodeSave(it.sim.exportSave())
    expect(text.repairs).toEqual([])
    const again = enter(read(text.text))
    expect(again.sim.view.world.sootStage).toBe(2)
    expect(again.sim.view.world.banks['bank.charWood']).toBe(true)
    expect(again.run).toMatchObject({ wedge: 'none', wedgesDriven: 1, rings: it.run.rings })
    expect(again.sim.exportSave()).toEqual(it.sim.exportSave())
    again.go(beside(at))
    expect(again.run.use).toBeNull()
  })

  test('끼우고 박지 않은 채 저장하면 든 것이고, 이어서 다시 끼운다', () => {
    const it = enter(holding())
    it.go(beside(SOCKETS[0]))
    it.use()
    const save = it.sim.exportSave()
    expect(save.foremen).toEqual({ beaten: ['boss.charMother'], wedgesDriven: 0 })
    const { text, repairs } = encodeSave(save)
    expect(repairs).toEqual([])
    const again = enter(read(text))
    expect(again.player.wedgeInHand).toBe(true)
    again.go(beside(SOCKETS[0]))
    expect(typesOf(again.use())).toContain('wedgeSeated')
    // 쓰러져도 잃지 않는다
    again.step(debug({ op: 'health', value: 0 }))
    again.step({ type: 'revive' })
    expect(again.run.wedge).toBe('seated')
    expect(again.problems).toEqual([])
  })

  test('다른 땅의 도편수에게서 얻은 쐐기는 맞지 않는다', () => {
    const it = enter(
      pondDone((save) => {
        save.foremen.beaten = ['boss.cauldronKeeper']
      }),
    )
    it.go(beside(SOCKETS[0]))
    expect(it.run).toMatchObject({ use: null, wedge: 'held' })
  })

  test('쐐기에서 2 m 비켜 친 강공격은 쐐기에 닿지 않는다', () => {
    const it = enter(holding())
    const [{ x, z }] = SOCKETS
    it.go(beside(SOCKETS[0]))
    it.use()
    it.go({ x, z: z + 4 })
    // 받침을 등지고 친다. 커서만 비킨 것이 아니라 판정이 2 m 넘게 떨어진다
    expect(typesOf(it.heavy({ x, z: z + 9 }, 850))).not.toContain('wedgeStruck')
    expect(it.run.wedgesDriven).toBe(0)
  })

  test('번진 열은 한 단씩 식는다', () => {
    const it = enter(holding())
    it.go(beside(SOCKETS[0]))
    it.use()
    it.heavy(SOCKETS[0], 400)
    const { facilities } = it.sim.view.world
    expect(facilities?.wedges[0]).toBe('hot')
    it.wait(240)
    expect(facilities?.wedges[0]).toBe('warm')
    it.wait(240)
    expect(facilities?.wedges[0]).toBe('cold')
  })
})

describe('숲의 지점', () => {
  test('못골의 저장을 이어 종을 울리면 그을음마을의 등이 켜지고 적 레벨에 맞는 경험치를 준다', () => {
    const it = enter(pondDone())
    it.go(usable('poi.stokeBell', 'bell'))
    const { xp, level } = it.run
    expect(level).toBe(3)
    const events = it.use()
    expect(of(events, 'bellRung')).toMatchObject([{ district: 'district.stoke' }])
    expect(it.run.xp - xp).toBe(xpOf(3, 4))
    expect(it.run.lastTouched).toBe('poi.stokeBell')
    expect(typesOf(events)).not.toContain('pondFinished')
  })

  test('상자의 장비는 레벨 3이고 곧바로 가방에 든다', () => {
    const it = enter(pondDone())
    it.go(usable('poi.kilnCamp', 'chest'))
    const events = it.use()
    expect(of(events, 'lootTaken').map(({ item }) => item.itemLevel)).toEqual([3, 3, 3, 3])
    expect(it.run.chests).toEqual(['poi.kilnCamp', 'poi.millCamp'])
    expect(it.sim.view.world.facilities?.chestsOpen['poi.kilnCamp']).toBe(true)
  })

  test('담금통은 질김을 주고, 숯마당 제단은 파도 셋 뒤에 풀무 숨을 준다', () => {
    const it = enter(pondDone())
    it.go(usable('poi.eavesVat', 'vat'))
    expect(of(it.use(), 'temperGained')).toMatchObject([{ kind: 'tough', stage: 3 }])
    it.go(usable('poi.charAltar', 'altar'))
    const all = [...it.use()]
    expect(typesOf(all)).toContain('altarStarted')
    for (let i = 0; i < 1_500 && it.run.altar; i++) all.push(...it.step(debug({ op: 'kill' })))
    expect(of(all, 'waveStarted').map(({ count }) => count)).toEqual([4, 6, 9])
    expect(of(all, 'skillGained')).toMatchObject([{ id: 'skill.bellowsBreath', equipped: true }])
    expect(it.player.skills.map(({ id }) => id)).toEqual([
      ...['skill.ringIron', 'skill.bellowsBreath', null],
    ])
    expect(encodeSave(it.sim.exportSave()).repairs).toEqual([])
    expect(it.problems).toEqual([])
  })
})

describe('숯어미', () => {
  const fight = (it: ReturnType<typeof enter>) =>
    it.wait(2, debug({ op: 'teleport', x: CHAR_YARD_BOSS.x + 10, z: CHAR_YARD_BOSS.z }))

  test('꺾으면 쐐기와 방울과 장비가 저장보다 먼저 손에 들어온다', () => {
    const it = enter(pondDone())
    expect(typesOf(fight(it))).toContain('bossFightStarted')
    const { scrap } = it.run
    const events = it.step(debug({ op: 'kill' }))
    expect(of(events, 'rattleGained')).toMatchObject([
      { id: 'rattle.ashWindPouch', equipped: false },
    ])
    expect(of(events, 'lootTaken').every(({ item }) => item.itemLevel === 5)).toBe(true)
    expect(events.at(-1)).toMatchObject({ type: 'saveRequested', reason: 'foreman' })
    expect(it.run.scrap).toBeGreaterThanOrEqual(scrap + scrapOf(5, FOREMAN.xpGrade))
    expect(it.run).toMatchObject({ wedge: 'held', wedgesDriven: 0 })
    expect(it.player.wedgeInHand).toBe(true)
    // 숯어미의 쐐기를 들어도 제 터에서 나올 수 있고, 박기 전에는 그을음 단이 그대로다
    expect(it.sim.view.world.gates['gate.charMother']).toBe(true)
    expect(it.sim.view.world.sootStage).toBe(3)
    expect(it.problems).toEqual([])
  })

  test('두 번째로 쓰러진 뒤부터 생명이 깎인 채로 열리고, 물러나기만 하면 그대로다', () => {
    const it = enter(pondDone())
    const starts: number[] = []
    for (let i = 0; i < 8; i++) {
      fight(it)
      starts.push(Math.round((it.sim.view.boss?.health01 ?? 0) * 100))
      it.step(debug({ op: 'health', value: 0 }))
      it.step({ type: 'revive' })
      expect(distance(it.player, CHAR_YARD_BOSS)).toBeGreaterThan(CHAR_MOTHER.yardRadius)
    }
    expect(starts).toEqual([100, 100, 90, 80, 70, 60, 60, 60])
    expect(it.problems).toEqual([])
  })
})

describe('재바람 주머니', () => {
  /** 곁의 적이 예고를 시작할 때까지 기다린다 */
  const threatened = (worn: boolean) => {
    const it = enter(
      pondDone((save) => {
        save.rattles.owned = ['rattle.ashWindPouch', 'rattle.downbeat']
        save.rattles.worn = [worn ? 'rattle.ashWindPouch' : 'rattle.downbeat', null, null]
      }),
    )
    it.go(usable('poi.stokeBell', 'bell'))
    const { x, z } = it.player
    it.step(debug({ op: 'spawn', enemy: 'enemy.shambler', x: x + 1.6, z: z + 0.5 }))
    for (let i = 0; i < 400; i++) {
      if (of(it.step(), 'telegraphStarted').length > 0) return it
    }
    throw new Error('예고가 없다')
  }
  const { heatFrom, heatCost } = ASH_WIND_POUCH

  test('열기 50 이상에서 구르면 예고를 끊고 10을 쓴다', () => {
    const it = threatened(true)
    it.step(debug({ op: 'heat', value: heatFrom + 50 }))
    const events = it.step({ type: 'roll' })
    expect(of(events, 'attackCut')).toMatchObject([{ heat: heatCost }])
    expect(typesOf(events)).toContain('telegraphCancelled')
    expect(it.player.heat).toBeLessThanOrEqual(heatFrom + 50 - heatCost)
    expect(typesOf(it.wait(ROLL.totalTicks))).not.toContain('playerHurt')
    expect(it.problems).toEqual([])
  })

  test('열기가 모자라거나 달지 않았으면 그냥 구른다', () => {
    const cold = threatened(true)
    cold.step(debug({ op: 'heat', value: heatFrom - 100 }))
    expect(typesOf(cold.step({ type: 'roll' }))).not.toContain('attackCut')
    const plain = threatened(false)
    plain.step(debug({ op: 'heat', value: heatFrom + 100 }))
    expect(typesOf(plain.step({ type: 'roll' }))).not.toContain('attackCut')
  })

  test('여럿을 끊어도 열기는 한 번만 쓰고, 보스의 공격은 끊지 못한다', () => {
    const worn = () =>
      enter(
        pondDone((save) => {
          save.rattles.owned = ['rattle.ashWindPouch', 'rattle.downbeat']
          save.rattles.worn = ['rattle.ashWindPouch', null, null]
        }),
      )
    const it = worn()
    it.go(usable('poi.stokeBell', 'bell'))
    const { x, z } = it.player
    for (const side of [-1, 1]) {
      it.step(debug({ op: 'spawn', enemy: 'enemy.shambler', x: x + 1.8 * side, z: z + 0.5 }))
    }
    const winding = () =>
      it.sim.view.enemies.filter(({ alive, motion }) => alive && motion.endsWith('.windup')).length
    for (let i = 0; i < 1_500 && winding() < 2; i++) {
      it.step(debug({ op: 'health', value: 1 }), debug({ op: 'heat', value: heatFrom + 50 }))
    }
    expect(winding()).toBe(2)
    const cut = of(it.step({ type: 'roll' }), 'attackCut')
    expect(cut).toHaveLength(2)
    expect(cut.reduce((sum, { heat }) => sum + heat, 0)).toBe(heatCost)

    const boss = worn()
    boss.wait(2, debug({ op: 'teleport', x: CHAR_YARD_BOSS.x + 3, z: CHAR_YARD_BOSS.z }))
    let started = false
    for (let i = 0; i < 600 && !started; i++) {
      started =
        of(boss.step(debug({ op: 'heat', value: heatFrom + 50 })), 'telegraphStarted').length > 0
    }
    expect(started).toBe(true)
    expect(typesOf(boss.step({ type: 'roll' }))).not.toContain('attackCut')
  })

  test('끓는 동안에는 열기를 쓰지 않는다', () => {
    const it = threatened(true)
    it.step(debug({ op: 'heat', value: 1_000 }))
    for (let i = 0; i < 400 && it.player.boil.state !== 'running'; i++) it.step()
    for (let i = 0; i < 400; i++) {
      const events = it.step({ type: 'roll' })
      const [cut] = of(events, 'attackCut')
      if (cut) {
        expect(cut.heat).toBe(0)
        return
      }
      if (it.player.boil.state !== 'running') break
    }
    throw new Error('끓는 동안 끊지 못했다')
  })
})
