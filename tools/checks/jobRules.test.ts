// 직업 넷(jobs.md)을 진짜 월드에서 본다. 약공격과 강공격, 타고난 몫, 고유 스킬 열둘과 갈래 스물넷, 바꾸기, 점수, 저장, 재생.
// 기대하는 수는 설계에서 손으로 옮겨 적었다. 적을 부르고 열기와 자리를 맞추는 데만 디버그 명령을 쓴다.
import { beforeAll, describe, expect, test } from 'vitest'
import type { SkillBranch, SkillRank } from '../../src/shared/growthIds.ts'
import { skillPointsSpent } from '../../src/shared/growthLimits.ts'
import type { EnemyId, HeadId, SkillId } from '../../src/shared/ids.ts'
import {
  DEFAULT_JOB,
  JOB_IDS,
  JOB_SKILLS,
  type JobId,
  type JobSkillId,
  jobOfSkill,
} from '../../src/shared/jobs.ts'
import type { Command, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import type { EnemyState } from '../../src/sim/ai/enemyState.ts'
import { playerPower } from '../../src/sim/combat/damage.ts'
import { holdEnemy } from '../../src/sim/combat/jobSkills/blows.ts'
import { hasStatus } from '../../src/sim/combat/status.ts'
import { gearStats } from '../../src/sim/growth/gear.ts'
import { noAttributes } from '../../src/sim/growth/state.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData, withJobSkill } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import { castWalls } from '../../src/sim/world/collide.ts'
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
  rank?: SkillRank
  head?: HeadId
  /** 있으면 이 저장으로 연다 */
  save?: SaveData
}

function saveOf({ job = DEFAULT_JOB, level = 12, skill, branch, rank, head }: Setup): SaveData {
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
  const own = rank ?? (branch ? 3 : 1)
  save.growth = {
    ...{ attributes: noAttributes(), passives: {}, worn: {}, goods: {}, slot3: null, marks: [] },
    ranks: skill && own > 1 ? { [skill]: own } : {},
    branches: skill && branch ? { [skill]: branch } : {},
    ...{ stash: new Array(48).fill(null), quick: [null, null, null, null] },
  }
  expect(encodeSave(save).repairs).toEqual([])
  return save
}

function open(setup: Setup = {}) {
  let last: SimState | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save: setup.save ?? saveOf(setup) },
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
    struck: (skill: SkillId) => it.of('skillStruck').filter((each) => each.skill === skill),
    menu(command: MenuCommand): string | null {
      sim.applyPaused([command])
      const fresh = [...sim.drainEvents()]
      events.push(...fresh)
      const denied = fresh.find((each) => each.type === 'commandRejected')
      return denied?.type === 'commandRejected' ? denied.reason : null
    },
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

/** 고유 스킬 하나를 들고 연다 */
const own = (skill: JobSkillId, more: Setup = {}) =>
  open({ job: jobOfSkill(skill) ?? undefined, skill, ...more })
const cast = (it: Open, ticks: number) => {
  it.step(Q)
  it.wait(ticks)
}

