// 능력치, 상태, 스킬, 문양, 방울, 이름쇠를 진짜 월드에서 본다(spec/growth.md의 1, 2.4, 4, 5, 6.1절). 효과마다 하나씩, 겹치는 차례, 명령과 거절, 저장, 재생.
// 기대하는 수는 설계에서 손으로 옮겨 적었다. 적을 부르고 열기와 자리를 맞추는 데만 디버그 명령을 쓴다.
import { beforeAll, describe, expect, test } from 'vitest'
import type { GrowthSave } from '../../src/shared/growth.ts'
import type { GearAffixId, GearSlotId } from '../../src/shared/growthIds.ts'
import { RANK_LEVELS } from '../../src/shared/growthLimits.ts'
import type { EnemyId, HeadId, Medium, PoiId, RattleId, SkillId } from '../../src/shared/ids.ts'
import type { Command, Item, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import type { EnemyState } from '../../src/sim/ai/enemyState.ts'
import { playerPower } from '../../src/sim/combat/damage.ts'
import { hasStatus, statusLeft } from '../../src/sim/combat/status.ts'
import { gearStats } from '../../src/sim/growth/gear.ts'
import { sheetOf } from '../../src/sim/growth/sheet.ts'
import { noAttributes } from '../../src/sim/growth/state.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { FOREMAN_YARDS } from '../../src/sim/save/catalog.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { createStageWorld } from './stageWorld.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = createStageWorld('stage.pond')
})

const GATE: PoiId = 'poi.millBell'
const SLUICE: PoiId = 'poi.sluiceBell'
const Q: Command = { type: 'skill', slot: 0 }

const make = (
  slot: GearSlotId,
  affixes: [GearAffixId, number][] = [],
  rest: Partial<Item> = {},
): Item => ({
  slot,
  ...(slot === 'slot.head' && { head: 'head.broad' as const }),
  tier: (['blackIron', 'redCopper', 'brass', 'quenchSteel'] as const)[affixes.length],
  itemLevel: 5,
  affixes: affixes.map(([id, value]) => ({ id, value })),
  ...rest,
})
/** 이름쇠. 접사는 그 부위에 붙는 아무 셋이다 */
const named = (
  slot: GearSlotId,
  unique: NonNullable<Item['unique']>,
  affixes: [GearAffixId, number][],
  head?: HeadId,
): Item => make(slot, affixes, { tier: 'named', unique, ...(head && { head }) })
const HEAD_AFFIXES: [GearAffixId, number][] = [
  ['affix.damage', 5],
  ['affix.attackSpeed', 2],
  ['affix.heavyHeat', 2],
]

interface Setup {
  level?: number
  skills?: (SkillId | null)[]
  owned?: SkillId[]
  rattles?: RattleId[]
  engravings?: SaveData['engravings']
  growth?: Partial<GrowthSave>
  head?: Item
  apron?: Item
  wedge?: boolean
  scrap?: number
}

function saveOf(setup: Setup): SaveData {
  const { level = 5, skills = [], rattles = [], engravings, growth, wedge, scrap = 0 } = setup
  const save = createNewSave(7)
  Object.assign(save, { level, scrap })
  save.bells = { rung: [GATE, SLUICE], lastTouched: GATE }
  save.world.found = [GATE, SLUICE]
  save.world.done = [GATE, SLUICE]
  save.world.coldGateOpen = true
  save.tutorial.boilUnlocked = true
  const three = skills.slice(0, 3)
  const held = [...skills, ...(setup.owned ?? [])].filter((id) => id !== null)
  save.skills = {
    owned: [...new Set(held)].sort(),
    slots: [0, 1, 2].map((i) => three[i] ?? null),
  }
  save.rattles = { owned: [...rattles].sort(), worn: [0, 1, 2].map((i) => rattles[i] ?? null) }
  if (engravings) save.engravings = engravings
  if (setup.head) save.equipped['slot.head'] = setup.head
  if (setup.apron) save.equipped['slot.apron'] = setup.apron
  if (wedge) {
    save.foremen = { beaten: ['boss.cauldronKeeper'], wedgesDriven: 1 }
    const yard = FOREMAN_YARDS['boss.cauldronKeeper']
    save.world.found = [...save.world.found, yard].sort()
    save.world.done = [...save.world.done, yard].sort()
  }
  save.stage = {
    ...{ now: 'stage.pond', away: {} },
    cleared: wedge ? ['stage.pond', 'stage.charWood', 'stage.slagFlat'] : ['stage.pond'],
  }
  save.growth = {
    ...{ attributes: noAttributes(), ranks: {}, branches: {}, passives: {}, worn: {} },
    ...{ stash: new Array(48).fill(null), goods: {}, quick: [null, null, null, null] },
    ...{ slot3: skills[3] ?? null, marks: [] },
    ...growth,
  }
  expect(encodeSave(save).repairs).toEqual([])
  return save
}

