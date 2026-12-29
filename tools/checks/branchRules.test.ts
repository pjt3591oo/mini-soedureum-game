// 셋째 갈래 c 스물넷(02의 11절)과, 이름쇠와 겹쳤을 때의 상한. 진짜 월드에서 써 본다. 기대하는 수는 03의 표에서 손으로 옮겨 적었다.
import { beforeAll, describe, expect, test } from 'vitest'
import { isExtraSlot } from '../../src/data/gearExtra.ts'
import type { SkillBranch, UniqueId } from '../../src/shared/growthIds.ts'
import type { EnemyId, HeadId, SkillId } from '../../src/shared/ids.ts'
import { DEFAULT_JOB, type JobId, jobOfSkill } from '../../src/shared/jobs.ts'
import { createRng } from '../../src/shared/rng.ts'
import type { Command, SimEvent } from '../../src/shared/types.ts'
import type { EnemyState } from '../../src/sim/ai/enemyState.ts'
import { playerPower } from '../../src/sim/combat/damage.ts'
import { effectOf } from '../../src/sim/combat/effects.ts'
import { skillShare } from '../../src/sim/combat/skillShare.ts'
import { rollNamed } from '../../src/sim/growth/loot.ts'
import { noAttributes } from '../../src/sim/growth/state.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { SKILL_IDS } from '../../src/sim/save/catalog.ts'
import { encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openStage } from '../bots/storyRun.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = openStage('stage.pond')
})

const Q: Command = { type: 'skill', slot: 0 }

interface Setup {
  job?: JobId
  level?: number
  skill?: SkillId
  branch?: SkillBranch
  head?: HeadId
  uniques?: UniqueId[]
}

function saveOf({ job = DEFAULT_JOB, level = 12, skill, branch, head, uniques }: Setup): SaveData {
  const save = createNewSave(7, job)
  Object.assign(save, { level })
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.sluiceBell']
  save.world.done = ['poi.sluiceBell']
  save.world.coldGateOpen = true
  save.stage = { now: 'stage.pond', cleared: ['stage.pond'], away: {} }
  save.tutorial.boilUnlocked = true
  if (head) save.equipped['slot.head'].head = head
  if (skill) {
    save.skills.owned = [...new Set([...save.skills.owned, skill])].sort()
    save.skills.slots = [skill, null, null]
  }
  const rank = branch ? 2 : 1
  save.growth = {
    ...{ attributes: noAttributes(), passives: {}, worn: {}, goods: {}, slot3: null, marks: [] },
    ranks: skill && rank > 1 ? { [skill]: rank } : {},
    branches: skill && branch ? { [skill]: branch } : {},
    ...{ stash: new Array(48).fill(null), quick: [null, null, null, null] },
  }
  for (const id of uniques ?? []) {
    const item = rollNamed(createRng(1), id, 1)
    if (isExtraSlot(item.slot)) save.growth.worn[item.slot] = item
    else save.equipped[item.slot] = item
  }
  expect(encodeSave(save).repairs).toEqual([])
  return save
}

function open(setup: Setup = {}) {
  let last: SimState | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save: saveOf(setup) },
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
  const it = {
    ...{ sim, state, player, run, recorded, problems, events, step, wait },
    of: <T extends SimEvent['type']>(type: T) =>
      events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type),
    fired: (step: number) => it.of('branchFired').filter((each) => each.step === step),
    field: (skill: SkillId) =>
      it.sim.view.branchFields?.find((each) => each.alive && each.skill === skill),
    foe(dx: number, dz = 0, id: EnemyId = 'enemy.shambler', health = 1e6): EnemyState {
      const slot = enemies.items.findIndex((each) => !each.alive)
      const spawn = { x: player.x + dx, z: player.z + dz, medium: 'ash', level: 1 } as const
      sim.applyPaused([{ type: 'debug', op: 'spawn', enemy: id, ...spawn, passive: true }])
      const enemy = enemies.items[slot]
      enemy.healthMax = health
      enemy.health = health
      return enemy
    },
    heat(value: number) {
      player.hitAt = state.tick
      sim.applyPaused([{ type: 'debug', op: 'heat', value }])
    },
    hits: (enemy: EnemyState) =>
      it.of('hitLanded').filter(({ target }) => target.index === enemies.items.indexOf(enemy)),
    /** 치명타를 뺀 피해의 합(W). 스킬 피해의 몫은 나누지 않는다 */
    taken: (enemy: EnemyState): number =>
      it
        .hits(enemy)
        .reduce(
          (sum, { damage, critical }) =>
            sum + damage / (critical ? 1.5 + (player.gear?.critDamage ?? 0) : 1),
          0,
        ) / playerPower(player),
    aim: (dx: number, dz = 0) =>
      step({
        type: 'aim',
        x: Math.round((player.x + dx) * 32),
        z: Math.round((player.z + dz) * 32),
      }),
  }
  // 사방 13 m가 트인 자리다
  step({ type: 'debug', op: 'teleport', x: 369, z: 934 })
  // 근처의 무리를 치우고 시작한다
  wait(5)
  step({ type: 'debug', op: 'kill' })
  wait(90)
  events.length = 0
  it.aim(5)
  return it
}
type Open = ReturnType<typeof open>