describe('기본 공격', () => {
  /** 약공격 한 번. 눌렀다 바로 놓는다 */
  const swing = (it: Open, ticks = 40) => {
    it.step({ type: 'light', down: true })
    it.step({ type: 'light', down: false })
    it.wait(ticks)
  }

  test('풀무잡이의 긴 불대는 9.5 m를 곧게 태우고 옆은 비운다', () => {
    const it = open({ job: 'job.bellows', head: 'head.pick' })
    const [far, side, beyond] = [it.foe(9), it.foe(5, 4), it.foe(12.5)]
    swing(it)
    expect(it.taken(far)).toBeCloseTo(0.92, 2)
    expect(it.hits(side)).toEqual([])
    expect(it.hits(beyond)).toEqual([])
    expect(it.of('swingStarted')[0]).not.toHaveProperty('reach')
    expect(hasStatus(far, 'status.burning')).toBe(false)
  })

  test('불줄기는 벽에서 멈추고 너머의 적을 태우지 않는다. 짧아진 길이를 알린다', () => {
    const it = open({ job: 'job.bellows', head: 'head.pick' })
    // 벽이 가까운 자리
    it.step({ type: 'debug', op: 'teleport', x: 385, z: 870 })
    it.wait(2)
    const { x, z } = it.player
    const shareAt = (turn: number) =>
      castWalls(world, x, z, 9.5 * Math.cos(turn), 9.5 * Math.sin(turn), 0.15)
    const turns = Array.from({ length: 64 }, (_, i) => (i * Math.PI) / 32)
    const turn = turns.find((each) => shareAt(each) > 0.15 && shareAt(each) < 0.6)
    if (turn === undefined) throw new Error('벽이 없다')
    const foe = it.foe(4)
    Object.assign(foe, { x: x + 9.5 * Math.cos(turn), z: z + 9.5 * Math.sin(turn) })
    it.aim(9 * Math.cos(turn), 9 * Math.sin(turn))
    swing(it, 14)
    const { reach, facing } = it.of('swingStarted')[0]
    expect(facing).toBeCloseTo(turn, 1)
    expect(reach).toBeCloseTo(9.5 * shareAt(facing) + 0.4, 5)
    expect(it.hits(foe)).toEqual([])
  })

  test('풀무잡이의 약공격은 열기 25부터 태운다. 담금장이는 태우지 않는다', () => {
    for (const [job, burns] of [
      ['job.bellows', true],
      ['job.quencher', false],
    ] as const) {
      const it = open({ job, head: 'head.pick' })
      const foe = it.foe(2)
      it.heat(260)
      swing(it, 14)
      expect(it.hits(foe).length).toBeGreaterThan(0)
      expect(hasStatus(foe, 'status.burning')).toBe(burns)
    }
  })

  test('사슬꾼의 추는 4.8 m 둘레 200도를 쓸고, 담금장이는 거기 닿지 않는다', () => {
    for (const [job, count] of [
      ['job.chain', 3],
      ['job.quencher', 0],
    ] as const) {
      const it = open({ job, head: 'head.broad' })
      const foes = [it.foe(4.6), it.foe(0, 4.8), it.foe(0, -4.8), it.foe(-4.8)]
      swing(it)
      expect(foes.filter((foe) => it.hits(foe).length > 0)).toHaveLength(count)
    }
  })

  test('날벼림이의 쌍 끌날은 담금장이의 쌍메보다 한 바퀴가 빠르다', () => {
    const lap = (job: JobId) => {
      const it = open({ job, head: 'head.twin' })
      it.foe(1.5)
      it.step({ type: 'light', down: true })
      it.wait(240)
      return it.of('swingStarted').length
    }
    expect(lap('job.edge')).toBeGreaterThan(1.2 * lap('job.quencher'))
  })

  test.each<[JobId, number, number]>([
    ['job.bellows', 11, 2],
    ['job.chain', -4.5, 1.9],
    ['job.edge', 5, 1.8],
  ])('%s의 강공격이 %f m의 적에게 %f W를 준다', (job, dx, power) => {
    const it = open({ job })
    const foe = it.foe(dx)
    it.step({ type: 'heavy', phase: 'press' })
    it.wait(45)
    it.step({ type: 'heavy', phase: 'release' })
    it.wait(40)
    expect(it.taken(foe)).toBeCloseTo(power, 2)
  })
})

describe('타고난 몫', () => {
  const lines = (job: JobId) => {
    const { sim } = open({ job })
    const { run, player } = sim.view
    const find = (id: string) => run?.growth?.sheet.find((each) => each.id === id)
    return { find, player, sheet: run?.growth?.sheet ?? [] }
  }

  test('능력치 화면의 줄은 까닭의 합과 맞고, 생명의 줄은 진짜 생명이다', () => {
    for (const job of JOB_IDS) {
      const { find, player, sheet } = lines(job)
      expect(sheet.length).toBeGreaterThan(5)
      for (const { id, value, parts } of sheet) {
        if (id === 'sheet.power') continue
        const sum = parts.reduce((total, { amount }) => total + amount, 0)
        expect(sum, `${job} ${id}`).toBeCloseTo(value, 6)
      }
      expect(find('sheet.healthMax')?.value).toBe(player.healthMax)
    }
  })

  test('직업마다 정한 만큼 다르다', () => {
    const save = createNewSave(1)
    const plain = gearStats(12, save.equipped)
    const [quencher, bellows, chain, edge] = JOB_IDS.map((job) =>
      gearStats(12, save.equipped, undefined, job),
    )
    expect(quencher.quenchPower - plain.quenchPower).toBeCloseTo(0.15)
    expect(quencher.healthMax).toBe(plain.healthMax)
    expect(bellows.healthMax).toBe(plain.healthMax - Math.round(0.15 * plain.healthMax))
    expect(bellows.skillPower - plain.skillPower).toBeCloseTo(0.15)
    expect(chain.healthMax).toBe(Math.round(1.2 * plain.healthMax))
    expect(chain.armor - plain.armor).toBeCloseTo(8)
    expect(chain.moveSpeed - plain.moveSpeed).toBeCloseTo(-0.04)
    expect(edge.healthMax).toBe(plain.healthMax - Math.round(0.08 * plain.healthMax))
    expect(edge.crit - plain.crit).toBeCloseTo(0.08)
    expect(edge.moveSpeed - plain.moveSpeed).toBeCloseTo(0.08)
  })
})