function open(setup: Setup = {}) {
  let last: SimState | null = null
  const save = saveOf(setup)
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save },
    trace: (now) => {
      last = now as SimState
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const problems: string[] = []
  const events: SimEvent[] = []
  const step = (...commands: Command[]) => {
    sim.step(commands)
    const fresh = [...sim.drainEvents()]
    // 디버그로 열기를 바꾼 틱에는 까닭이 없다
    for (const each of last ? invariants(last, fresh) : []) {
      const [, what] = each.split('틱: ')
      if (!what.includes('까닭 없이') && !problems.includes(what)) problems.push(what)
    }
    events.push(...fresh)
  }
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step()
  }
  step()
  const state = last as unknown as SimState
  const { player, enemies, run } = state
  if (!run) throw new Error('회차가 없다')
  // 종에서 떨어진 땅의 서쪽 가에 서서 동쪽을 겨눈다
  const home = { x: 100, z: 850 }
  const it = {
    ...{ sim, state, player, run, recorded, save, problems, events, step, wait, home },
    of: <T extends SimEvent['type']>(type: T) =>
      events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type),
    menu(command: MenuCommand): string | null {
      sim.applyPaused([command])
      const fresh = [...sim.drainEvents()]
      events.push(...fresh)
      const denied = fresh.find((each) => each.type === 'commandRejected')
      return denied?.type === 'commandRejected' ? denied.reason : null
    },
    /** 플레이어에게서 떨어진 자리에 가만히 선 적 */
    foe(dx: number, dz = 0, id: EnemyId = 'enemy.shambler', medium: Medium = 'ash'): EnemyState {
      const slot = enemies.items.findIndex((each) => !each.alive)
      const at = { x: player.x + dx, z: player.z + dz }
      const spawn = { ...at, medium, level: 1, passive: true }
      sim.applyPaused([{ type: 'debug', op: 'spawn', enemy: id, ...spawn }])
      const enemy = enemies.items[slot]
      enemy.healthMax = 1e6
      enemy.health = 1e6
      return enemy
    },
    heat(value: number) {
      player.hitAt = state.tick
      sim.applyPaused([{ type: 'debug', op: 'heat', value }])
    },
    /** 치명타를 뺀 피해의 합(W) */
    taken(enemy: EnemyState): number {
      const index = enemies.items.indexOf(enemy)
      let sum = 0
      for (const { target, damage, critical } of it.of('hitLanded')) {
        const times = critical ? 1.5 + (player.gear?.critDamage ?? 0) : 1
        if (target.index === index) sum += damage / times
      }
      return sum / playerPower(player)
    },
    effect: (id: string) => run.growth.effects.find((each) => each.id === id),
    aim: (dx: number, dz = 0) =>
      step({
        type: 'aim',
        x: Math.round((player.x + dx) * 32),
        z: Math.round((player.z + dz) * 32),
      }),
  }
  step({ type: 'debug', op: 'teleport', ...home })
  wait(2)
  it.aim(5)
  return it
}
type Open = ReturnType<typeof open>

/** 지은 갈래와 단계. 점수가 모자라지 않게 레벨을 올려 둔다 */
const grown = (skill: SkillId, branch?: 'a' | 'b', rank: 1 | 2 | 3 | 4 | 5 = branch ? 3 : 1) => ({
  level: 12,
  skills: [skill],
  growth: { ranks: { [skill]: rank }, branches: branch ? { [skill]: branch } : {} },
})

describe('능력치', () => {
  test('레벨마다 3점이고 한 능력치는 레벨 + 4까지다. 거절하면 그대로다', () => {
    const it = open({ level: 4 })
    const spend = (points: number) =>
      it.menu({ type: 'spendAttribute', attribute: 'attribute.grit', points })
    expect(it.sim.view.run?.growth?.points).toEqual({ attribute: 9, skill: 3 })
    expect(spend(10)).toBe('points')
    expect(spend(9)).toBe('cap')
    const before = it.player.healthMax
    expect(spend(8)).toBeNull()
    expect(it.player.healthMax).toBeGreaterThan(before)
    expect(it.sim.view.run?.growth?.points.attribute).toBe(1)
    expect(it.menu({ type: 'spendSuggested' })).toBeNull()
    expect(it.sim.view.run?.growth?.points.attribute).toBe(0)
  })

  test('다시 나누기는 울린 곁종 곁에서만 되고 레벨 5부터 레벨 × 20의 쇳조각이 든다', () => {
    const it = open({ level: 5, scrap: 150 })
    expect(it.menu({ type: 'spendSuggested' })).toBeNull()
    expect(it.menu({ type: 'resetAttributes' })).toBe('notAtBell')
    expect(it.menu({ type: 'travel', bell: GATE })).toBeNull()
    it.step()
    expect(it.menu({ type: 'resetAttributes' })).toBeNull()
    expect(it.run.scrap).toBe(50)
    expect(it.run.growth.attributes).toEqual(noAttributes())
    expect(it.menu({ type: 'resetSkills' })).toBe('materials')
  })

  test('세부 수치 17줄의 값은 규칙이 쓰는 값과 같고, 까닭을 더하면 값이다', () => {
    const attributes = { ...noAttributes(), 'attribute.might': 9, 'attribute.deft': 11 }
    Object.assign(attributes, { 'attribute.ember': 6, 'attribute.grit': 4 })
    const equipped = {
      'slot.head': named('slot.head', 'unique.ninthStroke', HEAD_AFFIXES, 'head.broad'),
      'slot.apron': make('slot.apron', [['affix.armor', 7]]),
      'slot.tongGloves': make('slot.tongGloves', [
        ['affix.health', 8],
        ['affix.damage', 4],
      ]),
    }
    const worn = {
      'slot.hood': make('slot.hood'),
      'slot.boots': make('slot.boots'),
      'slot.belt': make('slot.belt', [['affix.cooldown', 6]]),
      'slot.seal': named('slot.seal', 'unique.brokenSeal', [
        ['affix.skillPower', 5],
        ['affix.cooldown', 6],
        ['affix.heatGain', 6],
      ]),
      'slot.nameTag': make('slot.nameTag'),
    }
    const growth = { attributes, worn, passives: { 'passive.bottleCraft': 2 as const } }
    const stats = gearStats(12, equipped, growth, 'job.quencher')
    const sheet = Object.fromEntries(
      sheetOf(12, equipped, growth).map((line) => {
        const sum = line.parts.reduce((total, { amount }) => total + amount, 0)
        expect(sum, line.id).toBeCloseTo(line.value, 9)
        return [line.id.replace('sheet.', ''), line.value]
      }),
    )
    expect(Object.keys(sheet)).toHaveLength(17)
    expect(sheet.power).toBeCloseTo(stats.power, 9)
    expect(sheet.healthMax).toBeCloseTo(stats.healthMax, 0)
    const same = ['attackSpeed', 'moveSpeed', 'skillPower', 'quenchPower', 'heatGain', 'cooldown']
    for (const id of [...same, 'temperTime', 'ailResist', 'eliteDamage', 'healOnKill']) {
      expect(sheet[id], id).toBeCloseTo((stats as unknown as Record<string, number>)[id] ?? 0, 9)
    }
    expect(sheet.armor).toBeCloseTo(stats.armor, 9)
    expect(sheet.critDamage).toBeCloseTo(0.5 + (stats.critDamage ?? 0), 9)
  })
})

