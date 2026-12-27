// 생성한 월드 위의 이동(06의 9.2~9.3, 10.1~10.2, 18.3절). 시험용 월드에서 막힌 땅, 문, 둑, 높이, 귀환을 본다.
import { describe, expect, test } from 'vitest'
import { PLAYER_RADIUS, PLAYER_SPEED } from '../../src/data/player.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import { terrainY } from '../../src/render/build/terrainMesh.ts'
import { HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import { createRng, nextFloat, nextInt } from '../../src/shared/rng.ts'
import type { Command, DeepReadonly, MoveDir, Vec2 } from '../../src/shared/types.ts'
import { createInvariants, groundDepth } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import type { SimState } from '../../src/sim/state.ts'
import { canGo, distanceToCollider, moveBody, placeBody } from '../../src/sim/world/collide.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { BLOCK, GROUND } from '../../src/sim/world/ground.ts'
import { type BankSpot, createLandState, openWorld, probeBank } from '../../src/sim/world/land.ts'
import { chunksAround } from '../../src/sim/world/packs.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import { shoreDistance } from '../../src/sim/world/shore.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { createFixture, FIXTURE_TERRAINS } from './worldFixture.ts'

const world = generateWorld(createFixture() as WorldLayout, { terrains: FIXTURE_TERRAINS })
const { land, blocked, clearance } = world
const { size, start } = world.def
const now = createLandState(land, 40)
// 식은 쇠문을 열어 동쪽의 수렁까지 닿게 한다. 나머지 문과 둑은 닫혀 있다
now.gates['gate.testCold'] = true
const live = openWorld(world, now)
const cellAt = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * size + Math.floor(x)

/** 시작점에서 걸어 닿는 칸까지의 걸음 */
const closed = blocked.map((_, cell) =>
  live.walk.clearanceAt((cell % size) + 0.5, Math.floor(cell / size) + 0.5) === 0 ? 1 : 0,
)
const steps = flood(blocked, size, start, closed)
const reached = Array.from(steps.keys()).filter((cell) => steps[cell] !== UNREACHED)

/** 한 틱에 가는 거리(m)와 몸의 반경. 걷기, 구르기, 돌진과 넉백 */
const WAYS = [
  ['걷기', 0.1, PLAYER_RADIUS],
  ['구르기', 0.3, PLAYER_RADIUS],
  ['적의 걸음', 0.06, 0.5],
  ['돌진과 넉백', 7 / 12, 0.5],
] as const

const near: number[] = []
/** 충돌체에 묻힌 깊이. 가장 가까운 것의 값이다 */
const intoWall = (at: Vec2, radius: number) => {
  live.queryColliders(at.x, at.z, radius, near)
  return Math.max(0, ...near.map((each) => radius - distanceToCollider(at, live.colliders[each])))
}

describe('막힌 땅', () => {
  const kinds = [
    ['월드의 가장자리', BLOCK.edge],
    ['급경사와 절벽', BLOCK.slope],
    ['물과 막힌 바닥', BLOCK.ground],
    ['담장 띠', BLOCK.barrier],
    ['구조물', BLOCK.solid],
  ] as const

  test.each(kinds)('%s: 사방에서 어떻게 밀어도 들어가거나 갇히지 않는다', (_, bit) => {
    const rng = createRng(bit)
    // 이 까닭으로 막힌 칸에 바로 붙은, 닿을 수 있는 칸
    const beside = reached.filter((cell) =>
      [1, -1, size, -size].some((by) => (blocked[cell + by] & bit) !== 0),
    )
    expect(beside.length).toBeGreaterThan(20)
    let deepest = 0
    let trapped = 0
    for (let n = 0; n < 1_200; n++) {
      const cell = beside[nextInt(rng, beside.length)]
      const [, step, radius] = WAYS[n % WAYS.length]
      const body = {
        x: (cell % size) + nextFloat(rng),
        z: Math.floor(cell / size) + nextFloat(rng),
      }
      placeBody(live, body, radius)
      let angle = nextFloat(rng) * 2 * Math.PI
      for (let tick = 0; tick < 90; tick++) {
        if (tick % 30 === 29) angle += (nextFloat(rng) - 0.5) * 3
        moveBody(live, body, Math.cos(angle) * step, Math.sin(angle) * step, radius)
        deepest = Math.max(deepest, groundDepth(land, body.x, body.z))
        if (radius === PLAYER_RADIUS) expect(intoWall(body, radius)).toBeLessThan(0.02)
        else expect(intoWall(body, radius)).toBeLessThan(radius / 2)
      }
      // 어느 쪽으로든 다시 나올 수 있다
      const from = { ...body }
      const free = Array.from({ length: 16 }, (__, k) => (k * Math.PI) / 8).some((turn) => {
        const out = { ...from }
        for (let k = 0; k < 20; k++) {
          moveBody(live, out, Math.cos(turn) * 0.1, Math.sin(turn) * 0.1, radius)
        }
        return Math.hypot(out.x - from.x, out.z - from.z) > 0.9
      })
      if (!free) trapped += 1
    }
    expect(deepest).toBeLessThanOrEqual(0.25)
    expect(trapped).toBe(0)
  })

  test('밀고 난 자리에서 격자의 길을 따라 시작점 쪽으로 돌아온다', () => {
    const rng = createRng(77)
    const edgy = reached.filter((cell) => clearance[cell] === 1 && steps[cell] > 60)
    const lost: string[] = []
    for (let n = 0; n < 400; n++) {
      const cell = edgy[nextInt(rng, edgy.length)]
      const radius = n % 2 ? 0.5 : PLAYER_RADIUS
      const body = { x: (cell % size) + 0.5, z: Math.floor(cell / size) + 0.5 }
      placeBody(live, body, radius)
      const angle = nextFloat(rng) * 2 * Math.PI
      for (let k = 0; k < 40; k++) {
        moveBody(live, body, Math.cos(angle) * 0.3, Math.sin(angle) * 0.3, radius)
      }
      // 둘레에서 곧장 갈 수 있는 칸 가운데 시작점에 가장 가까운 것을 따라간다
      let least = Number.POSITIVE_INFINITY
      const first = lowest(body)
      for (let k = 0; k < 900 && least > first - 40; k++) {
        const target = towards(body)
        if (!target) break
        const away = Math.hypot(target.x - body.x, target.z - body.z)
        const step = Math.min(0.1, away)
        moveBody(
          live,
          body,
          ((target.x - body.x) / away) * step,
          ((target.z - body.z) / away) * step,
          radius,
        )
        least = Math.min(least, lowest(body))
      }
      if (least > first - 40)
        lost.push(`${body.x.toFixed(2)}, ${body.z.toFixed(2)} (${first}→${least})`)
    }
    expect(lost).toEqual([])
  })

  /** 선 칸이 막혔으면 둘레의 가장 작은 걸음 수 */
  function lowest(at: Vec2): number {
    const here = steps[cellAt(at)]
    if (here !== UNREACHED) return here
    const target = towards(at)
    return target ? steps[cellAt(target)] : Number.POSITIVE_INFINITY
  }
  function towards({ x, z }: Vec2): Vec2 | null {
    let least = Number.POSITIVE_INFINITY
    let best: Vec2 | null = null
    for (let dj = -2; dj <= 2; dj++) {
      for (let di = -2; di <= 2; di++) {
        const to = { x: Math.floor(x) + di + 0.5, z: Math.floor(z) + dj + 0.5 }
        const count = steps[cellAt(to)]
        if (count === UNREACHED || count >= least) continue
        if (!canGo(live, x, z, to.x - x, to.z - z, 0.25, true)) continue
        least = count
        best = to
      }
    }
    return best
  }

  test('닿는 칸의 가운데는 경계에서 떨어져 있고 막힌 칸의 가운데는 경계 안이다', () => {
    for (let cell = 0; cell < blocked.length; cell++) {
      if (clearance[cell] > 2) continue
      const gap = shoreDistance(land, (cell % size) + 0.5, Math.floor(cell / size) + 0.5)
      if ((blocked[cell] & GROUND) !== 0) expect(gap).toBeLessThan(0)
      else expect(gap).toBeGreaterThan(0)
    }
  })
})

/** 무리가 없는 같은 월드. 세워 둔 적 하나만 볼 때 쓴다 */
const withoutPacks = (on: GeneratedWorld): SimWorld => ({
  ...on,
  land: { ...on.land, spawns: [], spawnsByChunk: on.spawnsByChunk.map(() => []) },
})
const still = withoutPacks(world)

/** 상태를 함께 보는 sim. 걸음마다 불변식을 본다 */
function play(runSeed = 1, on: SimWorld = still) {
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed, world: on },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(on)
  const broken: string[] = []
  const run = (ticks: number, commands: Command[] = []) => {
    for (let i = 0; i < ticks; i++) {
      sim.step(i === 0 ? commands : [])
      if (seen) broken.push(...invariants(seen, sim.drainEvents()))
    }
  }
  const state = () => {
    if (!seen) throw new Error('상태를 받지 못했다')
    return seen as DeepReadonly<SimState>
  }
  return { ...recorded, run, state, broken, player: sim.view.player }
}
const teleport = (x: number, z: number): Command => ({ type: 'debug', op: 'teleport', x, z })
const walk = (dir: MoveDir): Command => ({ type: 'move', dir })
const soot = (stage: 0 | 1 | 2 | 3): Command => ({ type: 'debug', op: 'soot', stage })
/** 화면에서 고른 방향이 월드의 (x, z) 쪽에 가장 가까운 것 */
function dirTo(x: number, z: number): MoveDir {
  let best: MoveDir = 0
  let most = 0
  for (let dir = 1; dir <= 8; dir++) {
    const { run, player } = play()
    const [fromX, fromZ] = [player.x, player.z]
    run(5, [walk(dir as MoveDir)])
    const along = (player.x - fromX) * x + (player.z - fromZ) * z
    if (along > most) [best, most] = [dir as MoveDir, along]
  }
  return best
}
const EAST = dirTo(1, 0)