describe('담금장이의 고유 스킬', () => {
  test('뛰어 내리치기: 커서로 뛰고, 뛰는 동안 무적이고, 반경 4 m를 2.2 W로 치고 민다', () => {
    const it = own('skill.leapSlam')
    const { x } = it.player
    const [near, out] = [it.foe(7), it.foe(10.5)]
    const from = near.x
    it.step(Q)
    it.wait(15)
    expect(it.player.invulnerable).toBe(true)
    it.wait(30)
    expect(it.player.invulnerable).toBe(false)
    expect(it.player.x - x).toBeCloseTo(5, 0)
    expect(it.taken(near)).toBeCloseTo(2.2, 2)
    expect(near.x).toBeGreaterThan(from + 1)
    expect(it.hits(out)).toEqual([])
  })

  test('넓은 자국은 5.5 m에 닿고, 다시 울림은 20틱 뒤 60%로 한 번 더 친다', () => {
    const wide = own('skill.leapSlam', { branch: 'a' })
    const far = wide.foe(10.3)
    cast(wide, 60)
    expect(wide.taken(far)).toBeCloseTo(2.2 * 1.16, 1)
    const again = own('skill.leapSlam', { branch: 'b' })
    const foe = again.foe(5)
    cast(again, 80)
    expect(again.hits(foe)).toHaveLength(2)
    expect(again.taken(foe)).toBeCloseTo(2.2 * 1.6 * 1.16, 1)
  })

  test('김 터뜨리기: 맞은 적마다 생명 1.5%가 차고 12%를 넘지 않는다. 갈래 a는 두 배다', () => {
    const heal = (count: number, branch?: SkillBranch) => {
      const it = own('skill.steamBurst', { branch })
      const foes = Array.from({ length: count }, (_, i) => it.foe(3 * Math.cos(i), 3 * Math.sin(i)))
      it.player.health = 10
      cast(it, 16)
      expect(foes.every((foe) => hasStatus(foe, 'status.slow'))).toBe(true)
      return (it.player.health - 10) / it.player.healthMax
    }
    expect(heal(2)).toBeCloseTo(0.03, 3)
    expect(heal(12)).toBeCloseTo(0.12, 3)
    expect(heal(2, 'a')).toBeCloseTo(0.06, 3)
  })

  test('식은 김은 적시고 금을 낸다', () => {
    const it = own('skill.steamBurst', { branch: 'b' })
    const foe = it.foe(3)
    cast(it, 16)
    expect(hasStatus(foe, 'status.wet')).toBe(true)
    expect(foe.cracked).toBeDefined()
  })

  test('온 불 벼림: 8초 동안 피해가 30% 세지고 열기가 식지 않는다. 끝나면 돌아온다', () => {
    const it = own('skill.fullForge')
    const plain = playerPower(it.player)
    cast(it, 20)
    it.heat(600)
    expect(playerPower(it.player) / plain).toBeCloseTo(1.3)
    const { heat } = it.player
    it.wait(420)
    expect(it.player.heat).toBe(heat)
    expect(it.sim.view.jobFields?.filter(({ alive }) => alive)).toHaveLength(1)
    it.wait(80)
    expect(playerPower(it.player)).toBeCloseTo(plain)
    it.wait(200)
    expect(it.player.heat).toBeLessThan(heat)
    expect(it.sim.view.jobFields?.filter(({ alive }) => alive)).toEqual([])
  })

  test('오래 달굼은 12초이고, 울리는 메는 약공격마다 5 m 앞까지 뻗는다', () => {
    const long = own('skill.fullForge', { branch: 'a' })
    cast(long, 700)
    expect(long.player.forged).toBeDefined()
    const ring = own('skill.fullForge', { branch: 'b' })
    const far = ring.foe(5)
    cast(ring, 30)
    ring.step({ type: 'light', down: true })
    ring.step({ type: 'light', down: false })
    ring.wait(30)
    expect(ring.taken(far)).toBeCloseTo(0.6 * 1.16, 1)
    expect(ring.struck('skill.fullForge')).toHaveLength(2)
  })
})

