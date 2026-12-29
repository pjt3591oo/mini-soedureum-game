// 싸움을 바꾸는 이름쇠 스물넷(02의 12.5절)과 뽑기. 진짜 월드에서 끼고 써 본다. 기대하는 수는 02의 표에서 손으로 옮겨 적었다.
import { beforeAll, describe, expect, test } from 'vitest'
import { isExtraSlot } from '../../src/data/gearExtra.ts'
import { FOREMAN_UNIQUES, UNIQUE_IDS, UNIQUES } from '../../src/data/uniques.ts'
import type { SkillBranch, UniqueId } from '../../src/shared/growthIds.ts'
import type { EnemyId, HeadId, SkillId } from '../../src/shared/ids.ts'
import { DEFAULT_JOB, JOB_IDS, JOB_SKILLS, type JobId, jobOfSkill } from '../../src/shared/jobs.ts'
import { createRng } from '../../src/shared/rng.ts'
import type { Command, SimEvent } from '../../src/shared/types.ts'
import type { EnemyState } from '../../src/sim/ai/enemyState.ts'
import { playerPower } from '../../src/sim/combat/damage.ts'
import { effectOf } from '../../src/sim/combat/effects.ts'
import { cooldownOf, skillShare } from '../../src/sim/combat/skillShare.ts'
import { rollNamed } from '../../src/sim/growth/loot.ts'
import { noAttributes } from '../../src/sim/growth/state.ts'
import { pickUnique, suitsJob } from '../../src/sim/growth/uniquePool.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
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
  const own = branch ? 3 : 1
  save.growth = {
    ...{ attributes: noAttributes(), passives: {}, worn: {}, goods: {}, slot3: null, marks: [] },
    ranks: skill && own > 1 ? { [skill]: own } : {},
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
    fired: (unique: UniqueId) => it.of('uniqueFired').filter((each) => each.unique === unique),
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

/** 이름쇠 하나를 끼고, 그 직업으로 연다. `skill`은 첫 칸에 든다 */
const wear = (unique: UniqueId, skill?: SkillId, more: Setup = {}) =>
  open({
    job: UNIQUES[unique].job ?? (skill && jobOfSkill(skill)) ?? DEFAULT_JOB,
    ...{ skill, uniques: [unique], ...more },
  })
const cast = (it: Open, ticks: number) => {
  it.step(Q)
  it.wait(ticks)
}
const light = (it: Open, ticks = 40) => {
  it.step({ type: 'light', down: true })
  it.step({ type: 'light', down: false })
  it.wait(ticks)
}
const heavy = (it: Open, ticks = 30) => {
  it.step({ type: 'heavy', phase: 'press' })
  it.wait(45)
  it.step({ type: 'heavy', phase: 'release' })
  it.wait(ticks)
}
/** 스킬 피해의 몫까지 나눈 W */
const bySkill = (it: Open, foe: EnemyState, skill: SkillId) =>
  it.taken(foe) / skillShare(it.state, skill)
/** 비치명 피해의 W. 뒤따르는 것 하나를 볼 때 쓴다 */
const last = (it: Open, foe: EnemyState) =>
  (it.hits(foe).at(-1)?.damage ?? 0) / playerPower(it.player)

describe('담금장이의 이름쇠', () => {
  test('구덩이 메: 떨어진 둘레 세 곳을 45%로 친다', () => {
    const it = wear('unique.craterHead', 'skill.leapSlam')
    // 5 m 앞에 떨어진다. 첫 구덩이의 한가운데이고 본 내리침(4 m)에는 닿지 않는다
    const foe = it.foe(9.6)
    cast(it, 70)
    expect(it.fired('unique.craterHead')).toHaveLength(3)
    expect(bySkill(it, foe, 'skill.leapSlam')).toBeCloseTo(2.2 * 0.45, 2)
  })

  test('가시지 않는 김: 3초 동안 30틱마다 0.35 W', () => {
    const it = wear('unique.lingeringSteam', 'skill.steamBurst')
    const foe = it.foe(3)
    cast(it, 20)
    const field = it.sim.view.jobFields?.find(({ alive }) => alive)
    expect(field).toMatchObject({ skill: 'skill.steamBurst', unique: 'unique.lingeringSteam' })
    it.wait(200)
    expect(it.fired('unique.lingeringSteam')).toHaveLength(6)
    expect(bySkill(it, foe, 'skill.steamBurst')).toBeCloseTo(1.2 + 6 * 0.35, 1)
    expect(it.sim.view.jobFields?.some(({ alive }) => alive)).toBe(false)
  })

  test('이어 담그는 장갑: 죽일 때만 이어지고 한 담금에 셋까지다. 뜨임과 열기는 처음 것뿐이다', () => {
    const chain = (healths: number[]) => {
      const it = wear('unique.chainQuench')
      healths.forEach((health, i) => {
        it.foe(2 + 5 * i, 0, 'enemy.shambler', health)
      })
      it.aim(2)
      it.heat(600)
      it.step({ type: 'use' })
      it.wait(90)
      expect(it.of('quenched')).toHaveLength(1)
      expect(it.of('temperGained')).toHaveLength(1)
      return it.fired('unique.chainQuench').length
    }
    expect(chain([1, 1, 1, 1, 1, 1])).toBe(3)
    expect(chain([1, 1e6, 1, 1])).toBe(1)
    expect(chain([1e6, 1, 1])).toBe(0)
  })

  test('꺼지지 않는 앞치마: 처치마다 18틱, 많아야 480틱 늘어난다', () => {
    const it = wear('unique.endlessForge', 'skill.fullForge')
    cast(it, 20)
    const left = () => effectOf(it.run, 'boon.fullForge')?.left ?? 0
    const kill = (count: number) => {
      for (let i = 0; i < count; i++) it.foe(8, i % 8, 'enemy.shambler', 0)
      it.wait(1)
    }
    const before = left()
    kill(2)
    expect(left()).toBe(before - 1 + 36)
    kill(40)
    expect(left()).toBe(before - 2 + 480)
  })

  test('모루 인장: 강공격이 맞으면 앞 6 m를 0.8 W로 울리고 2초를 쉰다', () => {
    const it = wear('unique.anvilSeal')
    it.foe(1.5)
    const far = it.foe(5.8)
    heavy(it)
    expect(it.taken(far)).toBeCloseTo(0.8, 5)
    heavy(it)
    expect(it.fired('unique.anvilSeal')).toHaveLength(1)
    const missed = wear('unique.anvilSeal')
    missed.foe(5.8)
    heavy(missed)
    expect(missed.fired('unique.anvilSeal')).toEqual([])
  })
})

describe('풀무잡이의 이름쇠', () => {
  test('세 입 불대: 양옆 24도로 45%가 나가고 한 적은 한 번만 맞는다', () => {
    const it = wear('unique.threeMouths')
    const turn = (24 * Math.PI) / 180
    const [mid, side, close] = [
      it.foe(8),
      it.foe(8 * Math.cos(turn), 8 * Math.sin(turn)),
      it.foe(1.2),
    ]
    light(it, 14)
    expect(it.hits(close)).toHaveLength(1)
    expect(it.taken(mid)).toBeCloseTo(0.92, 2)
    expect(it.taken(side)).toBeCloseTo(0.92 * 0.45, 2)
  })

  test('갈라지는 숯주머니: 넷으로 갈라지고 다시 갈라지지 않는다', () => {
    const it = wear('unique.splitCoal', 'skill.fireball')
    it.foe(6)
    cast(it, 90)
    expect(it.of('projectileFired')).toHaveLength(5)
    expect(it.fired('unique.splitCoal')).toHaveLength(1)
    const small = it.of('skillStruck').filter(({ shape }) => 'radius' in shape && shape.radius < 2)
    expect(small).toHaveLength(4)
    expect(it.state.projectiles.items.some(({ alive, split }) => alive || split)).toBe(false)
  })

  test('걷는 불담: 초당 2.5 m 나아가 앞의 적까지 태운다', () => {
    const it = wear('unique.walkingWall', 'skill.fireWall')
    const ahead = it.foe(9)
    cast(it, 16)
    const field = it.state.jobFields?.items.find(({ alive }) => alive)
    if (!field) throw new Error('담이 없다')
    const { x } = field
    it.wait(60)
    expect(field.x - x).toBeCloseTo(2.5, 5)
    it.wait(60)
    expect(it.hits(ahead).length).toBeGreaterThan(0)
  })

  test('비를 이끄는 두건: 커서를 따라가고 재사용이 25% 짧다', () => {
    const it = wear('unique.rainFollower', 'skill.emberRain')
    const plain = open({ job: 'job.bellows', skill: 'skill.emberRain' })
    const id = 'skill.emberRain'
    expect(cooldownOf(it.state, id, 1000)).toBeLessThanOrEqual(750)
    expect(cooldownOf(plain.state, id, 1000)).toBeGreaterThan(750)
    cast(it, 20)
    const field = it.state.jobFields?.items.find(({ alive }) => alive)
    it.aim(-5)
    it.wait(110)
    expect(field?.x).toBeCloseTo(it.player.x - 5, 1)
  })

  test('깊은 허파: 열기 75부터 20을 더 내고 40% 세다. 모자라면 그대로다', () => {
    const it = wear('unique.deepLung', 'skill.fireball')
    const share = skillShare(it.state, 'skill.fireball')
    it.heat(900)
    it.step(Q)
    const { heatedCost } = it.player.rules
    expect(it.player.heat).toBe(900 - heatedCost - 200)
    expect(skillShare(it.state, 'skill.fireball')).toBeCloseTo(1.4 * share, 9)
    it.wait(200)
    it.heat(700)
    it.step(Q)
    expect(it.player.heat).toBe(700 - heatedCost)
    expect(skillShare(it.state, 'skill.fireball')).toBe(share)
    expect(it.fired('unique.deepLung')).toHaveLength(1)
  })
})

describe('사슬꾼의 이름쇠', () => {
  test('두 추: 반대쪽을 50%로 쓴다', () => {
    const it = wear('unique.twinWeights')
    const [front, behind] = [it.foe(3), it.foe(-3)]
    light(it, 16)
    expect(it.taken(front)).toBeCloseTo(0.6, 2)
    expect(it.taken(behind)).toBeCloseTo(0.3, 2)
  })

  test('맴도는 사슬띠: 걸음이 빨라지고 처치마다 15틱, 많아야 180틱 더 돈다', () => {
    const it = wear('unique.roamingChain', 'skill.chainWhirl')
    cast(it, 20)
    const end = () => it.player.cast?.hitTick ?? 0
    const before = end()
    const kill = (count: number) => {
      for (let i = 0; i < count; i++) it.foe(9, i % 8, 'enemy.shambler', 0)
      it.wait(1)
    }
    kill(2)
    expect(end()).toBe(before + 30)
    kill(30)
    expect(end()).toBe(before + 180)
    const pace = (each: Open) => {
      cast(each, 10)
      each.step({ type: 'move', dir: 3 })
      const from = { x: each.player.x, z: each.player.z }
      each.wait(30)
      return Math.hypot(each.player.x - from.x, each.player.z - from.z)
    }
    const plain = pace(open({ job: 'job.chain', skill: 'skill.chainWhirl' }))
    expect(pace(wear('unique.roamingChain', 'skill.chainWhirl')) / plain).toBeGreaterThan(1.2)
  })

  test('모아 치는 장갑: 끈 적마다 다음 강공격이 15% 세지고 한 번 쓰면 끝이다', () => {
    const it = wear('unique.gatheredForce', 'skill.weightPull')
    const foes = [it.foe(6), it.foe(6, 2), it.foe(6, -2)]
    cast(it, 40)
    expect(effectOf(it.run, 'boon.gatheredForce')?.stacks).toBe(3)
    it.events.length = 0
    heavy(it)
    expect(it.taken(foes[0])).toBeCloseTo(1.9 * 1.45, 2)
    expect(effectOf(it.run, 'boon.gatheredForce')).toBeUndefined()
  })

  test('못 박은 그물옷: 묶인 적만 30틱마다 0.4 W를 받는다', () => {
    const it = wear('unique.nailedNet', 'skill.ironBind')
    const foe = it.foe(5)
    cast(it, 20)
    const late = it.foe(5, 1)
    it.wait(200)
    // 그물에 걸린 적은 20%를 더 받는다
    const each = 0.4 * 1.2 * skillShare(it.state, 'skill.ironBind')
    const ticks = it.hits(foe).filter(({ source }) => source === 'field')
    expect(ticks.length).toBeGreaterThanOrEqual(5)
    expect(ticks[0].damage / playerPower(it.player)).toBeCloseTo(each, 5)
    expect(it.hits(late)).toEqual([])
  })

  test('무쇠 걸음: 구르기가 닿은 자리의 3 m를 1 W로 울리고 1.5초를 쉰다', () => {
    const it = wear('unique.ironStep')
    const foe = it.foe(6.5)
    it.step({ type: 'roll' })
    it.wait(25)
    expect(it.taken(foe)).toBeCloseTo(1, 5)
    it.step({ type: 'roll' })
    it.wait(25)
    expect(it.fired('unique.ironStep')).toHaveLength(1)
  })
})

describe('날벼림이의 이름쇠', () => {
  /** 다음 약공격이 반드시 치명타가 되게 한다 */
  const sharpen = (it: Open) =>
    it.run.growth.effects.push({
      ...{ id: 'boon.nightSoles', left: 600, total: 600, stacks: 1, amount: 0 },
    })

  test('거울 끌날: 치명타 18틱 뒤 35%로 한 번 더. 그림자가 그림자를 부르지 않는다', () => {
    const it = wear('unique.mirrorEdge')
    const foe = it.foe(1.5)
    sharpen(it)
    light(it, 60)
    const hits = it.hits(foe)
    expect(hits.map(({ critical }) => critical)).toEqual([true, false])
    expect(hits[1].tick - hits[0].tick).toBe(18)
    expect(last(it, foe)).toBeCloseTo(0.8 * 0.35, 5)
  })

  test('실금 장갑: 벤 적이 치명타를 맞으면 둘레 2 m가 1.2 W로 터진다', () => {
    const it = wear('unique.thinCrack', 'skill.edgeDash', { head: 'head.pick' })
    const foe = it.foe(3)
    cast(it, 30)
    expect(foe.thinCrack).toBeGreaterThan(0)
    expect(it.fired('unique.thinCrack')).toEqual([])
    const beside = it.foe(0, 0)
    Object.assign(foe, { x: it.player.x + 1.5, z: it.player.z })
    Object.assign(beside, { x: foe.x + 1.5, z: foe.z + 1.5 })
    it.aim(5)
    sharpen(it)
    light(it, 20)
    expect(it.fired('unique.thinCrack')).toHaveLength(1)
    expect(foe.thinCrack).toBeUndefined()
    expect(last(it, beside)).toBeCloseTo(1.2, 5)
  })

  test('되튀는 날집: 열두 날이 끝에서 둘씩 갈라지고 거기서 그친다. 돌아오는 날도 갈라진다', () => {
    for (const branch of [undefined, 'a', 'b'] as const) {
      const it = wear('unique.splitReturn', 'skill.bladeFan', { branch })
      const foe = it.foe(4)
      cast(it, 120)
      expect(it.of('projectileFired')).toHaveLength(36)
      expect(it.of('projectileEnded')).toHaveLength(36)
      expect(it.hits(foe).length).toBeGreaterThan(1)
      expect(it.state.projectiles.items.some(({ alive, split }) => alive || split)).toBe(false)
    }
  })

  test('마지막 벼림쇠: 죽일 때마다 재사용이 30틱 준다', () => {
    const it = wear('unique.lastForge', 'skill.edgeFlurry')
    for (let i = 0; i < 4; i++) it.foe(3 * Math.cos(1.5 * i), 3 * Math.sin(1.5 * i), undefined, 1)
    cast(it, 100)
    const { cooldownLeft, cooldownTicks } = it.player.skills[0]
    expect(it.of('enemyDied')).toHaveLength(4)
    expect(cooldownTicks - cooldownLeft).toBe(100 + 4 * 30)
  })

  test('밤을 디딘 밑창: 완벽 회피 뒤 2초 동안 약공격이 반드시 치명타다', () => {
    const it = wear('unique.nightSoles')
    const foe = it.foe(1.5)
    Object.assign(foe, { passive: false, aware: true })
    for (let i = 0; i < 900 && it.of('perfectDodge').length === 0; i++) {
      const due = it.state.hazards.items.some(
        ({ alive, total, elapsed }) => alive && total - elapsed <= 3,
      )
      it.step(...(due ? [{ type: 'roll' } as const] : []))
    }
    expect(effectOf(it.run, 'boon.nightSoles')?.left).toBeGreaterThan(110)
    it.wait(20)
    const target = it.foe(1.5)
    it.aim(3)
    light(it, 20)
    expect(it.hits(target).map(({ critical }) => critical)).toEqual([true])
    it.wait(120)
    expect(effectOf(it.run, 'boon.nightSoles')).toBeUndefined()
  })
})

describe('함께 쓰는 이름쇠', () => {
  const herd = (it: Open, count: number) => {
    for (let i = 0; i < count; i++) it.foe(10, (i % 9) - 4, 'enemy.shambler', 0)
    it.wait(1)
  }

  test('종을 인 두건: 단이 오를 때마다 7 m를 1.5 W로 울린다', () => {
    const it = wear('unique.bellHood')
    // 자리를 비우며 센 몰아치기가 끊기기를 기다린다
    it.wait(260)
    expect(it.run.spree.count).toBe(0)
    const foe = it.foe(-6)
    herd(it, 9)
    it.wait(1)
    expect(it.hits(foe)).toEqual([])
    herd(it, 1)
    it.wait(3)
    expect(it.taken(foe)).toBeCloseTo(1.5, 5)
    expect(it.fired('unique.bellHood')).toHaveLength(1)
  })

  test('쇳조각 먹는 앞치마: 다섯 처치마다 생명 2%', () => {
    const it = wear('unique.scrapEater')
    it.player.health = 10
    const each = it.player.gear?.healOnKill ?? 0
    herd(it, 5)
    expect(it.fired('unique.scrapEater')).toHaveLength(1)
    expect(it.player.health).toBeCloseTo(10 + 5 * each + 0.02 * it.player.healthMax, 5)
  })

  test('옛 이름패: 정예를 꺾으면 10초 동안 피해 +20%', () => {
    const it = wear('unique.oldName')
    const plain = playerPower(it.player)
    herd(it, 1)
    expect(playerPower(it.player)).toBe(plain)
    it.foe(8).elite = 'elite.echoing'
    const elite = it.state.enemies.items.find(({ alive, elite: kind }) => alive && kind)
    if (elite) elite.health = 0
    it.wait(1)
    expect(playerPower(it.player) / plain).toBeCloseTo(1.2, 9)
    it.wait(600)
    expect(playerPower(it.player)).toBe(plain)
  })

  test('넷째 울림: 네 번째 스킬만 재사용이 돌지 않는다', () => {
    const it = wear('unique.fourthRing', 'skill.leapSlam')
    const left: boolean[] = []
    for (let i = 0; i < 5; i++) {
      it.player.skills[0].cooldownLeft = 0
      cast(it, 60)
      left.push(it.player.skills[0].cooldownLeft > 0)
    }
    expect(left).toEqual([true, true, true, false, true])
    expect(it.fired('unique.fourthRing')).toHaveLength(1)
  })
})

test('다른 직업이 끼면 고유 효과가 듣지 않는다', () => {
  for (const job of JOB_IDS) {
    const it = open({ job, skill: undefined, uniques: ['unique.ironStep'] })
    it.step({ type: 'roll' })
    it.wait(20)
    expect(it.fired('unique.ironStep')).toHaveLength(job === 'job.chain' ? 1 : 0)
  }
})

describe('떼 속에서 직업의 것을 모두 끼고 싸운다', () => {
  const all = JOB_IDS.flatMap((job) => JOB_SKILLS[job].map((skill) => [skill, job] as const))
  test.each(all)('%s: 불변식이 서고, 재생하면 해시가 같다', (skill, job) => {
    const own = UNIQUE_IDS.filter((id) => UNIQUES[id].job === job)
    const it = open({ job, skill, uniques: ['unique.bellHood', 'unique.oldName', ...own] })
    for (let round = 0; round < 6; round++) {
      const { x, z } = it.player
      it.step(
        ...Array.from({ length: 20 }, (_, i): Command => {
          const [dx, dz] = [5 * Math.cos(i), 5 * Math.sin(i)]
          const at = { x: x + dx, z: z + dz, medium: 'ash', level: 1 } as const
          return { type: 'debug', op: 'spawn', enemy: 'enemy.shambler', ...at }
        }),
        { type: 'debug', op: 'heat', value: 900 },
      )
      cast(it, 40)
      light(it, 30)
      it.step({ type: 'roll' })
      it.wait(20)
      it.step({ type: 'use' })
      it.wait(30)
      heavy(it, 20)
    }
    expect(it.problems).toEqual([])
    expect(it.of('uniqueFired').length).toBeGreaterThan(0)
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  })
})

describe('뽑기', () => {
  const draw = (pick: Parameters<typeof pickUnique>[1], count = 4000) => {
    const rng = createRng(9)
    return Array.from({ length: count }, () => pickUnique(rng, pick))
  }

  test('넷 중 셋은 지금 직업의 것이나 함께 쓰는 것이다', () => {
    for (const job of JOB_IDS) {
      const got = draw({ job, tier: 1 })
      const suited = got.filter((id) => id && suitsJob(id, job)).length
      expect(suited / got.length).toBeGreaterThan(0.72)
      expect(suited / got.length).toBeLessThan(0.78)
      expect(new Set(got).size).toBe(UNIQUE_IDS.length)
    }
  })

  test('이야기에서는 도편수의 것이 그를 꺾은 뒤에만 나온다', () => {
    const job = 'job.edge'
    expect(draw({ job, tier: 0 })).not.toContain('unique.motherVeil')
    expect(draw({ job, tier: 0, beaten: ['boss.charMother'] })).toContain('unique.motherVeil')
  })

  test('부위와 갖지 않은 것부터를 지킨다', () => {
    const job = 'job.chain'
    for (const id of draw({ job, tier: 2, slot: 'slot.seal' }, 200)) {
      expect(id && UNIQUES[id].slot).toBe('slot.seal')
    }
    const owned = UNIQUE_IDS.filter((id) => id !== 'unique.nightSoles')
    expect(new Set(draw({ job, tier: 1, owned }, 200))).toEqual(new Set(['unique.nightSoles']))
    expect(new Set(draw({ job, tier: 1, owned: UNIQUE_IDS })).size).toBeGreaterThan(20)
  })

  test('도편수는 제 묶음에서만 준다. 서른일곱이 모두 어느 묶음에 한 번씩 있고 직업마다 고르다', () => {
    const all = Object.values(FOREMAN_UNIQUES).flat()
    expect([...all].sort()).toEqual([...UNIQUE_IDS].sort())
    for (const [foreman, bundle] of Object.entries(FOREMAN_UNIQUES)) {
      const boss = foreman as keyof typeof FOREMAN_UNIQUES
      for (const job of JOB_IDS) {
        expect(bundle.some((id) => UNIQUES[id].job === job)).toBe(true)
        for (const id of draw({ job, tier: 1, foreman: boss }, 200)) expect(bundle).toContain(id)
      }
    }
  })
})