describe('스킬의 점수와 칸', () => {
  test('익히면 빈 칸에 들고, 단계는 레벨에 묶이고, 갈래 셋은 2단계부터다', () => {
    const it = open({ level: 5 })
    const rank = (skill: SkillId) => it.menu({ type: 'rankSkill', skill })
    expect(rank('skill.ringIron')).toBe('unavailable')
    expect(rank('skill.emberCloak')).toBe('level')
    expect(rank('skill.pinNail')).toBeNull()
    expect(it.player.skills[0].id).toBe('skill.pinNail')
    expect(it.menu({ type: 'chooseBranch', skill: 'skill.pinNail', branch: 'a' })).toBe('level')
    expect(rank('skill.pinNail')).toBeNull()
    for (const branch of ['a', 'b', 'c'] as const) {
      expect(it.menu({ type: 'chooseBranch', skill: 'skill.pinNail', branch })).toBeNull()
      expect(it.run.growth.branches['skill.pinNail']).toBe(branch)
    }
    expect(it.menu({ type: 'chooseBranch', skill: 'skill.pinNail', branch: 'd' as 'a' })).toBe(
      'invalid',
    )
    expect(rank('skill.pinNail')).toBeNull()
    expect(rank('skill.pinNail')).toBe('level')
    expect(it.menu({ type: 'rankPassive', passive: 'passive.keenEye' })).toBeNull()
    expect(it.menu({ type: 'rankPassive', passive: 'passive.callus' })).toBe('points')
    expect(it.menu({ type: 'unequipSkill', slot: 0 })).toBeNull()
    expect(it.player.skills[0].id).toBeNull()
    expect(RANK_LEVELS[4]).toBe(7)
  })

  test('넷째 칸은 쐐기를 박은 뒤에만 있고 거기 든 것도 쓴다', () => {
    const none = open({ skills: ['skill.pinNail'], owned: ['skill.hammerRush'] })
    const put = { type: 'equipSkill', slot: 3, skill: 'skill.hammerRush' } as const
    expect(none.menu(put)).toBe('invalid')
    const skills: SkillId[] = ['skill.pinNail', 'skill.slagThrow', 'skill.quenchSplash']
    const it = open({ skills: [...skills, 'skill.hammerRush'], wedge: true })
    expect(it.player.skills).toHaveLength(4)
    it.step({ type: 'skill', slot: 3 })
    expect(it.player.cast?.skill).toBe('skill.hammerRush')
  })

  test('단계마다 피해가 8% 늘고 재사용이 2% 준다', () => {
    const it = open(grown('skill.pinNail', undefined, 5))
    const foe = it.foe(2)
    it.step(Q)
    expect(it.player.skills[0].cooldownTicks).toBe(Math.round(150 * 0.92))
    it.wait(20)
    expect(it.taken(foe)).toBeCloseTo(2.6 * 1.32, 6)
  })
})