describe('풀무잡이의 고유 스킬', () => {
  const MORE = 1.15
  test('불덩이: 첫 적에게서 터져 반경 3 m를 2 W로 친다', () => {
    const it = own('skill.fireball')
    const [first, beside, far] = [it.foe(8), it.foe(9, 2), it.foe(13)]
    cast(it, 60)
    expect(it.taken(first)).toBeCloseTo(2 * MORE, 1)
    expect(it.taken(beside)).toBeCloseTo(2 * MORE, 1)
    expect(it.hits(far)).toEqual([])
    expect(it.of('projectileFired')).toHaveLength(1)
    expect(it.of('projectileEnded')).toHaveLength(1)
  })

  test('세 갈래 불은 셋이 나가고, 꿰뚫는 불은 지나가며 치고 끝에서 터진다', () => {
    const three = own('skill.fireball', { branch: 'a' })
    cast(three, 60)
    expect(three.of('projectileFired')).toHaveLength(3)
    expect(three.struck('skill.fireball')).toHaveLength(3)
    const pierce = own('skill.fireball', { branch: 'b' })
    const [first, last] = [pierce.foe(5), pierce.foe(13)]
    cast(pierce, 70)
    expect(pierce.hits(first)).toHaveLength(1)
    expect(pierce.hits(last)).toHaveLength(2)
  })

  test('불담: 6초 동안 30틱마다 0.6 W로 태우고, 담에서 떨어진 적은 두고 지나간다', () => {
    const it = own('skill.fireWall')
    const [on, end, off] = [it.foe(5), it.foe(5, 3.8), it.foe(8)]
    cast(it, 420)
    expect(it.hits(on)).toHaveLength(12)
    expect(it.taken(on)).toBeCloseTo(12 * 0.6 * MORE, 1)
    expect(it.hits(end)).toHaveLength(12)
    expect(it.hits(off)).toEqual([])
    expect(it.sim.view.jobFields?.some(({ alive }) => alive)).toBe(false)
  })

  test('긴 불담은 12 m, 두르는 불담은 고리라 한가운데가 비었다', () => {
    const long = own('skill.fireWall', { branch: 'a' })
    const end = long.foe(5, 5.7)
    cast(long, 60)
    expect(long.hits(end).length).toBeGreaterThan(0)
    const ring = own('skill.fireWall', { branch: 'b' })
    const [inside, edge] = [ring.foe(5), ring.foe(8.5)]
    cast(ring, 60)
    expect(ring.hits(inside)).toEqual([])
    expect(ring.hits(edge).length).toBeGreaterThan(0)
  })

  test('불비: 3초에 12번, 쏟아지는 불비는 5초에 20번 떨어진다', () => {
    for (const [branch, count] of [
      [undefined, 12],
      ['a', 20],
    ] as const) {
      const it = own('skill.emberRain', { branch })
      const foe = it.foe(5)
      cast(it, 340)
      // 첫 것은 자리를 놓는 것이다
      expect(it.struck('skill.emberRain')).toHaveLength(1 + count)
      expect(it.hits(foe)).toHaveLength(count)
    }
  })

  test('몰아치는 불비는 3.5 m 안에 50% 세게 떨어진다', () => {
    const it = own('skill.emberRain', { branch: 'b' })
    const [foe, out] = [it.foe(5), it.foe(11)]
    cast(it, 240)
    expect(it.taken(foe)).toBeCloseTo(12 * 0.9 * 1.5 * (MORE + 0.16), 0)
    expect(it.hits(out)).toEqual([])
  })
})