describe('문', () => {
  const gate = world.def.gates[0]

  test('닫힌 문은 막고, 열면 충돌체와 막힌 칸이 함께 빠지며, 닫으면 돌아온다', () => {
    const { run, state, broken, player, sim } = play()
    run(1, [teleport(gate.at.x - 6, gate.at.z)])
    run(120, [walk(EAST)])
    expect(player.x).toBeLessThan(gate.at.x)
    const view = openWorld(world, state().land)
    expect(view.walk.clearanceAt(gate.at.x, gate.at.z)).toBe(0)
    expect(view.queryColliders(gate.at.x, gate.at.z, 0.1, near)).toBe(1)
    expect(sim.view.world.gates[gate.id]).toBe(false)

    run(1, [{ type: 'debug', op: 'gate', id: gate.id, open: true }])
    expect(view.walk.clearanceAt(gate.at.x, gate.at.z)).toBeGreaterThan(0)
    expect(view.queryColliders(gate.at.x, gate.at.z, 0.1, near)).toBe(0)
    expect(sim.view.world.gates[gate.id]).toBe(true)
    run(120)
    expect(player.x).toBeGreaterThan(gate.at.x + 3)

    run(1, [{ type: 'debug', op: 'gate', id: gate.id, open: false }])
    expect(view.walk.clearanceAt(gate.at.x, gate.at.z)).toBe(0)
    expect(broken).toEqual([])
  })

  test('닫힌 문 너머의 적은 문이 열린 뒤에야 온다', () => {
    const { run, state, broken, player } = play()
    run(1, [teleport(gate.at.x - 4, gate.at.z)])
    run(1, [{ type: 'debug', op: 'heat', value: 900 }])
    run(1, [
      { type: 'debug', op: 'spawn', enemy: 'enemy.shambler', x: gate.at.x + 5, z: gate.at.z },
    ])
    const enemy = state().enemies.items.find(({ alive }) => alive)
    if (!enemy) throw new Error('적이 없다')
    run(400)
    expect(enemy.aware).toBe(true)
    expect(enemy.x).toBeGreaterThan(gate.at.x)
    run(1, [{ type: 'debug', op: 'gate', id: gate.id, open: true }])
    run(300)
    expect(Math.hypot(enemy.x - player.x, enemy.z - player.z)).toBeLessThan(4)
    expect(broken).toEqual([])
  })

  test('문이 몸 위로 닫혀도 밖으로 나온다', () => {
    const { run, broken, player } = play()
    run(1, [{ type: 'debug', op: 'gate', id: gate.id, open: true }, teleport(gate.at.x, gate.at.z)])
    expect(Math.abs(player.x - gate.at.x)).toBeLessThan(0.1)
    run(30, [{ type: 'debug', op: 'gate', id: gate.id, open: false }])
    expect(Math.abs(player.x - gate.at.x)).toBeGreaterThan(PLAYER_RADIUS)
    expect(broken).toEqual([])
  })
})

