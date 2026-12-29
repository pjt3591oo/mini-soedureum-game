// 되울림과 벼린 단(03의 14절). 싸움은 시험용 명령으로 줄이고, 단계의 시작부터 다음 단계가 열릴 때까지를 잇는다.
import { describe, expect, test } from 'vitest'
import { BELL_TONGUE } from '../../src/data/bellTongue.ts'
import {
  itemLevelMost,
  MASTERY_MOST,
  MASTERY_SCRAP,
  masteryXp,
  TIER_PACK,
  tierLevels,
  tierNamed,
} from '../../src/data/echo.ts'
import { LEVEL_MAX } from '../../src/data/levels.ts'
import { stageOfBoss } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import type { BossId } from '../../src/shared/ids.ts'
import { createRng } from '../../src/shared/rng.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { Command, DeepReadonly, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { gainMastery, masteryLeft, spendMastery } from '../../src/sim/echo/mastery.ts'
import { echoRoster } from '../../src/sim/echo/roster.ts'
import { rollBonus, rollForemanDrops } from '../../src/sim/growth/loot.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { endedAt, worldOf } from './stageSaves.ts'

const reload = (save: SaveData): SaveData => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  expect(read.repairs).toEqual([])
  return read.save
}
const before = courtyardSave()
/** 엔딩을 보고 대주조당에 선 저장 */
const ended = endedAt(withEnding({ ...before, level: LEVEL_MAX, xp: 0 }, 5), 'stage.greatFoundry')

function play(save: SaveData) {
  const world = worldOf(save.stage?.now ?? 'stage.pond')
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'echo', runSeed: 7, world, save },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const broken: string[] = []
  const events: SimEvent[] = []
  const drain = () => {
    const out = sim.drainEvents()
    events.push(...out)
    return out
  }
  const step = (commands: Command[] = []) => {
    sim.step(commands)
    const out = drain()
    if (seen) broken.push(...invariants(seen, out))
    return out
  }
  step()
  const menu = (...commands: Parameters<typeof sim.applyPaused>[0]) => {
    sim.applyPaused(commands)
    return drain()
  }
  const { run } = sim.view
  if (!run) throw new Error('회차가 없다')
  /** 시험에서만 상태를 고친다 */
  const state = () => seen as unknown as SimState
  return { ...recorded, world, sim, run, step, menu, state, broken, events }
}
type Play = ReturnType<typeof play>
const goTo = ({ x, z }: Vec2): Command => ({ type: 'debug', op: 'teleport', x, z })
const HEAL: Command = { type: 'debug', op: 'health', value: 1 }
const KILL: Command = { type: 'debug', op: 'kill' }
/** 그 보스의 땅으로 건너간다. app처럼 저장을 옮겨 다시 연다 */
function cross(it: Play, to: StageId): Play {
  const left = it.menu({ type: 'goStage', to })
  expect(typesOf(left)).toContain('stageLeft')
  expect(it.broken).toEqual([])
  return play(reload(it.sim.exportSave()))
}
/** 터에 들어가 싸움이 시작되면 생명을 없앤다. 꺾은 틱의 사건을 준다 */
function slay(it: Play, boss: BossId): readonly SimEvent[] {
  const at = it.world.land.layout.pois.find((each) => each.boss === boss)?.at
  if (!at) throw new Error(boss)
  it.step([goTo({ x: at.x, z: at.z + 6 })])
  for (let i = 0; i < 3000; i++) {
    const now = it.sim.view.boss
    const commands: Command[] = [HEAL]
    if (now && i % 20 === 0) {
      if (now.tongue && now.phase === 1)
        commands.push({ type: 'debug', op: 'bell', heat: BELL_TONGUE.plateHeat })
      else commands.push(KILL)
    }
    const out = it.step(commands)
    if (out.some((each) => each.type === 'bossSlain' && each.boss === boss)) return out
  }
  throw new Error(`꺾지 못했다: ${boss}`)
}
const typesOf = (events: readonly SimEvent[]) => events.map(({ type }) => type)
const rejects = (events: readonly SimEvent[]) =>
  events.flatMap((each) => (each.type === 'commandRejected' ? [each.reason] : []))