describe('새 스킬', () => {
  const use = (it: Open, ticks = 40) => {
    it.step(Q)
    it.wait(ticks)
  }

  test('탕도 갈고리는 첫 적을 1W로 때려 1.5 m 앞으로 끌어온다. 달구면 띠의 모두다', () => {
    for (const heated of [false, true]) {
      const it = open(grown('skill.runnerHook'))
      const near = it.foe(6)
      const far = it.foe(9)
      if (heated) it.heat(600)
      use(it)
      const gap = (foe: EnemyState) => Math.hypot(foe.x - it.player.x, foe.z - it.player.z)
      expect(it.taken(near)).toBeCloseTo(1, 6)
      expect(gap(near) - near.radius).toBeLessThan(2.6)
      expect(it.taken(far)).toBeCloseTo(heated ? 1 : 0, 6)
      if (!heated) expect(gap(far)).toBeCloseTo(9, 1)
      expect(it.problems).toEqual([])
    }
  })

  test('갈고리의 갈래: 긴 사슬은 15 m, 거센 끌기는 1.6W에 금 감 하나다', () => {
    const long = open(grown('skill.runnerHook', 'a'))
    const far = long.foe(14)
    use(long)
    expect(long.taken(far)).toBeGreaterThan(1)
    const hard = open(grown('skill.runnerHook', 'b'))
    const foe = hard.foe(5)
    use(hard)
    expect(foe.cracked?.stacks).toBe(1)
  })

  test('되울림 말뚝은 적중한 휘두름마다 둘레 3 m를 0.4W로 울리고 360틱 뒤 사라진다', () => {
    const it = open(grown('skill.echoStake'))
    it.aim(4)
    use(it, 35)
    expect(it.player.stake).toMatchObject({ heated: false, total: 360 })
    const byStake = it.foe(5.5)
    const struck = it.foe(1.5)
    it.step({ type: 'light', down: true })
    it.wait(20)
    it.step({ type: 'light', down: false })
    expect(it.taken(struck)).toBeGreaterThan(0)
    const rings = it.of('skillStruck').filter(({ skill }) => skill === 'skill.echoStake').length - 1
    expect(rings).toBeGreaterThan(0)
    expect(it.taken(byStake)).toBeCloseTo(0.4 * rings, 6)
    it.wait(360)
    expect(it.player.stake).toBeUndefined()
    expect(it.problems).toEqual([])
  })

  test('말뚝은 가까운 적을 꾀어 대신 맞고, 달군 말뚝을 때린 적은 느려진다', () => {
    const it = open(grown('skill.echoStake'))
    it.aim(6)
    it.heat(600)
    use(it, 20)
    expect(it.player.stake?.heated).toBe(true)
    const foe = it.foe(8)
    foe.passive = false
    foe.aware = true
    let lured = false
    let slowed = false
    const health = it.player.health
    for (let i = 0; i < 240; i++) {
      it.step()
      lured ||= hasStatus(foe, 'status.lured')
      slowed ||= hasStatus(foe, 'status.slow')
    }
    expect(lured).toBe(true)
    expect(slowed).toBe(true)
    expect(it.player.health).toBe(health)
  })

  test('메몰이는 5 m를 달리며 한 번씩 1.6W로 치고 옆으로 민다. 달구면 불고랑이 남는다', () => {
    const it = open(grown('skill.hammerRush'))
    const from = it.player.x
    const foe = it.foe(3, -0.2)
    it.heat(600)
    use(it)
    expect(it.player.x - from).toBeCloseTo(5, 1)
    expect(it.taken(foe)).toBeCloseTo(1.6, 6)
    expect(it.player.z - foe.z).toBeGreaterThan(0.8)
    expect(it.of('fieldStarted').map(({ kind }) => kind)).toContain('fireFurrow')
    expect(it.problems).toEqual([])
  })

  test('되짚기는 재사용 중에도 90틱 안에 0.8W로 되돌아 달리고 값이 없다', () => {
    const it = open(grown('skill.hammerRush', 'b'))
    const from = it.player.x
    use(it)
    const { cooldownLeft } = it.player.skills[0]
    expect(it.player.rushBack).toBeDefined()
    const foe = it.foe(-3)
    use(it)
    expect(it.player.x).toBeCloseTo(from, 1)
    expect(it.taken(foe)).toBeCloseTo(0.8 * 1.16, 6)
    expect(it.player.skills[0].cooldownLeft).toBe(cooldownLeft - 41)
    expect(it.player.rushBack).toBeUndefined()
  })

  test('못박기는 하나를 2.6W로 치고 금 감 둘을 건다. 금 감은 겹마다 받는 피해를 6% 늘린다', () => {
    const it = open(grown('skill.pinNail'))
    const near = it.foe(1.5)
    const far = it.foe(3)
    use(it)
    expect(it.taken(near)).toBeCloseTo(2.6, 6)
    expect(it.taken(far)).toBe(0)
    expect(near.cracked?.stacks).toBe(2)
    it.player.skills[0].cooldownLeft = 0
    use(it)
    expect(it.taken(near)).toBeCloseTo(2.6 + 2.6 * 1.12, 6)
    expect(near.cracked?.stacks).toBe(3)
    it.wait(300)
    expect(near.cracked).toBeUndefined()
  })

  test('쇳물은 커서 자리에 1.2W와 불 웅덩이를 남기고, 달구면 넓고 불이 붙는다', () => {
    const it = open(grown('skill.slagThrow'))
    it.aim(6)
    const foe = it.foe(6)
    const side = it.foe(6, 3.2)
    it.heat(600)
    use(it, 19)
    expect(it.taken(foe)).toBeCloseTo(1.2, 6)
    expect(it.taken(side)).toBeCloseTo(1.2, 6)
    expect(statusLeft(foe, 'status.burning')).toBeGreaterThan(170)
    expect(it.of('fieldStarted')).toMatchObject([{ kind: 'firePool' }])
  })

  test('담금물은 적을 적시고 화상과 기름을 씻는다. 맑은 물은 모두 씻고 5%를 채운다', () => {
    const wash = open(grown('skill.quenchSplash'))
    wash.run.growth.effects.push(
      { id: 'ailment.burn', left: 200, total: 240, stacks: 1, amount: 0 },
      { id: 'ailment.cracked', left: 300, total: 360, stacks: 1, amount: 0 },
    )
    const foe = wash.foe(3)
    use(wash, 15)
    expect(hasStatus(foe, 'status.wet')).toBe(true)
    expect(wash.effect('ailment.burn')).toBeUndefined()
    expect(wash.effect('ailment.cracked')).toBeDefined()
    const clear = open(grown('skill.quenchSplash', 'b'))
    clear.run.growth.effects.push(
      ...[{ id: 'ailment.cracked' as const, left: 300, total: 360, stacks: 1, amount: 0 }],
    )
    clear.player.health = clear.player.healthMax / 2
    use(clear, 15)
    expect(clear.effect('ailment.cracked')).toBeUndefined()
    expect(clear.player.health / clear.player.healthMax).toBeCloseTo(0.55, 6)
  })

  test('달군 담금물은 덩이쇠의 판 하나를 깬다. 정예의 판은 깨지 못한다', () => {
    const it = open(grown('skill.quenchSplash'))
    const plain = it.foe(3, 0, 'enemy.lump')
    const elite = it.foe(0, 3, 'enemy.lump')
    elite.elite = 'elite.plated'
    const [before, kept] = [plain.plates, elite.plates]
    it.heat(600)
    use(it, 15)
    expect(plain.plates).toBe(before - 1)
    expect(elite.plates).toBe(kept)
  })

  test('불씨 두르기는 30틱마다 0.25W로 태우고, 달구면 방벽 10%를 두른다', () => {
    const it = open(grown('skill.emberCloak'))
    const foe = it.foe(1.8)
    it.heat(600)
    use(it, 10)
    expect(it.effect('boon.barrier')?.amount).toBeCloseTo(it.player.healthMax * 0.1, 6)
    it.wait(480)
    expect(it.effect('boon.emberCloak')).toBeUndefined()
    expect(it.taken(foe)).toBeCloseTo(0.25 * 15, 6)
    expect(it.problems).toEqual([])
  })

  test('덧뜨임은 뜨임이 없으면 굳셈 1단계를 얻고, 있으면 5초를 더한다', () => {
    const it = open(grown('skill.addedTemper'))
    use(it)
    expect(it.player.tempers).toMatchObject([{ kind: 'hard', stage: 1 }])
    const [temper] = it.player.tempers
    temper.left = 100
    it.player.skills[0].cooldownLeft = 0
    it.heat(600)
    use(it, 16)
    expect(it.player.tempers[0].left).toBeGreaterThan(370)
    expect(it.player.tempers[0].stage).toBe(2)
  })
})

