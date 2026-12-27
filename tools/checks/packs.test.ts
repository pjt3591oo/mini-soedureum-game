// 무리의 깨어남, 잠듦, 재생성, 레벨, 감지(01의 9.2·14.3·14.9절, 06의 9.4·10.6절). 시험용 월드에 무리를 골라 놓고 본다.
import { describe, expect, test } from 'vitest'
import { enemyHealth } from '../../src/data/balance.ts'
import { PACK } from '../../src/data/packs.ts'
import type { EliteId, EnemyId } from '../../src/shared/ids.ts'
import type { Command, DeepReadonly, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { claimSlots, respawnDue } from '../../src/sim/ai/wake.ts'
import type { SimContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { POOL_SIZES, type SimState } from '../../src/sim/state.ts'
import { generateWorld } from '../../src/sim/world/generate.ts'
import { createLandState } from '../../src/sim/world/land.ts'
import { chunkAt, type PackSpawn, SPAWNS_PER_CHUNK } from '../../src/sim/world/packs.ts'
import { levelsAt } from '../../src/sim/world/progress.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { runRoads } from '../bots/roadRun.ts'
import { createFullSizeFixture, createPackFixture, FIXTURE_TERRAINS } from './worldFixture.ts'

const base = generateWorld(createPackFixture(), { terrains: FIXTURE_TERRAINS })
const { size, start } = base.def
const steps = flood(base.blocked, size, start)

/** 넓게 열린 칸들. 무리와 플레이어를 이 위에 놓는다 */
const open: Vec2[] = []
for (let cell = 0; cell < steps.length; cell++) {
  if (steps[cell] === UNREACHED || base.clearance[cell] < 3) continue
  open.push({ x: (cell % size) + 0.5, z: Math.floor(cell / size) + 0.5 })
}
const apart = (a: Readonly<Vec2>, b: Readonly<Vec2>) => Math.hypot(a.x - b.x, a.z - b.z)
/** `from`에서 거리가 범위 안인 열린 칸 */
function spotAt(from: Vec2, least: number, most: number, also: (at: Vec2) => boolean = () => true) {
  const at = open.find((each) => {
    const away = apart(from, each)
    return away >= least && away <= most && also(each)
  })
  if (!at) throw new Error(`${least}~${most} m에 열린 칸이 없다`)
  return at
}

interface Lot {
  at: Vec2
  count?: number
  elite?: EliteId
  enemy?: EnemyId
  minWedges?: number
  fallback?: number
}

/** 같은 땅에 무리만 바꾸어 놓은 월드. `Land.spawns`의 차례는 넣은 차례다 */
function withPacks(lots: Lot[]): SimWorld {
  const spawnsByChunk: number[][] = base.spawnsByChunk.map(() => [])
  const spawns = lots.map((lot, index): PackSpawn => {
    const { at, count = 3, elite = null, enemy = 'enemy.shambler', minWedges = 0 } = lot
    const chunk = chunkAt(base.def, at)
    const id = chunk * SPAWNS_PER_CHUNK + spawnsByChunk[chunk].length
    spawnsByChunk[chunk].push(index)
    const cast = (n: number, kind: EnemyId) =>
      Array.from({ length: n }, (_, i) => ({
        ...{ enemy: kind, medium: 'water' as const, elite: i === 0 ? elite : null },
        ...{ x: at.x + (i % 4) * 0.8 - 1.2, z: at.z + Math.floor(i / 4) * 0.8 - 1.2 },
      }))
    return {
      ...base.land.spawns[0],
      ...{ id, chunk, x: at.x, z: at.z, region: 0, minWedges, members: cast(count, enemy) },
      fallback: lot.fallback ? cast(lot.fallback, 'enemy.lunger') : null,
    }
  })
  return { ...base, land: { ...base.land, spawns, spawnsByChunk } }
}

function play(world: SimWorld, from: Vec2) {
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 5, world },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const broken: string[] = []
  const events: SimEvent[] = []
  const run = (ticks: number, commands: Command[] = []) => {
    for (let i = 0; i < ticks; i++) {
      sim.step(i === 0 ? commands : [])
      const out = sim.drainEvents()
      events.push(...out)
      if (seen) broken.push(...invariants(seen, out))
    }
  }
  /** 시험에서만 상태를 고친다 */
  const state = () => seen as unknown as SimState
  const land = () => {
    const now = state().land
    if (!now) throw new Error('생성한 월드가 아니다')
    return now
  }
  const foes = (pack: number) =>
    state().enemies.items.filter((_, slot) => land().owners[slot].pack === pack)
  run(1, [goTo(from)])
  return { ...recorded, run, state, land, foes, broken, events }
}
const goTo = ({ x, z }: Vec2): Command => ({ type: 'debug', op: 'teleport', x, z })
/** 무리가 쓸 칸을 이만큼만 남긴다 */
const leaveRoom = (it: ReturnType<typeof play>, room: number) => {
  it.land().reserved = POOL_SIZES.enemies - room
}
const KILL: Command = { type: 'debug', op: 'kill' }

/** 시작점과, 거기에서 3×3을 벗어날 만큼 먼 곳 */
const here = start
const reach = (at: Vec2) => [Math.floor(at.x / 64), Math.floor(at.z / 64)]
const [hereI, hereJ] = reach(here)
const outside = (chunk: Vec2) => {
  const [i, j] = reach(chunk)
  return Math.max(Math.abs(i - hereI), Math.abs(j - hereJ)) > 2
}
const far = spotAt(here, 130, 400, outside)

describe('깨어남과 잠듦', () => {
  test('40 m 안에서만 깨어나고, 60 m를 넘어야 잠들며, 다시 깨면 생명이 가득하고 죽은 적은 빠진다', () => {
    const lot = spotAt(here, 38.5, 39.5)
    const it = play(withPacks([{ at: lot }]), here)
    expect(it.foes(0)).toHaveLength(3)
    // 정한 거리의 바로 안과 밖
    const outer = play(withPacks([{ at: spotAt(here, 40.05, 41.5) }]), here)
    outer.run(60)
    expect(outer.foes(0)).toHaveLength(0)

    it.foes(0)[0].health = 1
    const between = spotAt(lot, 58, 59.8)
    it.run(200, [goTo(between)])
    expect(it.foes(0)).toHaveLength(3)
    const beyond = spotAt(lot, 60.3, 62)
    it.run(200, [goTo(beyond)])
    expect(it.foes(0)).toHaveLength(0)
    expect(it.land().packs[0]).toMatchObject({ awake: false, dead: 0 })
    // 60 m 밖에서 돌아와도 40 m까지는 자고 있다
    it.run(60, [goTo(spotAt(lot, 41, 58))])
    expect(it.foes(0)).toHaveLength(0)
    it.land().packs[0].dead = 0b010
    it.run(1, [goTo(here)])
    expect(it.foes(0)).toHaveLength(2)
    for (const { health, healthMax } of it.foes(0)) expect(health).toBe(healthMax)
    expect(it.broken).toEqual([])
  })

  test('감지 중이면 60 m를 넘어도 잠들지 않고, 돌아가기 시작한 뒤에 잠든다', () => {
    const lot = spotAt(here, 20, 30)
    const it = play(withPacks([{ at: lot }]), here)
    for (const enemy of it.foes(0)) enemy.aware = true
    it.run(1, [goTo(spotAt(lot, 70, 90))])
    expect(it.foes(0)).toHaveLength(3)
    it.run(300)
    expect(it.foes(0)).toHaveLength(0)
    expect(it.broken).toEqual([])
  })

  test('칸이 모자라면 가까운 무리부터 통째로 받고, 모자란 무리는 쪼개지 않고 기다린다', () => {
    const at = [38, 30, 22, 34].map((away) => spotAt(here, away - 0.8, away + 0.8))
    const it = play(withPacks(at.map((each) => ({ at: each, count: 14 }))), far)
    leaveRoom(it, 40)
    it.run(1, [goTo(here)])
    // 가까운 둘(28칸)만 들어간다. 먼 둘은 14칸이 빌 때까지 기다린다
    expect([0, 1, 2, 3].map((pack) => it.foes(pack).length)).toEqual([0, 14, 14, 0])
    it.run(30)
    expect(it.foes(3)).toHaveLength(0)
    it.foes(2)[0].health = 1
    it.run(1, [KILL])
    it.run(2)
    // 죽어 빈 칸을 가까운 34 m의 무리가 먼저 받는다
    expect(it.foes(3)).toHaveLength(14)
    expect(it.foes(0)).toHaveLength(14)
    expect(it.broken).toEqual([])
  })

  test('먼저 온 큰 무리가 막히면 더 먼 작은 무리도 앞지르지 못한다', () => {
    const at = [20, 26, 32].map((away) => spotAt(here, away - 0.8, away + 0.8))
    const lots = [
      { at: at[0], count: 30 },
      { at: at[1], count: 14 },
      { at: at[2], count: 3 },
    ]
    const it = play(withPacks(lots), far)
    leaveRoom(it, 40)
    it.run(1, [goTo(here)])
    it.run(30)
    expect([0, 1, 2].map((pack) => it.foes(pack).length)).toEqual([30, 0, 0])
  })

  test('파도가 칸을 맡아 두면 무리는 그만큼을 남기고 깨어난다', () => {
    const at = [20, 32].map((away) => spotAt(here, away - 0.8, away + 0.8))
    const it = play(withPacks(at.map((each) => ({ at: each, count: 14 }))), far)
    const ctx = { state: it.state() } as unknown as SimContext
    expect(claimSlots(ctx, POOL_SIZES.enemies + 1)).toBe(false)
    leaveRoom(it, 20)
    it.run(10, [goTo(here)])
    expect([0, 1].map((pack) => it.foes(pack).length)).toEqual([14, 0])
    // 빈 칸이 넉넉해 20칸은 바로 받고, 맡아 둔 것이 풀린다
    expect(claimSlots(ctx, 20)).toBe(true)
    expect(it.land().reserved).toBe(0)
    it.run(1)
    expect(it.foes(1)).toHaveLength(14)
  })
})

describe('재생성', () => {
  const lot = spotAt(here, 20, 30)
  /** 하나를 쓰러뜨리고 그 틱을 돌려준다 */
  function fell(it: ReturnType<typeof play>): number {
    it.foes(0)[0].health = 0
    it.foes(0)[0].aware = false
    it.run(3)
    expect(it.foes(0)).toHaveLength(2)
    return it.land().packs[0].diedAt
  }

  test('마지막 처치에서 3분이 차는 틱에 모두 다시 생긴다. 멀리 가지 않아도 된다', () => {
    const it = play(withPacks([{ at: lot }]), here)
    const at = fell(it)
    it.run(1, [goTo(spotAt(lot, 41, 50))])
    it.run(30)
    it.state().tick = at + PACK.respawnTicks - 2
    it.run(1)
    const early = it.land().packs[0].dead
    it.run(1)
    expect([early !== 0, it.land().packs[0].dead]).toEqual([true, 0])
    it.run(1, [goTo(here)])
    expect(it.foes(0)).toHaveLength(3)
    expect(it.land().packs[0].diedAt).toBe(-1)
    expect(it.broken).toEqual([])
  })

  test('생성점 가까이 서 있으면 다시 생기지 않고, 30 m를 벗어나면 곧 생긴다', () => {
    const near = spotAt(here, 10, 14)
    const it = play(withPacks([{ at: near }]), here)
    it.run(1, [KILL])
    it.run(2)
    it.state().tick += PACK.respawnTicks * 2
    it.run(30)
    expect(it.foes(0)).toHaveLength(0)
    it.run(3, [goTo(spotAt(near, 31, 38))])
    expect(it.foes(0)).toHaveLength(3)
    // 여러 번 되풀이한다
    it.run(1, [KILL])
    it.run(2)
    it.state().tick += PACK.respawnTicks
    it.run(3)
    expect(it.foes(0)).toHaveLength(3)
    expect(it.broken).toEqual([])
  })

  test('무리와 싸우는 중이거나 도편수와 싸우는 동안에는 미룬다', () => {
    const it = play(withPacks([{ at: lot }]), here)
    fell(it)
    for (const enemy of it.foes(0)) enemy.aware = true
    it.state().tick += PACK.respawnTicks
    it.run(1)
    expect(it.land().packs[0].dead).not.toBe(0)
    it.state().boss = { fighting: true } as unknown as NonNullable<SimState['boss']>
    const ctx = { state: it.state() } as unknown as SimContext
    it.state().player.x += 500
    for (const enemy of it.foes(0)) enemy.aware = false
    if (!base.land) throw new Error('생성한 월드가 아니다')
    respawnDue(ctx, base.land, it.land())
    expect(it.land().packs[0].dead).not.toBe(0)
  })

  /** 걷지 않고 시계만 앞으로 돌린다 */
  function skip(it: ReturnType<typeof play>) {
    it.run(4, [goTo(far)])
    it.state().tick += PACK.respawnTicks
    it.run(1)
    it.run(1, [goTo(here)])
  }

  test('처치한 정예는 번호가 남고, 다음에는 같은 원형의 일반 적으로 나온다', () => {
    const world = withPacks([{ at: lot, elite: 'elite.echoing' }])
    const id = world.land?.spawns[0].id
    const it = play(world, here)
    const [elite, common] = it.foes(0)
    expect(elite.elite).toBe('elite.echoing')
    // 03의 5.1절: 정예의 생명은 같은 레벨 일반의 2.5배
    expect(elite.healthMax / enemyHealth(1, elite.level)).toBeCloseTo(2.5, 9)
    expect(common.healthMax / enemyHealth(1, common.level)).toBeCloseTo(1, 9)
    it.run(1, [KILL])
    it.run(2)
    expect(it.land().deadElites).toEqual([id])
    skip(it)
    expect(it.foes(0)).toHaveLength(3)
    expect(it.foes(0).every((each) => each.elite === null)).toBe(true)
    // 일반이 된 적을 또 죽여도 한 번만 남는다
    it.run(1, [KILL])
    it.run(2)
    expect(it.land().deadElites).toEqual([id])
  })

  test('살려 둔 정예는 자고 깨어도 정예다. 처치한 덩이쇠는 비틀쇠가 된다', () => {
    const alive = play(withPacks([{ at: lot, elite: 'elite.echoing' }]), here)
    skip(alive)
    expect(alive.foes(0)[0].elite).toBe('elite.echoing')
    const lump = withPacks([{ at: lot, count: 1, elite: 'elite.plated', enemy: 'enemy.lump' }])
    const it = play(lump, here)
    expect(it.foes(0).map(({ id, plates }) => [id, plates])).toEqual([['enemy.lump', 4]])
    it.run(1, [KILL])
    it.run(2)
    expect(it.land().deadElites).toEqual([lump.land?.spawns[0].id])
    skip(it)
    expect(it.foes(0).map(({ id, elite }) => [id, elite])).toEqual([['enemy.shambler', null]])
  })

  test('수복한 구역은 두 배 걸리지만 모두 다시 생긴다', () => {
    const district = base.districtAt(here.x, here.z)
    const bell = base.def.districts.find(({ id }) => id === district)?.bell
    if (!bell) throw new Error('시작점에 구역이 없다')
    const same = ({ x, z }: Vec2) => base.districtAt(x, z) === district
    const at = [18, 24, 30, 36].map((r) => spotAt(here, r - 1.5, r + 1.5, same))
    const it = play(withPacks(at.map((each) => ({ at: each }))), here)
    const counts = () => [0, 1, 2, 3].map((pack) => it.foes(pack).length)
    it.run(2, [{ type: 'debug', op: 'ring', bell }])
    it.run(1, [KILL])
    it.run(2)
    skip(it)
    expect(counts()).toEqual([0, 0, 0, 0])
    skip(it)
    expect(counts()).toEqual([3, 3, 3, 3])
    expect(it.broken).toEqual([])
  })

  test('큰 무리는 쐐기를 박기 전에 섞인 무리로 나오고, 박아도 재생성할 때까지 그대로다', () => {
    const it = play(withPacks([{ at: lot, count: 14, minWedges: 1, fallback: 4 }]), here)
    expect(it.foes(0).map(({ id }) => id)).toEqual(Array(4).fill('enemy.lunger'))
    it.run(4, [{ type: 'debug', op: 'soot', stage: 2 }, goTo(far)])
    it.run(1, [goTo(here)])
    expect(it.foes(0)).toHaveLength(4)
    skip(it)
    expect(it.foes(0)).toHaveLength(14)
    expect(it.broken).toEqual([])
  })

  test('죽었다 일어나도 죽은 적은 돌아오지 않는다', () => {
    const it = play(withPacks([{ at: lot }]), here)
    it.run(1, [KILL])
    it.run(2)
    it.state().player.motion = 'dead'
    it.sim.applyPaused([{ type: 'revive' }])
    it.run(5)
    expect(it.foes(0)).toHaveLength(0)
    expect(it.land().packs[0]).toMatchObject({ awake: false, dead: 0b111 })
  })
})

describe('레벨과 감지', () => {
  const lot = spotAt(here, 20, 30)

  test('지역의 고정 레벨이 먼저고, 나머지는 꺾은 도편수와 플레이어의 레벨을 따른다(01의 14.3절)', () => {
    const layout = base.def
    const pond = layout.regions.findIndex(({ level }) => level)
    const wild = layout.regions.findIndex(({ level }) => !level)
    const out = { ...spotAt(here, 0, 400, (at) => apart(at, layout.courtyard?.center ?? at) > 60) }
    const at = (region: number, slain: number, player: number) =>
      levelsAt(layout, { ...out, region }, slain, player)
    expect(at(pond, 3, 12)).toEqual({ common: [1, 2], elite: 2 })
    expect(at(wild, 0, 1)).toMatchObject({ common: [3, 4], elite: 4 })
    expect(at(wild, 2, 12)).toMatchObject({ common: [9, 10], elite: 10 })
    const court = { ...(layout.courtyard?.center ?? out), region: wild }
    expect(levelsAt(layout, court, 0, 1)).toEqual({ common: [9, 11], elite: 10 })
  })

  test('나와 있는 동안은 레벨이 그대로고, 다시 깨어날 때 새로 계산한다', () => {
    const wild = base.def.regions.findIndex(({ level }) => !level)
    const world = withPacks([{ at: lot, elite: 'elite.chilling' }])
    for (const each of world.land?.spawns ?? []) each.region = wild
    const it = play(world, here)
    const before = it.foes(0).map(({ level }) => level)
    expect(before[0]).toBe(4)
    // 03의 부록 표에서 레벨 4의 정예 비틀쇠는 132다
    expect(Math.abs(it.foes(0)[0].healthMax - 132)).toBeLessThan(1)
    for (const level of before) expect([3, 4]).toContain(level)
    const slay: Command = { type: 'debug', op: 'slay', foreman: 'boss.charMother' }
    it.run(20, [slay])
    expect(it.foes(0).map(({ level }) => level)).toEqual(before)
    it.run(4, [goTo(far)])
    it.run(1, [goTo(here)])
    expect(it.foes(0)[0].level).toBe(6)
  })

  test('하나가 맞으면 무리 전체가 감지하고, 다른 무리는 모른다', () => {
    const other = spotAt(here, 30, 38, (at) => apart(at, lot) > 15)
    const it = play(withPacks([{ at: lot, count: 7 }, { at: other }]), here)
    it.run(30)
    expect(it.foes(0).some(({ aware }) => aware)).toBe(false)
    it.foes(0)[6].aware = true
    it.run(3)
    expect(it.foes(0).every(({ aware }) => aware)).toBe(true)
    expect(it.foes(1).some(({ aware }) => aware)).toBe(false)
  })

  test('감지하지 않은 적은 생성점 둘레를 떠나지 않는다', () => {
    const it = play(withPacks([{ at: lot }]), here)
    for (let i = 0; i < 40; i++) {
      it.run(30)
      for (const { x, z, homeX, homeZ } of it.foes(0)) {
        expect(Math.hypot(x - homeX, z - homeZ)).toBeLessThan(2.5)
      }
    }
  })
})

test('저장에서 온 진행은 ID 순으로 들어간다', () => {
  const now = createLandState(base.land, 40, {
    ...{ slain: ['boss.greatBellows', 'boss.charMother'], holding: false, coldGateOpen: true },
    deadElites: [900, 12, 300],
  })
  expect(now.deadElites).toEqual([12, 300, 900])
  expect(now.beaten).toEqual(['boss.charMother', 'boss.greatBellows'])
})

describe('청크 경계', () => {
  test('경계를 틱마다 오가도 무리는 깨어나거나 잠들기를 되풀이하지 않는다', () => {
    const world = { ...base }
    const line = Math.floor(here.x / 64 + 0.5) * 64
    const left = spotAt(here, 0, 200, ({ x }) => x > line - 1.2 && x < line)
    const right = spotAt(left, 0, 6, ({ x }) => x > line && x < line + 1.2)
    const it = play(world, left)
    it.run(30)
    const woke = it.land().packs.map(({ awake }) => awake)
    let changes = 0
    let chunks = 0
    let last = it.land().chunk
    for (let i = 0; i < 600; i++) {
      it.run(1, [goTo(i % 2 ? left : right)])
      if (it.land().chunk !== last) chunks += 1
      last = it.land().chunk
      it.land().packs.forEach(({ awake }, pack) => {
        if (awake !== woke[pack]) changes += 1
        woke[pack] = awake
      })
    }
    expect(chunks).toBe(600)
    // 1 m 남짓 다른 두 자리에서 40 m 선에 걸친 무리가 처음 한 번 깨어나는 것까지다
    expect(changes).toBeLessThanOrEqual(3)
    expect(it.broken).toEqual([])
  })
})

describe('길을 따라 걷고 싸우는 긴 실행', () => {
  const big = generateWorld(createFullSizeFixture(), { terrains: FIXTURE_TERRAINS })
  // 15분은 54,000틱이다. 시드를 늘려 볼 때는 `node tools/bots/roads.ts`를 쓴다
  test.each([
    ['320 m', base, 11, false],
    ['320 m', base, 12, true],
    ['1,024 m', big, 13, true],
  ] as const)(
    '%s: 54,000틱 동안 불변식이 서고 재생이 같다',
    (_, world, seed, sturdy) => {
      const run = runRoads({ world, seed, ticks: 54_000, sturdy })
      expect(run.problems).toEqual([])
      expect(run.walked).toBeGreaterThan(2_000)
      expect(run.wakes).toBeGreaterThan(20)
      expect(run.kills).toBeGreaterThan(30)
      expect(run.mostAwake).toBeLessThanOrEqual(40)
      if (run.respawns > 0) expect(run.soonest).toBeGreaterThanOrEqual(PACK.respawnTicks)
      const again = playReplay(JSON.parse(JSON.stringify(run.replay)), world)
      expect(again.intervalHashes).toEqual(run.intervalHashes)
      expect(again.finalHash).toBe(run.finalHash)
    },
    120_000,
  )
})