describe('단계 0', () => {
  test('엔딩을 보기 전과 본 뒤의 옛 저장이 그대로 열리고 칸을 만들지 않는다', () => {
    expect(ended).not.toHaveProperty('echo')
    const young = play(before)
    expect(young.run.echo).toBeNull()
    expect(rejects(young.menu({ type: 'startEcho', tier: 1 }))).toEqual(['unavailable'])
    const it = play(ended)
    expect(it.run.echo).toMatchObject({ tier: 0, open: 1, cleared: false, lock: null })
    expect(it.sim.exportSave()).not.toHaveProperty('echo')
    expect(it.state().run).not.toHaveProperty('echo')
    expect(it.state().land).not.toHaveProperty('tier')
    expect(it.state().enemies.items.every((each) => !Object.hasOwn(each, 'elite2'))).toBe(true)
  })

  test('무리는 같은 배열이고, 도편수의 장비는 같은 난수에서 같다', () => {
    for (const { land } of STAGE_IDS.map(worldOf)) {
      for (const spawn of land.spawns) {
        expect(echoRoster(spawn, spawn.members, 0)).toBe(spawn.members)
      }
    }
    expect(rollForemanDrops(createRng(3), 9, 0)).toEqual(rollForemanDrops(createRng(3), 9))
  })
})

describe('단계의 세기', () => {
  test('1단계는 이야기의 끝(도편수 11)보다 높고 단계마다 오른다', () => {
    expect(tierLevels(1).foreman).toBeGreaterThan(11)
    for (let tier = 2; tier <= 10; tier++) {
      expect(tierLevels(tier).foreman).toBeGreaterThan(tierLevels(tier - 1).foreman)
      expect(itemLevelMost(tier)).toBeGreaterThanOrEqual(tierLevels(tier).foreman)
    }
  })

  test('무리는 단계마다 줄지 않고 상한을 넘지 않으며, 4단계부터 정예의 성질이 둘이다', () => {
    let elites = [0, 0]
    for (const spawn of STAGE_IDS.flatMap((id) => worldOf(id).land.spawns)) {
      let least = spawn.members.length
      for (let tier = 1; tier <= 10; tier++) {
        const roster = echoRoster(spawn, spawn.members, tier)
        expect(roster.length).toBeGreaterThanOrEqual(least)
        expect(roster.length).toBeLessThanOrEqual(Math.max(TIER_PACK.most, spawn.members.length))
        least = roster.length
        const two = roster.filter(({ elite2 }) => elite2)
        if (tier < TIER_PACK.twoFrom) expect(two).toEqual([])
        for (const { elite, elite2 } of two) {
          expect(elite).not.toBe(elite2)
          expect(elite2).not.toBe('elite.chilling')
        }
      }
      const count = (tier: number) =>
        echoRoster(spawn, spawn.members, tier).filter(({ elite }) => elite).length
      elites = [elites[0] + count(0), elites[1] + count(10)]
    }
    expect(elites[1]).toBeGreaterThan(elites[0])
  })

  test('이름쇠의 확률은 표대로다', () => {
    const rng = createRng(9)
    for (const [source, tier] of [
      ['common', 1],
      ['elite', 1],
      ['chest', 10],
    ] as const) {
      let got = 0
      for (let i = 0; i < 20_000; i++) if (rollBonus(rng, source, 13, [], [], { tier })) got += 1
      const want = tierNamed(source, tier) / 1000
      expect(Math.abs(got / 20_000 - want)).toBeLessThan(0.012)
    }
  })
})

const { usables = [], pois } = STAGE_MAPS['stage.greatFoundry'].layout
const tongueYard = pois.find(({ id }) => id === 'poi.greatBell')?.at as Vec2
const gateBell = usables.find(({ poi, kind }) => poi === 'poi.gateBell' && kind === 'bell') as Vec2
const byBell = { x: gateBell.x, z: gateBell.z + 1.4 }