describe('옛 스킬의 갈래', () => {
  test('울림쇠: 큰 고리는 5 m, 겹울림은 달구지 않은 고리 뒤에 0.6W가 한 번 더다', () => {
    const wide = open(grown('skill.ringIron', 'a'))
    const far = wide.foe(4.8)
    wide.step(Q)
    wide.wait(30)
    expect(wide.taken(far)).toBeCloseTo(2 * 1.16, 6)
    const again = open(grown('skill.ringIron', 'b'))
    const near = again.foe(3)
    again.step(Q)
    again.wait(30)
    expect(again.taken(near)).toBeCloseTo(2.6 * 1.16, 6)
  })

  test('불티 뿌리기: 흩뿌리기는 일곱 갈래다', () => {
    const it = open(grown('skill.sparkCast', 'a'))
    it.step(Q)
    it.wait(16)
    expect(it.state.projectiles.items.filter(({ alive }) => alive)).toHaveLength(7)
  })

  test('모루 서기: 넓은 등판은 받는 구간이 33틱이다', () => {
    const it = open(grown('skill.anvilStance', 'a'))
    it.step(Q)
    const usual = open(grown('skill.anvilStance'))
    usual.step(Q)
    expect(it.player.motionTicks - usual.player.motionTicks).toBe(9)
  })
})