describe('그을음 둑', () => {
  // 서쪽 숲의 둑을 빈 들로 옮기고 변이 동서남북을 보게 돌린 팔각형. 안쪽 반지름이 14·cos(22.5°) = 12.93 m다
  const center = { x: 90, z: 88 }
  const layout = createFixture()
  layout.banks[0].polygon = Array.from({ length: 8 }, (_, k) => ({
    x: center.x + 14 * Math.cos(((k + 0.5) * Math.PI) / 4),
    z: center.z + 14 * Math.sin(((k + 0.5) * Math.PI) / 4),
  }))
  const banked = withoutPacks(generateWorld(layout as WorldLayout, { terrains: FIXTURE_TERRAINS }))
  const west = center.x - 14 * Math.cos(Math.PI / 8)

  test('들어갈수록 느려져 6 m를 넘지 못하고, 나올 때는 느려지지 않는다', () => {
    const { run, state, broken, player } = play(1, banked)
    run(1, [teleport(west - 1, center.z)])
    expect(state().player.bankDepth).toBe(0)
    run(14, [walk(EAST)])
    const speedAt: [number, number][] = []
    for (let i = 0; i < 1_200; i++) {
      const { x } = player
      const depth = player.x - west
      run(1)
      if (i > 0) speedAt.push([depth, player.x - x])
    }
    for (const [depth, speed] of speedAt) {
      expect(speed).toBeCloseTo((PLAYER_SPEED / 60) * (1 - Math.min(Math.max(depth, 0) / 6, 1)), 6)
    }
    expect(player.x - west).toBeGreaterThan(5.5)
    expect(player.x - west).toBeLessThanOrEqual(6 + 1e-9)
    const { x } = player
    run(10, [walk((((EAST + 3) % 8) + 1) as MoveDir)])
    expect(x - player.x).toBeCloseTo(PLAYER_SPEED / 6, 6)
    expect(broken).toEqual([])
  })

  test('굴러도 6 m에서 멈춘다', () => {
    const { run, broken, player } = play(1, banked)
    run(1, [teleport(west - 0.5, center.z), walk(EAST)])
    for (let i = 0; i < 30; i++) run(40, [{ type: 'roll' }])
    expect(player.x - west).toBeGreaterThan(4)
    expect(player.x - west).toBeLessThanOrEqual(6 + 1e-9)
    expect(broken).toEqual([])
  })

  test('안에서는 초당 열기 20이 식고 빛 반경이 절반이다. 걷힌 둑은 아무 일도 하지 않는다', () => {
    const inside = teleport(west + 3, center.z)
    const shut = play(1, banked)
    shut.run(1, [inside])
    shut.run(1, [{ type: 'debug', op: 'heat', value: 900 }])
    const heat = shut.player.heat
    shut.run(60)
    expect(heat - shut.player.heat).toBe(200)
    expect(shut.player.lightRadius).toBeCloseTo((6 + 0.005 * shut.player.heat) / 2, 9)
    shut.run(300)
    expect(shut.player.heat).toBe(0)
    expect(shut.broken).toEqual([])

    const open = play(1, banked)
    open.run(1, [soot(2), inside])
    expect(open.sim.view.world.banks['bank.charWood']).toBe(true)
    open.run(1, [{ type: 'debug', op: 'heat', value: 900 }])
    const before = { x: open.player.x, heat: open.player.heat }
    open.run(60, [walk(EAST)])
    expect(open.player.x - before.x).toBeCloseTo(PLAYER_SPEED, 6)
    expect(open.player.lightRadius).toBeCloseTo(6 + 0.005 * open.player.heat, 9)
    // 걷힌 둑에서는 시간 감쇠만 남는다
    expect(before.heat - open.player.heat).toBe(60)
    expect(open.broken).toEqual([])
  })

  test('적의 길찾기는 깊이 0부터 막힌 것으로 본다', () => {
    const { run, state, broken } = play(1, banked)
    run(1, [teleport(west + 3, center.z)])
    run(1, [{ type: 'debug', op: 'heat', value: 600 }])
    run(1, [{ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', x: west - 4, z: center.z }])
    const enemy = state().enemies.items.find(({ alive }) => alive)
    if (!enemy) throw new Error('적이 없다')
    const spot: BankSpot = { depth: 0, inX: 0, inZ: 0 }
    const { land } = openWorld(banked, state().land)
    if (!land) throw new Error('땅이 없다')
    let deepest = 0
    for (let i = 0; i < 600; i++) {
      run(1)
      deepest = Math.max(deepest, probeBank(land, enemy.x, enemy.z, spot))
    }
    expect(enemy.aware).toBe(true)
    expect(deepest).toBeLessThan(0.6)
    expect(broken).toEqual([])
  })
})

describe('높이', () => {
  test('지형 메시의 삼각형과 같다', () => {
    const corner = (i: number, j: number) => world.heights[j * (size + 1) + i]
    const rng = createRng(3)
    for (let n = 0; n < 20_000; n++) {
      const [x, z] = [nextFloat(rng) * (size - 1), nextFloat(rng) * (size - 1)]
      expect(world.heightAt(x, z)).toBeCloseTo(terrainY(corner, x, z), 9)
    }
  })

  test('순간 이동한 틱에는 높이도 보간하지 않는다', () => {
    const { run, player } = play()
    run(1, [teleport(160, 80)])
    expect(player.y).toBe(world.heightAt(player.x, player.z))
    expect(player.py).toBe(player.y)
  })
})

describe('귀환', () => {
  test('막혀서 90틱 동안 나아가지 못한 적은 화면 밖에서 나타난 자리로 옮긴다', () => {
    const { run, state } = play()
    // 시작점에서 먼 닿는 칸에 두고, 집을 물 건너로 정해 걸리게 한다
    run(1, [{ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', x: 76, z: 266 }])
    run(1, [teleport(220, 266)])
    const enemy = state().enemies.items.find(
      ({ alive }) => alive,
    ) as SimState['enemies']['items'][0]
    enemy.homeX = 100
    enemy.homeZ = 266
    enemy.mode = 'return'
    enemy.aware = false
    // 닫힌 문이 길을 막는다
    run(240)
    expect(enemy.x).toBeLessThan(84)
    run(400)
    expect(Math.hypot(enemy.x - 100, enemy.z - 266)).toBeLessThan(2.5)
    expect(enemy.mode).toBe('idle')
    expect(enemy.health).toBe(enemy.healthMax)
  })
})

describe('검사기는 땅에 어긋난 상태를 잡는다', () => {
  const water = blocked.findIndex((bits, cell) => bits === BLOCK.ground && steps[cell - 2] >= 0)
  test.each<[string, RegExp, (state: SimState) => void]>([
    [
      '막힌 땅 속의 플레이어',
      /막힌 땅에/,
      ({ player }) => {
        player.x = (water % size) + 0.9
        player.z = Math.floor(water / size) + 0.5
      },
    ],
    [
      '너무 깊은 둑',
      /닫힌 둑에/,
      ({ player }) => {
        player.x = 44
        player.z = 78
      },
    ],
    ['땅과 다른 높이', /높이/, ({ player }) => (player.y += 0.1)],
    ['적지 않은 둑의 깊이', /둑의 깊이/, ({ player }) => (player.bankDepth = 1)],
  ])('%s', (_, message, spoil) => {
    const { run, state } = play()
    run(1)
    const check = createInvariants(world)
    expect(check(state(), [])).toEqual([])
    spoil(state() as SimState)
    expect(check(state(), []).join('\n')).toMatch(message)
  })
})

describe('무작위 10,000틱', () => {
  test.each([1, 2, 3, 4, 5, 6])(
    '시드 %i: 불변식이 서고 재생한 해시가 구간마다 같다',
    (seed) => {
      const script = createRng(9_000 + seed)
      const { run, sim, broken, exportReplay, player } = play(seed, world)
      const hashes: number[] = []
      const enemies = ['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger'] as const
      const somewhere = () => reached[nextInt(script, reached.length)]
      for (let tick = 0; tick < 10_000; tick++) {
        const commands: Command[] = []
        if (tick % 5 === 0) {
          const pick = nextInt(script, 12)
          if (pick < 4) commands.push(walk(nextInt(script, 9) as MoveDir))
          else if (pick < 6) commands.push({ type: 'roll' })
          else if (pick < 8) commands.push({ type: 'light', down: nextInt(script, 2) > 0 })
          else if (pick < 9) commands.push({ type: 'skill', slot: nextInt(script, 3) as 0 | 1 | 2 })
          else {
            const at = sim.view.enemies.find(({ alive }) => alive) ?? player
            commands.push({ type: 'aim', x: Math.round(at.x * 32), z: Math.round(at.z * 32) })
          }
        }
        if (tick % 400 === 0) {
          const cell = somewhere()
          const [x, z] = [
            (cell % size) + nextFloat(script),
            Math.floor(cell / size) + nextFloat(script),
          ]
          commands.push({ type: 'debug', op: 'kill' }, teleport(x, z))
          commands.push(
            { type: 'debug', op: 'heat', value: 990 },
            { type: 'debug', op: 'health', value: 1 },
          )
          for (let i = 0; i < 6; i++) {
            const [dx, dz] = [(nextFloat(script) - 0.5) * 14, (nextFloat(script) - 0.5) * 14]
            commands.push({
              type: 'debug',
              op: 'spawn',
              enemy: enemies[i % 3],
              x: x + dx,
              z: z + dz,
            })
          }
        }
        if (tick % 700 === 350) {
          const { id } = world.def.gates[nextInt(script, world.def.gates.length)]
          commands.push({ type: 'debug', op: 'gate', id, open: nextInt(script, 2) > 0 })
          commands.push(soot(nextInt(script, 4) as 0 | 1 | 2 | 3))
        }
        if (player.motion === 'dead' && tick % 60 === 0) sim.applyPaused([{ type: 'revive' }])
        run(1, commands)
        if ((tick + 1) % HASH_INTERVAL_TICKS === 0) hashes.push(sim.hash())
      }
      expect(broken).toEqual([])
      const again = playReplay(JSON.parse(JSON.stringify(exportReplay())), world)
      expect(again.intervalHashes).toEqual(hashes)
      expect(again.finalHash).toBe(sim.hash())
    },
    30_000,
  )
})

test('둘레의 청크를 번호 순으로 준다', () => {
  const out: number[] = []
  expect(chunksAround(world.def, 12, 1, out)).toBe(9)
  expect(out).toEqual([6, 7, 8, 11, 12, 13, 16, 17, 18])
  expect(chunksAround(world.def, 0, 1, out)).toBe(4)
  expect(out).toEqual([0, 1, 5, 6])
})