test('1단계를 시작해 도편수 셋과 종의 혀를 꺾으면 2단계가 열리고, 저장을 이어도 같다', () => {
  const last = 'stage.greatFoundry'
  let it = play(ended)
  const bells = [...it.run.bells]
  expect(rejects(it.menu({ type: 'startEcho', tier: 2 }))).toEqual(['unavailable'])
  expect(rejects(it.menu({ type: 'startEcho', tier: 0 }))).toEqual(['invalid'])
  const started = it.menu({ type: 'startEcho', tier: 1 })
  expect(typesOf(started)).toEqual(expect.arrayContaining(['echoStarted', 'saveRequested']))
  expect(it.run.echo).toMatchObject({ tier: 1, open: 1, beaten: [], tongueOpen: false })
  expect(it.run.chests).toEqual([])
  expect([it.run.bells, it.run.done.length]).toEqual([bells, ended.world.done.length])

  // 셋을 꺾기 전에는 종의 혀가 서지 않는다
  it.step([goTo(tongueYard)])
  for (let i = 0; i < 120; i++) it.step([HEAL])
  expect(it.state().boss ?? null).toBeNull()

  it.step([goTo(byBell), KILL])
  it.step([HEAL])
  for (let i = 0; i < 600 && it.run.stage?.lock; i++) it.step([HEAL])
  for (const boss of ['boss.greatBellows', 'boss.charMother', 'boss.cauldronKeeper'] as const) {
    it = cross(it, stageOfBoss(boss))
    const named = it.run.echo?.named.length ?? 0
    const out = slay(it, boss)
    expect(typesOf(out)).not.toContain('wedgeTaken')
    expect(it.run.echo?.named.length).toBeGreaterThan(named)
    expect(it.run.echo?.beaten).toContain(boss)
    for (let i = 0; i < 600 && it.run.stage?.lock; i++) it.step([HEAL, KILL])
  }
  it = cross(it, last)
  expect([it.run.wedge, it.run.wedgesDriven]).toEqual(['none', 3])
  expect(it.run.echo).toMatchObject({ tongueOpen: true, cleared: false })

  // 여기에서 껐다 켜도 이번 단계의 것이 남는다
  const half = reload(it.sim.exportSave())
  expect(half.echo?.beaten).toHaveLength(3)
  const next = play(half)
  expect(next.run.echo).toMatchObject({ tier: 1, tongueOpen: true })

  const out = slay(next, 'boss.bellTongue')
  expect(next.events.some(({ type }) => type === 'endingStep')).toBe(false)
  const cleared = out.find((each) => each.type === 'echoCleared')
  expect(cleared).toMatchObject({ tier: 1, opened: 2 })
  expect(typesOf(out)).toContain('saveRequested')
  expect(next.state().boss ?? null).toBeNull()
  expect(next.sim.view.ending).toBeNull()
  expect(next.run.echo).toMatchObject({ tier: 1, open: 2, cleared: true })

  // 끝낸 뒤에는 셈이 멈추고 세계는 돈다
  const { ticks } = next.run.echo ?? {}
  for (let i = 0; i < 60; i++) next.step([HEAL])
  expect(next.run.echo?.ticks).toBe(ticks)
  expect(next.state().boss ?? null).toBeNull()

  // 2단계는 울린 곁종 곁에서 고른다
  const after = play(reload(next.sim.exportSave()))
  after.step([goTo(tongueYard)])
  expect(rejects(after.menu({ type: 'startEcho', tier: 2 }))).toEqual(['notAtBell'])
  after.step([goTo(byBell)])
  expect(rejects(after.menu({ type: 'startEcho', tier: 2 }))).toEqual([])
  expect(after.run.echo).toMatchObject({ tier: 2, open: 2, beaten: [], named: [], kills: 0 })
  after.step()
  expect(reload(after.sim.exportSave()).echo).toMatchObject({ tier: 2, open: 2 })

  expect([...it.broken, ...next.broken, ...after.broken]).toEqual([])
  const again = playReplay(JSON.parse(JSON.stringify(next.exportReplay())), next.world)
  expect(again.finalHash).toBe(next.sim.hash())
})