describe('상태', () => {
  const ail = (it: Open, id: 'ailment.burn' | 'ailment.soaked' | 'ailment.chill', stacks = 1) =>
    it.run.growth.effects.push({ id, left: 240, total: 240, stacks, amount: 0 })

  test('화상은 60틱마다 겹마다 1%를 깎고, 이것으로 쓰러지지 않으며, 구르면 한 겹 꺼진다', () => {
    const it = open()
    ail(it, 'ailment.burn', 3)
    it.wait(60)
    expect(it.player.health).toBeCloseTo(it.player.healthMax * 0.97, 6)
    it.step({ type: 'roll' })
    expect(it.effect('ailment.burn')?.stacks).toBe(2)
    it.player.health = 1.2
    it.wait(120)
    expect(it.player.health).toBeGreaterThanOrEqual(1)
    it.wait(120)
    expect(it.effect('ailment.burn')).toBeUndefined()
  })

  test('방벽이 화상보다 먼저 닳는다', () => {
    const it = open()
    const amount = it.player.healthMax * 0.015
    it.run.growth.effects.push({ id: 'boon.barrier', left: 300, total: 300, stacks: 1, amount })
    ail(it, 'ailment.burn')
    it.wait(60)
    expect(it.player.health).toBe(it.player.healthMax)
    it.wait(60)
    expect(it.effect('boon.barrier')).toBeUndefined()
    expect(it.player.health).toBeCloseTo(it.player.healthMax * 0.995, 6)
  })

  test('식힘은 겹마다 얻는 열기를 10% 줄인다', () => {
    const gained = (stacks: number) => {
      const it = open()
      if (stacks) ail(it, 'ailment.chill', stacks)
      it.foe(1.5)
      it.step({ type: 'light', down: true })
      it.step({ type: 'light', down: false })
      it.wait(12)
      return it.player.heat
    }
    const usual = gained(0)
    expect(usual).toBeGreaterThan(0)
    expect(gained(3)).toBe(Math.round(usual * 0.7))
  })

  test('레벨 4부터의 적만 상태를 건다. 식힘 정예는 식힘을 건다', () => {
    const chilled = (level: number) => {
      const it = open({ level: 9 })
      const foe = it.foe(1.5)
      Object.assign(foe, { level, elite: 'elite.chilling', passive: false, aware: true })
      for (let i = 0; i < 400 && it.of('playerHurt').length === 0; i++) it.step()
      expect(it.of('playerHurt').length).toBeGreaterThan(0)
      return it.effect('ailment.chill')?.stacks
    }
    expect(chilled(3)).toBeUndefined()
    expect(chilled(4)).toBe(1)
  })

  test('쓰러지면 걸린 것이 모두 걷힌다', () => {
    const it = open()
    ail(it, 'ailment.chill', 2)
    it.sim.applyPaused([{ type: 'debug', op: 'health', value: 0 }])
    const foe = it.foe(1)
    foe.passive = false
    foe.aware = true
    for (let i = 0; i < 600 && it.player.motion !== 'dead'; i++) it.step()
    expect(it.sim.view.run?.falls).toBe(it.of('playerDied').length)
    expect(it.sim.exportSave().falls ?? 0).toBe(it.of('playerDied').length)
    if (it.player.motion === 'dead') {
      it.menu({ type: 'revive' })
      it.step()
    }
    expect(it.run.growth.effects).toEqual([])
  })
})

describe('문양과 방울', () => {
  const five = (at: number, id: SaveData['engravings'][number]) =>
    [0, 1, 2, 3, 4].map((i) => (i === at ? id : null))

  test('문양은 레벨 5부터의 여덟도 고를 수 있고 규칙을 바꾼다', () => {
    const it = open({ level: 12 })
    const pick = (engraving: NonNullable<SaveData['engravings'][number]>) =>
      it.menu({ type: 'engrave', engraving })
    const before = { ...it.player.rules }
    expect(pick('engraving.wideQuench')).toBe('unavailable')
    expect(pick('engraving.afterglow')).toBeNull()
    expect(pick('engraving.wideQuench')).toBeNull()
    expect(pick('engraving.layeredTemper')).toBeNull()
    expect(pick('engraving.longBoil')).toBeNull()
    expect(pick('engraving.redMastery')).toBeNull()
    expect(pick('engraving.deepQuench')).toBe('notAtBell')
    expect(it.run.engravings.every((each) => each !== null)).toBe(true)
    const { explosionRadiusAdd, temperSlots, heatedCost } = it.player.rules
    expect(explosionRadiusAdd).toBeGreaterThan(before.explosionRadiusAdd)
    expect(temperSlots).toBeGreaterThan(before.temperSlots)
    expect(heatedCost).toBeLessThan(before.heatedCost)
  })

  /** 앞의 적을 담근다 */
  const quench = (it: Open, foe: EnemyState, value: number) => {
    it.heat(value)
    it.step()
    foe.health = foe.healthMax * 0.05
    it.step({ type: 'use' })
    it.wait(40)
  }

  test('첫울음은 완전 담금 뒤 12 m를 60틱 기절시킨다', () => {
    const it = open({ rattles: ['rattle.firstCry'] })
    const foe = it.foe(1.5)
    const far = it.foe(-10)
    let stunned = 0
    it.heat(1000)
    it.step()
    foe.health = foe.healthMax * 0.05
    it.step({ type: 'use' })
    for (let i = 0; i < 60; i++) {
      it.step()
      stunned = Math.max(stunned, statusLeft(far, 'status.stun'))
    }
    expect(it.of('quenched')).toHaveLength(1)
    expect(stunned).toBeGreaterThan(50)
  })

  test('거꾸로 담금은 폭발에 맞고 산 적에게 매질의 상태를 건다', () => {
    const it = open({ rattles: ['rattle.reverseQuench'] })
    const foe = it.foe(1.5, 0, 'enemy.shambler', 'water')
    const beside = it.foe(0, -2.4)
    quench(it, foe, 1000)
    expect(it.of('quenched')).toHaveLength(1)
    expect(hasStatus(beside, 'status.wet')).toBe(true)
  })

  test('묵은 숫돌의 뜨임은 시간이 흐르지 않고 맞을 수 있는 수로 센다', () => {
    const it = open({
      rattles: ['rattle.oldTemperStone'],
      ...{ skills: ['skill.addedTemper'] },
      level: 12,
    })
    it.step(Q)
    it.wait(20)
    expect(it.player.tempers).toMatchObject([{ hits: 3 }])
    it.wait(1300)
    expect(it.player.tempers).toMatchObject([{ hits: 3 }])
    expect(it.sim.view.run?.growth?.effects).toMatchObject([{ id: 'temper.hard', left: null }])
  })

  test('맞울림은 완벽 회피하면 둘레 3 m를 1.5W로 친다', () => {
    const it = open({ rattles: ['rattle.counterRing'] })
    const beside = it.foe(0, -2)
    const foe = it.foe(1.5)
    Object.assign(foe, { passive: false, aware: true })
    for (let i = 0; i < 900 && it.of('perfectDodge').length === 0; i++) {
      const due = it.state.hazards.items.some(
        ({ alive, total, elapsed }) => alive && total - elapsed <= 3,
      )
      it.step(...(due ? [{ type: 'roll' } as const] : []))
    }
    expect(it.of('perfectDodge')).toHaveLength(1)
    expect(it.taken(beside)).toBeCloseTo(1.5, 6)
  })

  test('불씨 밴 쇠, 맞울림, 먼 사슬은 찰 수 있고 규칙을 바꾼다', () => {
    const plain = open().player.rules
    for (const id of ['rattle.emberIron', 'rattle.counterRing', 'rattle.farChain'] as const) {
      const it = open({ rattles: [id] })
      expect(it.player.wornRattles).toEqual([id])
      expect(it.player.rules, id).not.toEqual(plain)
    }
  })

  test('넓은 담금은 폭발의 반경을 늘린다', () => {
    const radius = (engravings?: SaveData['engravings']) => {
      const it = open({ level: 5, engravings })
      it.heat(1000)
      it.step()
      return it.sim.view.player.quenchRadius
    }
    expect(radius(five(1, 'engraving.wideQuench'))).toBeGreaterThan(radius())
  })
})