describe('사슬꾼의 고유 스킬', () => {
  test('사슬 돌리기: 걸으며 12틱마다 열 번 치고, 구르면 끊긴다', () => {
    const it = own('skill.chainWhirl')
    const foe = it.foe(3)
    const { z } = it.player
    it.step(Q)
    it.step({ type: 'move', dir: 3 })
    it.wait(60)
    expect(Math.hypot(it.player.x - 369, it.player.z - z)).toBeGreaterThan(1)
    it.step({ type: 'move', dir: 0 })
    it.wait(80)
    expect(it.struck('skill.chainWhirl')).toHaveLength(10)
    expect(it.hits(foe).length).toBeGreaterThan(4)

    const cut = own('skill.chainWhirl')
    cut.step(Q)
    cut.wait(40)
    cut.step({ type: 'roll' })
    cut.wait(2)
    expect(cut.player.motion).toBe('roll')
    cut.wait(100)
    expect(cut.struck('skill.chainWhirl').length).toBeLessThan(5)
    expect(cut.sim.view.jobFields?.some(({ alive }) => alive)).toBe(false)
  })

  test('오래 돌리기는 15번, 감아 돌리기는 안으로 끌어당긴다', () => {
    const long = own('skill.chainWhirl', { branch: 'a' })
    cast(long, 210)
    expect(long.struck('skill.chainWhirl')).toHaveLength(15)
    const pull = own('skill.chainWhirl', { branch: 'b' })
    const foe = pull.foe(4.5)
    const from = foe.x
    cast(pull, 100)
    expect(foe.x).toBeLessThan(from - 1.5)
  })

  test('추 끌기: 앞의 적을 2.5 m 앞까지 끌어 묶고, 뒤의 적은 두고 온다', () => {
    const it = own('skill.weightPull')
    const [far, back] = [it.foe(9), it.foe(-5)]
    cast(it, 34)
    expect(far.x - it.player.x).toBeCloseTo(2.5, 0)
    expect(hasStatus(far, 'status.stagger')).toBe(true)
    expect(it.taken(far)).toBeCloseTo(1, 1)
    expect(it.hits(back)).toEqual([])
  })

  test('둘레 끌기는 뒤도 끌고, 부딪힘은 모인 자리를 한 번 더 친다', () => {
    const round = own('skill.weightPull', { branch: 'a' })
    const back = round.foe(-7)
    cast(round, 34)
    expect(round.player.x - back.x).toBeCloseTo(2.5, 0)
    const crash = own('skill.weightPull', { branch: 'b' })
    const foe = crash.foe(8)
    cast(crash, 50)
    expect(crash.hits(foe)).toHaveLength(2)
  })

  test('쇠그물: 3초 묶고 묶인 적은 20% 더 아프다. 도편수는 굳지 않고 느려진다', () => {
    const it = own('skill.ironBind')
    const foe = it.foe(5)
    cast(it, 40)
    expect(hasStatus(foe, 'status.stagger')).toBe(true)
    expect(foe.bound).toBeGreaterThan(100)
    it.wait(180)
    expect(foe.bound).toBeUndefined()
    expect(hasStatus(foe, 'status.stagger')).toBe(false)
    foe.id = 'boss.charMother'
    expect(holdEnemy(foe, 180)).toBe(180)
    expect(hasStatus(foe, 'status.stagger')).toBe(false)
    expect(hasStatus(foe, 'status.slow')).toBe(true)
  })

  test('질긴 그물은 4.5초이고, 터지는 그물은 풀릴 때 2.5 W로 터진다', () => {
    const tough = own('skill.ironBind', { branch: 'a' })
    const held = tough.foe(5)
    cast(tough, 240)
    expect(held.bound).toBeGreaterThan(0)
    const burst = own('skill.ironBind', { branch: 'b' })
    const foe = burst.foe(5)
    cast(burst, 220)
    expect(burst.hits(foe)).toHaveLength(2)
    expect(burst.struck('skill.ironBind')).toHaveLength(2)
  })
})