test('방울을 이미 고른 굴은 단계마다 한 번 장비와 재료로 갈음한다', () => {
  const pit = 'poi.charPit'
  const done = [...ended.world.done, pit].sort()
  const it = play(
    endedAt(
      { ...ended, world: { ...ended.world, done, found: done } } as SaveData,
      'stage.charWood',
    ),
  )
  it.menu({ type: 'startEcho', tier: 1 })
  const rooms = it.world.land.spawns.filter(({ place }) => place === pit)
  const clear = () => {
    for (const at of rooms) {
      it.step([goTo(at)])
      for (let i = 0; i < 90; i++) it.step(i % 20 === 10 ? [HEAL, KILL] : [HEAL])
    }
  }
  clear()
  const paid = () => it.events.filter(({ type }) => type === 'echoSitePaid').length
  expect([it.run.echo?.sites, paid()]).toEqual([[pit], 1])
  clear()
  expect(paid()).toBe(1)
  expect(it.broken).toEqual([])
})

describe('벼린 단', () => {
  test('경험치가 단을 채우고, 다 찬 뒤에는 단마다 쇳조각이다', () => {
    const first = gainMastery(undefined, masteryXp(0) + 5)
    expect(first).toMatchObject({ mastery: { rank: 1, xp: 5 }, ranked: [1], scrapped: 0 })
    const full = { ...first.mastery, rank: MASTERY_MOST, xp: 0 }
    const more = gainMastery(full, masteryXp(MASTERY_MOST) * 2)
    expect(more).toMatchObject({ mastery: { rank: MASTERY_MOST, xp: 0 }, scrapped: 2 })
    expect(MASTERY_SCRAP).toBeGreaterThan(0)
  })

  test('얻은 만큼, 갈래의 상한까지만 나눈다', () => {
    const { points } = gainMastery(undefined, 0).mastery
    const now = { rank: 20, xp: 0, points }
    expect(spendMastery(undefined, 'mastery.edge', 1)).toBe('unavailable')
    expect(spendMastery(now, 'mastery.edge', 16)).toBe('cap')
    expect(spendMastery(now, 'mastery.edge', 21)).toBe('points')
    const spent = spendMastery(now, 'mastery.edge', 15)
    if (typeof spent === 'string') throw new Error(spent)
    expect(masteryLeft(spent)).toBe(5)
  })

  test('나누면 능력이 오르고, 값 없이 되돌리고, 저장을 오간다', () => {
    const points = gainMastery(undefined, 0).mastery.points
    const growth = { ...ended.growth, mastery: { rank: 12, xp: 40, points } } as SaveData['growth']
    const it = play(reload({ ...ended, growth }))
    const { healthMax } = it.sim.view.player
    const spend = { type: 'spendMastery', mastery: 'mastery.hide', points: 10 } as const
    expect(rejects(it.menu(spend))).toEqual([])
    expect(it.sim.view.player.healthMax).toBeGreaterThan(healthMax)
    expect(it.run.growth?.mastery).toMatchObject({ rank: 12, left: 2 })
    it.step()
    expect(reload(it.sim.exportSave()).growth?.mastery?.points['mastery.hide']).toBe(10)
    expect(rejects(it.menu({ type: 'resetMastery' }))).toEqual([])
    it.step()
    expect(it.sim.view.player.healthMax).toBe(healthMax)
    expect(it.run.growth?.mastery?.left).toBe(12)
    expect(it.broken).toEqual([])
  })
})

test('엔딩을 보지 않은 저장에 끼워 넣은 되울림과 벼린 단은 버린다', () => {
  const echo = { tier: 3, open: 3, beaten: [], sites: [], named: [], ticks: 0, kills: 0 }
  const read = decodeSave(JSON.stringify({ ...JSON.parse(encodeSave(before).text), echo }))
  if (read.status !== 'ok') throw new Error(read.status)
  expect(read.repairs).toContain('echo')
  expect(read.save).not.toHaveProperty('echo')
})