describe('이름쇠', () => {
  test('아홉 번 적중하면 다음 강공격이 1.6배이고 처음부터 다시 센다', () => {
    const it = open({
      ...{ level: 8, head: named('slot.head', 'unique.ninthStroke', HEAD_AFFIXES, 'head.broad') },
    })
    it.foe(1.5)
    it.step({ type: 'light', down: true })
    for (let i = 0; i < 900 && it.effect('boon.ninthStroke')?.stacks !== 9; i++) it.step()
    it.step({ type: 'light', down: false })
    expect(it.effect('boon.ninthStroke')?.stacks).toBe(9)
    it.wait(60)
    it.step({ type: 'heavy', phase: 'press' })
    it.wait(70)
    it.step({ type: 'heavy', phase: 'release' })
    it.wait(30)
    expect(it.of('uniqueFired')).toMatchObject([{ unique: 'unique.ninthStroke' }])
    expect(it.effect('boon.ninthStroke')).toBeUndefined()
    expect(it.problems).toEqual([])
  })

  test('쌍메아리는 3타 12틱 뒤 0.4W를 더한다', () => {
    const it = open({
      ...{ level: 8, head: named('slot.head', 'unique.twinEcho', HEAD_AFFIXES, 'head.twin') },
    })
    it.foe(1.5)
    it.step({ type: 'light', down: true })
    for (let i = 0; i < 200 && it.of('uniqueFired').length === 0; i++) it.step()
    expect(it.of('uniqueFired')).toMatchObject([{ unique: 'unique.twinEcho' }])
  })

  test('재를 디딘 밑창은 구른 자리에 재 구름을 남기고 420틱을 쉰다', () => {
    const soles = named('slot.boots', 'unique.ashSoles', [
      ['affix.moveSpeed', 4],
      ['affix.armor', 5],
      ['affix.health', 6],
    ])
    const it = open({ growth: { worn: { 'slot.boots': soles } } })
    it.step({ type: 'roll' })
    it.wait(60)
    it.step({ type: 'roll' })
    it.wait(20)
    expect(it.of('fieldStarted')).toMatchObject([{ kind: 'ashCloud' }])
    expect(it.of('uniqueFired')).toHaveLength(1)
  })
})

describe('규칙형 접사', () => {
  const heavy: [GearAffixId, number] = ['affix.heavyHeat', 6]
  test('여럿이면 큰 값 하나만 듣고, 벗으면 그친다', () => {
    const it = open({ head: make('slot.head', [heavy]) })
    expect(it.player.rules).toMatchObject({ heavyHeat: 180, mediumFieldMul: 1 })
    const more = [
      make('slot.apron', [['affix.fieldDuration', 40]]),
      make('slot.tongGloves', [
        ['affix.heavyHeat', 4],
        ['affix.fieldDuration', 30],
      ]),
      make('slot.head'),
    ]
    it.run.bag = it.run.bag.map((item, i) => more[i] ?? item)
    it.menu({ type: 'equip', index: 0 })
    it.menu({ type: 'equip', index: 1 })
    expect(it.player.rules.heavyHeat).toBe(180)
    expect(it.player.rules.mediumFieldMul).toBeCloseTo(1.4)
    it.menu({ type: 'equip', index: 2 })
    expect(it.player.rules.heavyHeat).toBe(160)
  })
})