describe('날벼림이의 고유 스킬', () => {
  test('베어 지나기: 7 m를 지나며 한 번씩 1.9 W로 베고, 지나는 동안 무적이다', () => {
    const it = own('skill.edgeDash')
    const { x } = it.player
    const foes = [it.foe(2), it.foe(5)]
    it.step(Q)
    it.wait(8)
    expect(it.player.invulnerable).toBe(true)
    it.wait(30)
    expect(it.player.x - x).toBeCloseTo(7, 0)
    for (const foe of foes) {
      expect(it.hits(foe)).toHaveLength(1)
      expect(it.taken(foe)).toBeCloseTo(1.9, 1)
    }
  })

  test('되벼림은 죽이면 재사용이 0이 되고, 남은 날은 40틱 뒤 띠를 한 번 더 벤다', () => {
    const it = own('skill.edgeDash', { branch: 'a' })
    it.foe(3, 0, 'enemy.shambler', 0.1)
    cast(it, 20)
    expect(it.player.skills[0].cooldownLeft).toBe(0)
    const none = own('skill.edgeDash', { branch: 'a' })
    none.foe(3)
    cast(none, 20)
    expect(none.player.skills[0].cooldownLeft).toBeGreaterThan(0)
    const left = own('skill.edgeDash', { branch: 'b' })
    const foe = left.foe(3)
    cast(left, 60)
    expect(left.hits(foe)).toHaveLength(2)
    expect(left.struck('skill.edgeDash')).toHaveLength(2)
  })

  test('끌날 뿌리기: 열둘이 둘레로 나가고 한 적은 둘까지만 맞는다', () => {
    const it = own('skill.bladeFan')
    const foes = [it.foe(2), it.foe(-5), it.foe(0, 1.2)]
    cast(it, 60)
    expect(it.of('projectileFired')).toHaveLength(12)
    expect(it.of('projectileEnded')).toHaveLength(12)
    for (const foe of foes) {
      expect(it.hits(foe).length).toBeGreaterThan(0)
      expect(it.hits(foe).length).toBeLessThanOrEqual(2)
    }
  })

  test('모아 뿌리기는 앞으로만 가고, 돌아오는 날은 다시 친다', () => {
    const front = own('skill.bladeFan', { branch: 'a' })
    const [ahead, behind] = [front.foe(3), front.foe(-3)]
    cast(front, 60)
    expect(front.hits(ahead)).toHaveLength(3)
    expect(front.hits(behind)).toEqual([])
    const back = own('skill.bladeFan', { branch: 'b' })
    const foe = back.foe(4)
    cast(back, 80)
    const plain = own('skill.bladeFan')
    const same = plain.foe(4)
    cast(plain, 80)
    expect(back.hits(foe)).toHaveLength(2 * plain.hits(same).length)
  })

  test('열두 번 벼림: 무적으로 옮겨 다니며 열두 번 친다. 갈래 a는 열여덟 번이다', () => {
    for (const [branch, count] of [
      [undefined, 12],
      ['a', 18],
    ] as const) {
      const it = own('skill.edgeFlurry', { branch })
      const foes = [it.foe(3), it.foe(-4), it.foe(0, 5)]
      it.step(Q)
      it.wait(40)
      expect(it.player.invulnerable).toBe(true)
      it.wait(90)
      expect(it.struck('skill.edgeFlurry')).toHaveLength(count)
      for (const foe of foes) expect(it.hits(foe).length).toBeGreaterThanOrEqual(count / 3)
      expect(it.player.invulnerable).toBe(false)
    }
  })

  test('마지막 벼림은 끝에 둘레를 3.5 W로 친다. 적이 없으면 헛돌고 만다', () => {
    const it = own('skill.edgeFlurry', { branch: 'b' })
    it.foe(3)
    cast(it, 130)
    expect(it.struck('skill.edgeFlurry')).toHaveLength(13)
    const none = own('skill.edgeFlurry')
    cast(none, 130)
    expect(none.struck('skill.edgeFlurry')).toEqual([])
    expect(none.problems).toEqual([])
  })
})