/** 갈래 c를 고르고 그 직업으로 연다 */
const own = (skill: SkillId, more: Setup = {}) =>
  open({ job: jobOfSkill(skill) ?? DEFAULT_JOB, skill, branch: 'c', ...more })
const cast = (it: Open, ticks: number) => {
  it.step(Q)
  it.wait(ticks)
}
/** 스킬 피해의 몫까지 나눈 W */
const bySkill = (it: Open, foe: EnemyState, skill: SkillId) =>
  it.taken(foe) / skillShare(it.state, skill)

/** 한 번 맞은 W. 마지막 것이다 */
const lastBy = (it: Open, foe: EnemyState, skill: SkillId) => {
  const hit = it.hits(foe).at(-1)
  const mul = hit?.critical ? 1.5 + (it.player.gear?.critDamage ?? 0) : 1
  return (hit?.damage ?? 0) / mul / playerPower(it.player) / skillShare(it.state, skill)
}
const away = (it: Open, foe: EnemyState) => Math.hypot(foe.x - it.player.x, foe.z - it.player.z)
const kill = (it: Open, count: number, dx = 8) => {
  for (let i = 0; i < count; i++) it.foe(dx, (i % 8) - 4, 'enemy.shambler', 0)
  it.wait(1)
}

describe('함께 쓰는 열둘의 c', () => {
  test('뻗는 울림: 앞 12 m를 달려가며 한 적을 한 번 친다. 옆과 뒤는 닿지 않는다', () => {
    const it = own('skill.ringIron')
    const near = it.foe(3)
    const far = it.foe(11)
    const behind = it.foe(-3)
    const beside = it.foe(5, 5)
    cast(it, 25)
    expect(it.hits(near)).toHaveLength(1)
    expect(it.hits(far)).toHaveLength(0)
    it.wait(60)
    for (const foe of [near, far]) expect(bySkill(it, foe, 'skill.ringIron')).toBeCloseTo(2.4, 1)
    for (const foe of [behind, beside]) expect(it.hits(foe)).toHaveLength(0)
    expect(it.field('skill.ringIron')).toBeUndefined()
  })

  test('들숨: 밀지 않고 내 앞 2 m로 빨아들인다', () => {
    const it = own('skill.bellowsBreath')
    const foe = it.foe(7)
    cast(it, 40)
    expect(away(it, foe)).toBeLessThan(3.2)
    expect(away(it, foe)).toBeGreaterThan(1.5)
    expect(it.fired(0)).toHaveLength(1)
  })

  test('도는 불똥: 4초 동안 다섯이 돌고 같은 적은 20틱에 한 번만 맞는다', () => {
    const it = own('skill.sparkCast')
    const foe = it.foe(3)
    cast(it, 20)
    expect(it.field('skill.sparkCast')).toMatchObject({ count: 5, radius: 3 })
    it.wait(260)
    const { length } = it.hits(foe)
    expect(length).toBeGreaterThanOrEqual(5)
    expect(length).toBeLessThanOrEqual(12)
    expect(lastBy(it, foe, 'skill.sparkCast')).toBeCloseTo(0.5, 1)
    expect(it.field('skill.sparkCast')).toBeUndefined()
  })

  test('버티고 부르기: 불러 모으고 막은 수만큼 세게 터뜨린다', () => {
    const blast = (blows: number) => {
      const it = own('skill.anvilStance')
      const foe = it.foe(7)
      it.step(Q)
      it.wait(15)
      expect(away(it, foe)).toBeLessThan(3.5)
      if (it.player.cast) it.player.cast.held = blows
      it.wait(100)
      expect(it.fired(1)).toMatchObject([{ count: Math.min(blows, 6) }])
      return lastBy(it, foe, 'skill.anvilStance')
    }
    expect(blast(0)).toBeCloseTo(1.6, 1)
    expect(blast(3)).toBeCloseTo(1.6 + 3, 1)
    expect(blast(50)).toBeCloseTo(1.6 + 6, 1)
  })

  test('버티고 부르기: 모여든 적의 타격을 다치지 않고 막으며 끝까지 선다', () => {
    const blockedAfter = (delay: number) => {
      const it = own('skill.anvilStance')
      const { x, z } = it.player
      for (let i = 0; i < 8; i++) {
        const turn = (i * Math.PI) / 4
        const at = { x: x + 5 * Math.cos(turn), z: z + 5 * Math.sin(turn) }
        const spawn = { ...at, medium: 'ash', level: 1, passive: false } as const
        it.sim.applyPaused([{ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', ...spawn }])
      }
      it.wait(delay)
      it.player.health = it.player.healthMax
      const { health } = it.player
      it.events.length = 0
      it.step(Q)
      it.wait(101)
      const { length } = it.of('parried')
      expect(it.player.health).toBe(health)
      expect(it.fired(1)).toMatchObject([{ count: Math.min(length, 6) }])
      return length
    }
    const counts = [45, 70, 100, 140].map(blockedAfter)
    for (const count of counts) expect(count).toBeGreaterThanOrEqual(2)
  })

  test('끌려가기: 적은 그대로고 내가 날아가 내려친다', () => {
    const it = own('skill.runnerHook')
    const foe = it.foe(9)
    const { x } = it.player
    const at = foe.x
    cast(it, 60)
    expect(it.player.x - x).toBeGreaterThan(6)
    expect(Math.abs(foe.x - at)).toBeLessThan(1.7)
    expect(bySkill(it, foe, 'skill.runnerHook')).toBeCloseTo(1.9, 1)
  })

  test('맺은 말뚝: 둘까지 박고 사이의 줄이 태운다. 둘이 함께 사라진다', () => {
    const it = own('skill.echoStake')
    cast(it, 40)
    expect(it.field('skill.echoStake')).toBeUndefined()
    const { x, z } = it.player
    it.step({ type: 'debug', op: 'teleport', x: x + 9, z })
    it.player.skills[0].cooldownLeft = 0
    it.aim(5)
    cast(it, 40)
    const link = it.field('skill.echoStake')
    expect(link?.to).toBeDefined()
    const middle = ((link?.x ?? 0) + (link?.to?.x ?? 0)) / 2
    const foe = it.foe(middle - it.player.x, (link?.z ?? 0) - it.player.z)
    const before = it.hits(foe).length
    it.wait(61)
    expect(it.hits(foe).length - before).toBeGreaterThanOrEqual(4)
    expect(lastBy(it, foe, 'skill.echoStake')).toBeCloseTo(0.35, 1)
    it.wait(400)
    expect(it.player.stake).toBeUndefined()
    expect(it.field('skill.echoStake')).toBeUndefined()
  })

  test('밀어붙이기: 앞의 적을 모두 끝까지 밀고 가 수만큼 세게 부딪힌다', () => {
    const it = own('skill.hammerRush')
    const foes = [it.foe(3), it.foe(4, 0.8), it.foe(5, -0.8)]
    const { x } = it.player
    cast(it, 60)
    for (const foe of foes) expect(foe.x - x).toBeGreaterThan(7)
    expect(it.fired(1)).toMatchObject([{ count: 3 }])
    expect(bySkill(it, foes[0], 'skill.hammerRush')).toBeCloseTo(0.7 + 1.6 + 3 * 0.15, 1)
  })

  test('터지는 못: 못이 터지고 금 간 적으로 넷까지만 옮는다. 터진 적으로 되돌아가지 않는다', () => {
    const it = own('skill.pinNail')
    it.foe(2)
    for (const dx of [6, 10, 14, 18, 22, 26]) it.foe(dx).cracked = { stacks: 1, left: 300 }
    cast(it, 250)
    expect(it.fired(2).length).toBeGreaterThanOrEqual(1)
    expect(it.fired(2).length).toBeLessThanOrEqual(4)
    expect(it.fired(1)).toHaveLength(it.fired(2).length + 1)
    const targets = it.fired(2).map(({ target }) => target?.index)
    expect(new Set(targets).size).toBe(targets.length)
    expect(it.field('skill.pinNail')).toBeUndefined()
  })

  test('튀는 쇳물: 세 번 튀며 갈 때마다 터진다', () => {
    const it = own('skill.slagThrow')
    it.aim(5)
    const foe = it.foe(8.2)
    cast(it, 90)
    const spots = [1, 2, 3].map((step) => it.fired(step))
    for (const each of spots) expect(each).toHaveLength(1)
    expect(spots[2][0].x - spots[0][0].x).toBeCloseTo(6.4, 1)
    expect(it.hits(foe).length).toBeGreaterThan(0)
  })

  test('얼음 마당: 위에서 죽은 적이 조각으로 터지고, 이어 죽어도 열두 번까지다', () => {
    const it = own('skill.quenchSplash')
    cast(it, 40)
    const field = it.field('skill.quenchSplash')
    expect(field).toMatchObject({ radius: 5 })
    const foe = it.foe(1)
    it.foe(2, 0, 'enemy.shambler', 0)
    it.wait(10)
    expect(it.fired(1)).toHaveLength(1)
    expect(lastBy(it, foe, 'skill.quenchSplash')).toBeCloseTo(0.9, 1)
    for (let i = 0; i < 30; i++) it.foe(2, (i % 5) - 2, 'enemy.shambler', 1)
    kill(it, 1, 2)
    it.wait(60)
    expect(it.fired(1)).toHaveLength(12)
  })

  test('익는 불씨: 쓰러뜨린 수를 열둘까지 세어 끝날 때 터진다', () => {
    const blast = (count: number) => {
      const it = own('skill.emberCloak')
      cast(it, 40)
      kill(it, count)
      it.wait(340)
      expect(it.fired(1)).toHaveLength(1)
      return it.fired(1)[0]
    }
    expect(blast(0)).toMatchObject({ count: 0, shape: { radius: 3 } })
    expect(blast(5)).toMatchObject({ count: 5, shape: { radius: 4 } })
    expect(blast(20)).toMatchObject({ count: 12 })
  })

  test('털어 내기: 걸린 뜨임을 모두 써서 하나마다 터뜨린다', () => {
    const it = own('skill.addedTemper')
    const foe = it.foe(2)
    const spare = { left: 900, total: 900, left01: 1 }
    it.player.tempers = [
      { kind: 'hard', stage: 1, ...spare },
      { kind: 'tough', stage: 2, ...spare },
    ]
    cast(it, 60)
    expect(it.player.tempers).toHaveLength(0)
    expect(it.of('branchFired').map(({ step, count }) => [step, count])).toEqual([
      [1, 1],
      [2, 2],
    ])
    expect(bySkill(it, foe, 'skill.addedTemper')).toBeCloseTo(1.5 + 2.1, 1)
  })
})

describe('고유 스킬 열둘의 c', () => {
  test('세 번 뛰기: 잇따라 눌러 셋까지 뛴다. 열기와 재사용은 처음 것뿐이다', () => {
    const it = own('skill.leapSlam')
    const cool = () => it.player.skills[0].cooldownLeft
    for (let i = 0; i < 5; i++) {
      it.aim(5)
      it.step(Q)
      it.wait(45)
    }
    expect(it.of('skillUsed')).toHaveLength(3)
    expect(it.of('branchFired').map(({ step }) => step)).toEqual([1, 2, 3])
    expect(it.player.again).toBeUndefined()
    expect(cool()).toBeGreaterThan(0)
  })

  test('세 번 뛰기: 늦으면 이어지지 않는다', () => {
    const it = own('skill.leapSlam')
    cast(it, 45)
    expect(it.player.again).toMatchObject({ turn: 2 })
    it.wait(90)
    expect(it.player.again).toBeUndefined()
    cast(it, 45)
    expect(it.of('skillUsed')).toHaveLength(1)
  })

  test('두른 김: 4초 동안 나를 따라다니며 익힌다', () => {
    const it = own('skill.steamBurst')
    cast(it, 20)
    const { x, z } = it.player
    it.step({ type: 'debug', op: 'teleport', x: x - 6, z })
    const foe = it.foe(3)
    it.wait(120)
    expect(it.field('skill.steamBurst')?.x).toBeCloseTo(it.player.x, 1)
    expect(it.hits(foe).length).toBeGreaterThanOrEqual(5)
    expect(lastBy(it, foe, 'skill.steamBurst')).toBeCloseTo(0.3, 1)
    it.wait(140)
    expect(it.field('skill.steamBurst')).toBeUndefined()
  })

  test('타오르는 화덕: 처치마다 24틱, 600틱까지 는다. 여덟마다 불길이 뻗는다', () => {
    const it = own('skill.fullForge')
    cast(it, 20)
    const left = () => effectOf(it.run, 'boon.fullForge')?.left ?? 0
    const before = left()
    kill(it, 2)
    expect(left()).toBe(before - 1 + 48)
    for (let i = 0; i < 5; i++) kill(it, 8)
    expect(left()).toBe(before - 6 + 600)
    it.wait(5)
    expect(it.fired(1).length).toBeGreaterThanOrEqual(4)
    expect(it.fired(1).length).toBeLessThanOrEqual(5)
  })

  test('갈라지는 불: 터진 자리에서 넷이 다시 튄다', () => {
    const it = own('skill.fireball')
    it.foe(5)
    cast(it, 90)
    expect(it.fired(1)).toMatchObject([{ count: 4 }])
  })

  test('밀려가는 담: 초당 3.5 m로 나아가며 적을 민다', () => {
    const it = own('skill.fireWall')
    cast(it, 20)
    const wall = () => it.sim.view.jobFields?.find(({ alive }) => alive)
    const from = wall()?.x ?? 0
    const foe = it.foe(from - it.player.x + 1.5)
    const at = foe.x
    it.wait(60)
    expect((wall()?.x ?? 0) - from).toBeCloseTo(3.5, 0)
    expect(foe.x - at).toBeGreaterThan(1)
    expect(it.hits(foe).length).toBeGreaterThan(1)
  })

  test('따라오는 비: 비가 나를 따라다닌다', () => {
    const it = own('skill.emberRain')
    cast(it, 40)
    const { x, z } = it.player
    it.step({ type: 'debug', op: 'teleport', x: x - 6, z })
    it.wait(3)
    const rain = it.sim.view.jobFields?.find(({ alive }) => alive)
    expect(rain?.x).toBeCloseTo(it.player.x, 1)
  })

  test('던진 회오리: 사슬이 커서 자리에서 돌고 나는 자유롭다', () => {
    const it = own('skill.chainWhirl')
    it.aim(8)
    const foe = it.foe(9)
    cast(it, 40)
    expect(it.player.motion).not.toBe('skill')
    const { x } = it.player
    expect((it.field('skill.chainWhirl')?.x ?? 0) - x).toBeCloseTo(8, 0)
    it.wait(160)
    expect(it.hits(foe).length).toBeGreaterThanOrEqual(8)
    expect(it.hits(foe).length).toBeLessThanOrEqual(12)
    expect(it.field('skill.chainWhirl')).toBeUndefined()
  })

  test('메어치기: 끌어온 적을 내 뒤로 던진다', () => {
    const it = own('skill.weightPull')
    const foe = it.foe(6)
    cast(it, 60)
    expect(foe.x).toBeLessThan(it.player.x - 3)
    expect(it.fired(1)).toMatchObject([{ count: 1 }])
  })

  test('얽힌 그물: 하나의 피해를 나머지가 35% 나눠 받고 거기서 멈춘다', () => {
    const it = own('skill.ironBind')
    const foes = [it.foe(3), it.foe(3, 1.5), it.foe(3, -1.5)]
    cast(it, 30)
    for (const foe of foes) expect(foe.bound).toBeTruthy()
    const [hub, ...rest] = foes
    it.wait(5)
    const before = rest.map(({ health }) => health)
    const slot = it.state.enemies.items.indexOf(hub)
    it.events.length = 0
    it.player.tangle = { target: { index: slot, gen: hub.gen }, amount: playerPower(it.player) }
    it.wait(20)
    rest.forEach((foe, i) => {
      expect((before[i] - foe.health) / playerPower(it.player)).toBeCloseTo(0.35, 1)
    })
    expect(it.fired(1)).toMatchObject([{ count: 2 }])
  })

  test('세 걸음: 세 번까지 잇따라 벤다', () => {
    const it = own('skill.edgeDash')
    for (let i = 0; i < 5; i++) {
      it.aim(i % 2 ? -5 : 5)
      it.step(Q)
      it.wait(40)
    }
    expect(it.of('branchFired').map(({ step }) => step)).toEqual([1, 2, 3])
    expect(it.of('skillUsed')).toHaveLength(3)
  })

  test('맴도는 날: 여섯이 5초 동안 돌고 같은 적은 15틱에 한 번만 맞는다', () => {
    const it = own('skill.bladeFan')
    const foe = it.foe(3.4)
    cast(it, 20)
    expect(it.field('skill.bladeFan')).toMatchObject({ count: 6, total: 300 })
    it.wait(320)
    expect(it.hits(foe).length).toBeGreaterThanOrEqual(8)
    expect(it.hits(foe).length).toBeLessThanOrEqual(20)
    expect(it.field('skill.bladeFan')).toBeUndefined()
  })

  test('끝없는 춤: 쓰러뜨릴 때마다 한 번 더 베고 열둘에서 멈춘다', () => {
    // 벤 횟수는 춤의 길이로 센다. 열두 번이 90틱이다
    const dance = (count: number) => {
      const it = own('skill.edgeFlurry')
      for (let i = 0; i < count; i++) it.foe(2, (i % 5) - 2, 'enemy.shambler', 1)
      const tough = it.foe(2.5)
      it.step(Q)
      let ticks = 0
      while (it.player.motion === 'skill' && ticks < 400) {
        it.wait(1)
        ticks += 1
      }
      return { ticks, hits: it.hits(tough).length, added: it.fired(1).at(-1)?.count ?? 0 }
    }
    const plain = dance(0)
    expect(plain).toMatchObject({ hits: 12, added: 0 })
    const more = dance(3)
    expect(more.added).toBe(3)
    expect(Math.abs(more.ticks - plain.ticks - 22.5)).toBeLessThan(1)
    const most = dance(30)
    expect(most).toMatchObject({ added: 12, ticks: plain.ticks + 90 })
  })
})

test('얽힌 그물: 약공격으로 때린 것도 나눠 받는다', () => {
  const it = own('skill.ironBind')
  const [near, far] = [it.foe(2), it.foe(5.5)]
  it.aim(3.5)
  cast(it, 30)
  const before = far.health
  it.aim(2)
  it.step({ type: 'light', down: true })
  it.step({ type: 'light', down: false })
  it.wait(30)
  const light = it.hits(near).filter(({ source }) => source === 'light')
  expect(light.length).toBeGreaterThan(0)
  const sum = light.reduce((all, { damage }) => all + damage, 0)
  expect(before - far.health).toBeCloseTo(sum * 0.35, 1)
})

describe('이름쇠와 겹쳤을 때의 상한', () => {
  test('꺼지지 않는 앞치마와 타오르는 화덕은 함께 600틱까지다', () => {
    const it = own('skill.fullForge', { uniques: ['unique.endlessForge'] })
    cast(it, 20)
    const before = effectOf(it.run, 'boon.fullForge')?.left ?? 0
    for (let i = 0; i < 6; i++) kill(it, 8)
    expect(effectOf(it.run, 'boon.fullForge')?.left).toBe(before - 6 + 600)
  })

  test('갈라지는 숯주머니와 갈라지는 불은 여섯이고 다시 갈라지지 않는다', () => {
    const it = own('skill.fireball', { uniques: ['unique.splitCoal'] })
    for (const dx of [5, 7, 9]) it.foe(dx)
    cast(it, 150)
    expect(it.fired(1)).toMatchObject([{ count: 6 }])
    expect(it.state.projectiles.items.filter(({ alive }) => alive)).toHaveLength(0)
  })

  test('걷는 불담과 밀려가는 담은 초당 5 m다', () => {
    const it = own('skill.fireWall', { uniques: ['unique.walkingWall'] })
    cast(it, 20)
    const wall = () => it.sim.view.jobFields?.find(({ alive }) => alive)?.x ?? 0
    const from = wall()
    it.wait(60)
    expect(wall() - from).toBeCloseTo(5, 0)
  })

  test('비를 이끄는 두건을 써도 비는 나를 따른다', () => {
    const it = own('skill.emberRain', { uniques: ['unique.rainFollower'] })
    it.aim(8)
    cast(it, 80)
    const rain = it.sim.view.jobFields?.find(({ alive }) => alive)
    expect(rain?.x).toBeCloseTo(it.player.x, 1)
  })

  test('맴도는 사슬띠는 던진 회오리를 180틱까지만 늘린다', () => {
    const it = own('skill.chainWhirl', { uniques: ['unique.roamingChain'] })
    cast(it, 20)
    for (let i = 0; i < 5; i++) kill(it, 8, -8)
    expect(it.field('skill.chainWhirl')?.total).toBe(150 + 180)
    it.wait(340)
    expect(it.field('skill.chainWhirl')).toBeUndefined()
  })

  test('되튀는 날집은 맴도는 날이 끝날 때 한 번만 갈라진다', () => {
    const it = own('skill.bladeFan', { uniques: ['unique.splitReturn'] })
    cast(it, 325)
    const flying = () => it.state.projectiles.items.filter(({ alive }) => alive).length
    expect(flying()).toBeGreaterThan(0)
    expect(flying()).toBeLessThanOrEqual(12)
    it.wait(200)
    expect(flying()).toBe(0)
  })

  test('마지막 벼림쇠와 끝없는 춤은 재사용을 절반까지만 줄인다', () => {
    const it = own('skill.edgeFlurry', { uniques: ['unique.lastForge'] })
    for (let i = 0; i < 30; i++) it.foe(2, (i % 5) - 2, 'enemy.shambler', 1)
    it.step(Q)
    const [slot] = it.player.skills
    let ticks = 0
    while (it.player.motion === 'skill' && ticks < 400) {
      it.wait(1)
      ticks += 1
    }
    expect(slot.cooldownLeft).toBeGreaterThanOrEqual(slot.cooldownTicks * 0.5 - ticks - 2)
  })

  test('구덩이 메는 세 번 뛰어도 마지막에만 패인다', () => {
    const it = own('skill.leapSlam', { uniques: ['unique.craterHead'] })
    for (let i = 0; i < 3; i++) {
      it.aim(5)
      it.step(Q)
      it.wait(45)
    }
    it.wait(40)
    const craters = it.of('uniqueFired').filter(({ unique }) => unique === 'unique.craterHead')
    expect(craters).toHaveLength(3)
  })
})

describe('스물넷 모두', () => {
  test.each(SKILL_IDS)(
    '%s c: 적 사이에서 두 번 써도 불변식과 재생이 맞고 남는 것이 없다',
    (skill) => {
      const it = own(skill)
      for (let i = 0; i < 12; i++) {
        it.foe(2 + (i % 4) * 1.5, (i % 3) - 1, 'enemy.shambler', i % 2 ? 1 : 200)
      }
      for (const value of [0, 900]) {
        it.heat(value)
        it.player.skills[0].cooldownLeft = 0
        it.aim(4)
        it.step(Q)
        it.wait(30)
        it.step(Q)
        it.wait(150)
      }
      it.wait(500)
      expect(it.problems).toEqual([])
      expect(it.sim.view.branchFields?.some(({ alive }) => alive) ?? false).toBe(false)
    },
  )

  test('땅이 바뀌거나 쓰러지면 모두 거둔다', () => {
    const it = own('skill.sparkCast')
    cast(it, 30)
    expect(it.field('skill.sparkCast')).toBeDefined()
    it.player.health = 0
    it.wait(2)
    expect(it.field('skill.sparkCast')).toBeUndefined()
  })

  test.each(['skill.pinNail', 'skill.quenchSplash', 'skill.edgeDash', 'skill.bladeFan'] as const)(
    '%s c의 재생은 같은 해시로 끝난다',
    (skill) => {
      const it = own(skill)
      cast(it, 40)
      cast(it, 200)
      const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
      expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
    },
  )
})