describe('등잔 기름', () => {
  test('걸린 동안에는 가운데가 16 m 안에 드는 칸을 함께 켠다', () => {
    const lit = (it: Open) =>
      it.run.trail.reduce((sum, byte) => sum + byte.toString(2).replaceAll('0', '').length, 0)
    const plain = open()
    const oiled = open({ growth: { goods: { 'good.lampOil': 1 } } })
    const before = [lit(plain), lit(oiled)]
    expect(before[0]).toBe(before[1])
    oiled.step({ type: 'useGood', good: 'good.lampOil' })
    oiled.wait(2)
    const at = { x: oiled.player.x, z: oiled.player.z }
    // 한 변이 8 m이니 반경 16 m의 원에는 열두 칸 남짓이 든다
    expect(lit(oiled) - before[1]).toBeGreaterThanOrEqual(8)
    expect(lit(oiled) - before[1]).toBeLessThanOrEqual(16)
    for (let cell = 0; cell < 128 * 128; cell++) {
      const isLit = (oiled.run.trail[cell >> 3] & (1 << (cell & 7))) !== 0
      const wasLit = (plain.run.trail[cell >> 3] & (1 << (cell & 7))) !== 0
      const away = Math.hypot(
        ((cell % 128) + 0.5) * 8 - at.x,
        (Math.floor(cell / 128) + 0.5) * 8 - at.z,
      )
      if (!wasLit) expect(isLit).toBe(away <= 16)
    }
  })
})

describe('이동과 표식', () => {
  test('울린 곁종으로만 간다', () => {
    const it = open()
    expect(it.menu({ type: 'travel', bell: 'poi.jettyBell' })).toBe('unavailable')
    expect(it.menu({ type: 'travel', bell: SLUICE })).toBeNull()
    it.step()
    expect(it.of('travelled')).toMatchObject([{ bell: SLUICE, by: 'map' }])
    expect(Math.hypot(it.player.x - 374, it.player.z - 881.6)).toBeLessThan(8)
    expect(it.run.lastTouched).toBe(SLUICE)
    expect(it.problems).toEqual([])
  })

  test('땅의 끝 좌표에는 표식을 두지 못한다', () => {
    const it = open()
    const put = (x: number, z: number) =>
      it.menu({ type: 'placeMark', mark: { kind: 'ring', x, z } })
    expect([put(1024, 500), put(500, 1024)]).toEqual(['invalid', 'invalid'])
    expect(put(1023, 0)).toBeNull()
    expect(it.run.growth.marks).toHaveLength(1)
  })

  test('표식을 두고 지운다. 24개까지다', () => {
    const it = open()
    const put = (x: number) => it.menu({ type: 'placeMark', mark: { kind: 'star', x, z: 5 } })
    expect(put(2000)).toBe('invalid')
    for (let i = 0; i < 24; i++) expect(put(i)).toBeNull()
    expect(put(30)).toBe('full')
    expect(it.menu({ type: 'removeMark', index: 0 })).toBeNull()
    expect(it.run.growth.marks).toHaveLength(23)
    expect(it.menu({ type: 'removeMark', index: 40 })).toBe('invalid')
  })
})

test('성장한 회차를 저장해 이어도 같고, 기록을 재생하면 해시가 같다', () => {
  const it = open({ level: 9, scrap: 500 })
  for (const skill of ['skill.pinNail', 'skill.hammerRush', 'skill.emberCloak'] as const) {
    expect(it.menu({ type: 'rankSkill', skill })).toBeNull()
  }
  expect(it.menu({ type: 'spendSuggested' })).toBeNull()
  expect(it.menu({ type: 'rankPassive', passive: 'passive.callus' })).toBeNull()
  for (const engraving of ['engraving.strongFire', 'engraving.deepQuench'] as const) {
    expect(it.menu({ type: 'engrave', engraving })).toBeNull()
  }
  // 적의 생명을 손으로 바꾸면 기록에 남지 않는다. 명령만 쓴다
  const { x, z } = it.player
  it.step({ type: 'debug', op: 'spawn', enemy: 'enemy.lump', x: x + 3, z, level: 9 })
  for (const slot of [2, 0, 1] as const) {
    it.step({ type: 'skill', slot })
    it.wait(40)
  }
  const saved = it.sim.exportSave()
  expect(saved.growth).toMatchObject({ ranks: { 'skill.pinNail': 1 } })
  const loaded = decodeSave(encodeSave(saved).text)
  if (loaded.status !== 'ok') throw new Error('읽지 못했다')
  expect(loaded.repairs).toEqual([])
  expect(loaded.save).toStrictEqual(saved)
  const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
  expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  expect(it.problems).toEqual([])
})