describe('고유 스킬 모두', () => {
  const all = JOB_IDS.flatMap((job) => JOB_SKILLS[job])
  const forms = all.flatMap((skill) =>
    ([undefined, 'a', 'b'] as const).map((branch) => ({ skill, branch })),
  )

  test.each(forms)('$skill $branch: 달군 형이 더 세고 불을 붙인다', (form) => {
    const total = (heat: number) => {
      const it = own(form.skill, { branch: form.branch })
      const foes = [it.foe(4), it.foe(5, 1), it.foe(3, -2)]
      if (heat > 0) it.heat(heat)
      it.step(Q)
      let burned = false
      for (let i = 0; i < 420; i++) {
        it.step()
        burned ||= foes.some((foe) => hasStatus(foe, 'status.burning'))
      }
      expect(it.problems).toEqual([])
      expect(it.of('skillUsed')).toHaveLength(1)
      expect(it.of('skillUsed')[0].heated).toBe(heat > 0)
      return { burned, sum: foes.reduce((sum, foe) => sum + it.taken(foe), 0) }
    }
    const [plain, heated] = [total(0), total(1000)]
    expect(heated.burned).toBe(true)
    expect(plain.burned).toBe(false)
    if (form.skill !== 'skill.fullForge') expect(heated.sum).toBeGreaterThan(1.1 * plain.sum)
  })

  test('명령만으로 다시 돌려도 같다', () => {
    for (const { skill, branch } of forms) {
      const it = own(skill, { branch })
      // 적의 생명을 손대지 않는다. 손댄 것은 기록에 남지 않는다
      for (const [dx, dz] of [
        [4, 0],
        [5, 1],
        [3, -2],
        [-3, 1],
      ]) {
        const at = { x: it.player.x + dx, z: it.player.z + dz, medium: 'ash', level: 1 } as const
        it.step({ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', ...at })
      }
      it.step(Q)
      it.wait(240)
      const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
      expect(playReplay(replay, world).finalHash, `${skill} ${branch}`).toBe(it.sim.hash())
    }
  })

  test('쓰러지면 남아 도는 것과 나는 것과 상태가 모두 걷힌다', () => {
    for (const skill of all) {
      const it = own(skill)
      it.foe(4)
      it.step(Q)
      it.wait(26)
      it.sim.applyPaused([{ type: 'debug', op: 'die' } as never])
      it.player.health = 0
      it.wait(60)
      it.step({ type: 'revive' })
      it.wait(5)
      expect(it.player.forged).toBeUndefined()
      expect(it.sim.view.jobFields?.some(({ alive }) => alive) ?? false).toBe(false)
      expect(it.state.projectiles.items.some(({ alive }) => alive)).toBe(false)
    }
  })
})

describe('직업 바꾸기', () => {
  /** 울린 곁종 곁에 선다 */
  const atBell = (setup: Setup) => {
    const it = open(setup)
    const bell = world.land.layout.usables?.find(
      ({ poi, kind }) => poi === 'poi.sluiceBell' && kind === 'bell',
    )
    if (!bell) throw new Error('곁종이 없다')
    const op = { type: 'debug', op: 'teleport' } as const
    it.step({ ...op, x: bell.x + 1.2, z: bell.z })
    it.wait(3)
    return it
  }

  test('옛 고유 스킬은 잊고 점수가 돌아오며, 새 첫 스킬이 그 칸에 든다. 함께 쓰는 것은 그대로다', () => {
    const save = saveOf({ level: 6 })
    save.skills = {
      owned: ['skill.leapSlam', 'skill.pinNail', 'skill.ringIron', 'skill.steamBurst'],
      slots: ['skill.ringIron', 'skill.leapSlam', 'skill.steamBurst'],
    }
    if (save.growth) save.growth.ranks = { 'skill.leapSlam': 3, 'skill.ringIron': 2 }
    const it = atBell({ save })
    const before = it.sim.view.run?.growth?.points.skill ?? 0
    expect(it.menu({ type: 'changeJob', job: 'job.edge' })).toBeNull()
    expect(it.of('jobChanged')).toHaveLength(1)
    expect(it.run.job).toBe('job.edge')
    expect(it.run.skills).toEqual(['skill.edgeDash', 'skill.pinNail', 'skill.ringIron'])
    expect(it.player.skills.slice(0, 3).map(({ id }) => id)).toEqual([
      ...['skill.ringIron', 'skill.edgeDash', null],
    ])
    // 뛰어 내리치기의 두 단계와 김 터뜨리기의 하나
    expect(it.sim.view.run?.growth?.points.skill).toBe(before + 3)
    expect(it.run.growth.ranks).toEqual({ 'skill.ringIron': 2 })
    const { text, repairs } = encodeSave(it.sim.exportSave())
    expect(repairs).toEqual([])
    expect(decodeSave(text)).toMatchObject({ status: 'ok', save: { job: 'job.edge' } })
  })

  test('같은 직업은 아무 일도 없고, 종에서 멀거나 모르는 직업이면 거절한다', () => {
    const it = atBell({})
    expect(it.menu({ type: 'changeJob', job: 'job.quencher' })).toBeNull()
    expect(it.of('jobChanged')).toEqual([])
    expect(it.menu({ type: 'changeJob', job: 'job.none' as never })).toBe('invalid')
    it.step({ type: 'debug', op: 'teleport', x: 100, z: 850 })
    it.wait(2)
    expect(it.menu({ type: 'changeJob', job: 'job.edge' })).toBe('notAtBell')
    expect(it.run.job).toBe('job.quencher')
  })

  test('도편수와 싸우는 동안에는 바꾸지 못한다', () => {
    const it = atBell({})
    // 터의 싸움만 켠다. 틱은 돌리지 않는다
    Object.assign(it.state, { boss: { fighting: true } })
    expect(it.menu({ type: 'changeJob', job: 'job.edge' })).toBe('boss')
    expect(it.run.job).toBe('job.quencher')
  })

  test('여러 번 바꿔도 불변식과 재생이 맞다', () => {
    const it = atBell({})
    for (const job of [...JOB_IDS, ...JOB_IDS]) {
      it.menu({ type: 'changeJob', job })
      it.step(Q)
      it.wait(30)
    }
    expect(it.problems).toEqual([])
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  })
})

describe('점수와 저장', () => {
  test('첫 스킬은 거저, 둘째는 레벨 3, 셋째는 레벨 6부터 한 점이다. 남의 것은 익히지 못한다', () => {
    for (const job of JOB_IDS) {
      const [first, second, third] = JOB_SKILLS[job]
      expect(skillPointsSpent([first, second, third], {}, {})).toBe(2)
      const at = (level: number) => open({ job, level })
      expect(at(2).menu({ type: 'rankSkill', skill: second })).toBe('level')
      expect(at(5).menu({ type: 'rankSkill', skill: third })).toBe('level')
      const it = at(6)
      expect(it.menu({ type: 'rankSkill', skill: second })).toBeNull()
      expect(it.menu({ type: 'rankSkill', skill: third })).toBeNull()
      expect(it.run.skills).toEqual([first, second, third].sort())
      const other = JOB_SKILLS[JOB_IDS[(JOB_IDS.indexOf(job) + 1) % 4]]
      for (const skill of other) {
        expect(it.menu({ type: 'rankSkill', skill })).toBe('unavailable')
      }
    }
  })

  test('직업 없는 옛 저장은 담금장이고, 열 때 첫 스킬을 한 번만 받는다', () => {
    const old = createNewSave(3)
    expect(old).not.toHaveProperty('job')
    old.skills = { owned: ['skill.ringIron'], slots: ['skill.ringIron', null, null] }
    const read = decodeSave(encodeSave(old).text)
    if (read.status !== 'ok') throw new Error('읽지 못했다')
    expect(read.repairs).toEqual([])
    const given = withJobSkill(read.save)
    expect(given.skills).toEqual({
      owned: ['skill.leapSlam', 'skill.ringIron'],
      slots: ['skill.ringIron', 'skill.leapSlam', null],
    })
    expect(withJobSkill(given)).toBe(given)
    // 칸이 없으면 가지기만 한다
    const full = structuredClone(old)
    full.skills = {
      owned: ['skill.anvilStance', 'skill.bellowsBreath', 'skill.ringIron'],
      slots: ['skill.anvilStance', 'skill.bellowsBreath', 'skill.ringIron'],
    }
    expect(withJobSkill(full).skills.slots).toEqual(full.skills.slots)
    expect(withJobSkill(full).skills.owned).toContain('skill.leapSlam')
  })

  test('새 회차는 직업의 첫 스킬을 Q칸에 들고 시작한다', () => {
    for (const job of JOB_IDS) {
      const save = createNewSave(1, job)
      expect(save.skills.slots).toEqual([JOB_SKILLS[job][0], null, null])
      expect(save.job).toBe(job === DEFAULT_JOB ? undefined : job)
      expect(encodeSave(save).repairs).toEqual([])
    }
  })

  test('다른 직업의 고유 스킬과 모르는 직업은 고친다', () => {
    const save = createNewSave(1, 'job.edge')
    save.skills = {
      owned: ['skill.edgeDash', 'skill.fireball'],
      slots: ['skill.fireball', 'skill.edgeDash', null],
    }
    const fixed = decodeSave(JSON.stringify(save))
    if (fixed.status !== 'ok') throw new Error('읽지 못했다')
    expect(fixed.save.skills).toEqual({
      owned: ['skill.edgeDash'],
      slots: [null, 'skill.edgeDash', null],
    })
    expect(fixed.repairs).toContain('skills.owned')
    const unknown = decodeSave(JSON.stringify({ ...createNewSave(1), job: 'job.none' }))
    expect(unknown).toMatchObject({ status: 'ok', repairs: ['job'] })
  })
})
