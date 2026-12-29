import { describe, expect, test } from 'vitest'
import { STAT_IDS, VARIANT_IDS, type VariantId, variantQuery } from '../../tools/browser/look.ts'
import { ENDING_TICKS } from '../data/bellTongue.ts'
import { ENEMIES } from '../data/enemies.ts'
import { createHits } from '../render/frame/hits.ts'
import { LOOK_STAT_IDS } from '../render/look/lookReport.ts'
import { CAMERA_PITCH } from '../shared/camera.ts'
import { toRadians } from '../shared/math.ts'
import type { Vec2 } from '../shared/types.ts'
import { distanceToCollider } from '../sim/world/collide.ts'
import { createScenario, SCENE_CENTER, variantOf } from './scenarios.ts'
import type { Stage } from './session.ts'
import { parseUrlParams } from './urlParams.ts'

function open(search: string): Stage {
  const params = parseUrlParams(search)
  if (!params.scenario || params.scenario === 'arena') throw new Error('고정 장면이 아니다')
  return createScenario(params)
}
const variant = (id: VariantId) => open(variantQuery(id))

/** 화면의 오른쪽 u, 위 v(m) */
function uv({ x, z }: Vec2): [number, number] {
  const dx = x - SCENE_CENTER.x
  const dz = z - SCENE_CENTER.z
  return [(dx + dz) * Math.SQRT1_2, (dx - dz) * Math.SQRT1_2]
}
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z)

describe('하니스와의 약속', () => {
  test.each(VARIANT_IDS)('%s의 주소를 같은 변형으로 알아본다', (id) => {
    expect(variantOf(parseUrlParams(variantQuery(id)))).toBe(id)
  })

  test('표에 없는 조합은 custom이다', () => {
    expect(variantOf(parseUrlParams(`${variantQuery('V1')}&readable=1&layout=ring`))).toBe('custom')
    expect(variantOf(parseUrlParams('?scenario=look'))).toBe('custom')
    expect(variantOf(parseUrlParams('?scenario=load'))).toBe('custom')
  })

  test('룩 통계의 이름이 같다', () => {
    expect([...LOOK_STAT_IDS]).toEqual(STAT_IDS)
  })
})

describe('look', () => {
  test('기본 배치가 04의 1.2절 표와 같다', () => {
    const { view } = variant('V1').sim
    const expected = [
      ['enemy.lidbearer', 3.4, -1.9],
      ['enemy.shambler', 1.6, 1.1],
      ['enemy.shambler', -1.9, 1.6],
      ['enemy.shambler', 0.2, 3.6],
      ['enemy.shambler', -4.4, 1.4],
      ['enemy.shambler', 5.4, 3.4],
      ['enemy.shambler', -4.2, 8.8],
    ] as const
    expect(view.enemies).toHaveLength(7)
    expected.forEach(([id, u, v], i) => {
      const enemy = view.enemies[i]
      expect(enemy.id).toBe(id)
      expect(uv(enemy)[0]).toBeCloseTo(u, 9)
      expect(uv(enemy)[1]).toBeCloseTo(v, 9)
    })
    expect(view.enemies[1].medium).toBe('oil')
    expect(view.enemies[2].medium).toBe('water')
  })

  test('벽은 남북으로 서고 두 칸의 끝이 표의 좌표에 온다', () => {
    const walls = variant('V1').world.structures.filter(({ kind }) => kind === 'lancetWall')
    expect(walls).toHaveLength(2)
    expect(walls[0].x).toBeCloseTo(walls[1].x, 9)
    const [top, bottom] = [walls[0].z - 2, walls[1].z + 2].map((z) => uv({ x: walls[0].x, z }))
    // 표의 길이는 7.92 m, 모듈 두 칸은 8 m라 끝마다 0.04 m 넘친다
    for (const [end, u, v] of [
      [top, 3.3, 8.9],
      [bottom, 8.9, 3.3],
    ] as const) {
      expect(Math.hypot(end[0] - u, end[1] - v)).toBeLessThan(0.05)
    }
  })

  test('예고는 뚜껑지기의 부채꼴이고 플레이어를 덮는다', () => {
    const { hazards, enemies, player } = variant('V1').sim.view
    expect(hazards).toHaveLength(1)
    const [hazard] = hazards
    expect(hazard).toMatchObject({
      x: enemies[0].x,
      z: enemies[0].z,
      shape: { kind: 'sector', radius: 3, degrees: 90 },
      ground: true,
    })
    expect(hazard.elapsed / hazard.total).toBeCloseTo(0.6)
    const toPlayer = Math.atan2(player.z - hazard.z, player.x - hazard.x)
    expect(hazard.facing).toBeCloseTo(toPlayer, 9)
  })

  test.each([
    ['V1', 0, 6],
    ['V2', 370, 7.85],
    ['V3', 620, 9.1],
    ['V4', 1000, 11],
  ] as const)('%s의 열기와 빛 반경', (id, heat, radius) => {
    const { player } = variant(id).sim.view
    expect(player.heat).toBe(heat)
    expect(player.lightRadius).toBeCloseTo(radius, 9)
  })

  test('타격 핵은 비틀쇠 A의 몸 앞, 04의 1.3절이 적은 화면 자리에 온다', () => {
    const { fx, player, enemies, time } = variant('V1').sim.view
    const strike = fx?.strike
    if (!strike) throw new Error('타격 순간이 없다')
    expect(time.tick - strike.tick).toBe(4)
    expect(distance(strike, enemies[1])).toBeCloseTo(ENEMIES['enemy.shambler'].radius, 9)
    expect(distance(strike, player)).toBeLessThan(distance(enemies[1], player))

    // 대표 화면의 카메라: 룩 장면의 거리 28 m, 피치 46°, 세로 시야각 30°, 주시점 (0.6, 0.8)
    const pitch = toRadians(CAMERA_PITCH)
    const [right, up] = [uv(strike)[0] - 0.6, uv(strike)[1] - 0.8]
    const depth = 28 + up * Math.cos(pitch) - strike.y * Math.sin(pitch)
    const scale = 540 / Math.tan(Math.PI / 12) / depth
    const x = 960 + right * scale
    const y = 540 - (up * Math.sin(pitch) + strike.y * Math.cos(pitch)) * scale
    expect(Math.hypot(x - 1006, y - 486)).toBeLessThan(3)
  })

  test('타격점 점광은 게임이 적중 4틱 뒤에 켜는 빛과 같다', () => {
    for (const id of VARIANT_IDS) {
      const { fx, time } = variant(id).sim.view
      if (id === 'V5') {
        expect(fx?.strike).toBeNull()
        expect(fx?.pointLights.map(({ source }) => source)).toEqual(['quench'])
        continue
      }
      const strike = fx?.strike
      if (!strike) throw new Error('타격 순간이 없다')
      const hits = createHits(1)
      hits.land(strike.tick, strike.x, strike.z, -1, 0)
      expect(fx.pointLights).toEqual([hits.light(time.tick, () => 0)])
    }
  })

  test('종메 빛의 세기를 재는 고리에 타격점 점광이 닿지 않는 자리가 남는다', () => {
    const [light] = variant('V1').sim.view.fx?.pointLights ?? []
    const free = Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180).filter(
      (angle) =>
        Math.hypot(
          SCENE_CENTER.x + 3 * Math.cos(angle) - light.x,
          SCENE_CENTER.z + 3 * Math.sin(angle) - light.z,
        ) >= light.radius,
    )
    expect(free.length).toBeGreaterThan(90)
  })

  test('V5는 꽂은 지 9틱 뒤다', () => {
    const { player, enemies, fx, time } = variant('V5').sim.view
    expect(player).toMatchObject({ heat: 0, lightRadius: 6, motion: 'quench', frozen: true })
    const { x, z } = enemies[1]
    expect(fx?.quench).toEqual({ tick: time.tick - 9, x, y: 0, z, heat: 1000, radius: 6 })
    expect(fx?.pointLights).toHaveLength(1)
    expect(fx?.particles).toHaveLength(1)
  })

  test('V6은 24체가 서로와 구조물에서 떨어져 선다', () => {
    const { sim, world } = variant('V6')
    const { enemies } = sim.view
    expect(enemies).toHaveLength(24)
    enemies.slice(7).forEach((enemy, i) => {
      const others = enemies.filter((_, j) => j !== i + 7)
      expect(Math.min(...others.map((each) => distance(each, enemy)))).toBeGreaterThanOrEqual(1.2)
      expect(distance(enemy, SCENE_CENTER)).toBeGreaterThanOrEqual(2.5)
      expect(distance(enemy, SCENE_CENTER)).toBeLessThanOrEqual(10)
      for (const each of world.colliders) {
        const { radius } = ENEMIES['enemy.shambler']
        expect(distanceToCollider(enemy, each)).toBeGreaterThanOrEqual(radius)
      }
    })
    expect(variant('V6').sim.hash()).toBe(sim.hash())
  })

  test('V7은 8체가 1.5 m에 고르게 서고 구조물은 6 m 밖이다', () => {
    const { sim, world } = variant('V7')
    const { enemies } = sim.view
    expect(enemies).toHaveLength(8)
    enemies.forEach((enemy, i) => {
      expect(distance(enemy, SCENE_CENTER)).toBeCloseTo(1.5, 9)
      const next = enemies[(i + 1) % 8]
      expect(distance(enemy, next)).toBeCloseTo(2 * 1.5 * Math.sin(Math.PI / 8), 9)
    })
    for (const each of world.colliders) {
      expect(distanceToCollider(SCENE_CENTER, each)).toBeGreaterThan(6)
    }
  })

  test('V8은 단 0의 수복된 구역, V9는 가독성 강화, V11·V12는 카메라 거리다', () => {
    const { world, time } = variant('V8').sim.view
    expect(world.sootStage).toBe(0)
    expect((time.tick - Number(world.districts['district.scene'])) / 60).toBeGreaterThan(999)
    expect(variant('V1').sim.view.world.districts['district.scene']).toBeNull()
    expect(variant('V9').settings.readable).toBe(true)
    expect(variant('V11').settings.cameraDistance).toBe(24)
    expect(variant('V12').settings.cameraDistance).toBe(32)
  })

  test('V13은 카메라와 플레이어, 예고의 꼭짓점 사이에 벽이 선다', () => {
    const { sim, world } = variant('V13')
    const walls = world.structures.filter(({ kind }) => kind === 'lancetWall')
    expect(walls).toHaveLength(3)
    const wall = walls[2]
    expect(uv(wall)[0]).toBeCloseTo(0, 9)
    expect(uv(wall)[1]).toBeCloseTo(-1.5, 9)
    // 폭 방향이 화면 가로(남동)다
    expect(wall.facing).toBeCloseTo(Math.PI / 4)
    expect(uv(sim.view.hazards[0])[0]).toBeCloseTo(-0.4, 9)
    expect(uv(sim.view.hazards[0])[1]).toBeCloseTo(1.9, 9)
  })

  test('V14는 둑의 경계가 화면 위쪽 8 m에 있고, V15는 등만 켠다', () => {
    const { sim, world } = variant('V14')
    expect(world.banks).toHaveLength(1)
    const [bank] = world.banks ?? []
    const polygon = bank?.polygon ?? []
    const at = (of: (each: { x: number; z: number }) => number) =>
      polygon.reduce((sum, each) => sum + of(each), 0) / polygon.length
    const middle = { x: at(({ x }) => x), z: at(({ z }) => z) }
    expect(uv(middle)[0]).toBeCloseTo(0, 9)
    expect(uv(middle)[1] - distance(middle, polygon[0])).toBeCloseTo(8, 9)
    expect(sim.view.world.banks['bank.charWood']).toBe(false)
    const lit = variant('V15')
    expect(lit.world.banks).toBeUndefined()
    expect(lit.sim.view.world.sootStage).toBe(3)
    expect(lit.sim.view.world.districts['district.scene']).not.toBeNull()
  })

  test('마당은 30 m이고 청크 하나에 든다', () => {
    const { ground, districts } = variant('V1').world
    expect(ground.size).toBe(30)
    expect(districts[0].chunks).toEqual([14 * 16 + 5])
  })

  test('시계가 고정돼 step 뒤에도 같다', () => {
    const { sim } = variant('V1')
    const before = sim.hash()
    sim.step([])
    expect(sim.hash()).toBe(before)
  })

  test.each([0, 1, 3, 40])('foes=%i이면 적이 그만큼이다', (foes) => {
    const { enemies, hazards } = open(`?scenario=look&foes=${foes}`).sim.view
    expect(enemies).toHaveLength(foes)
    expect(hazards).toHaveLength(foes > 0 ? 1 : 0)
  })
})

test('장면에 나오는 적은 모두 몸 반경이 있고 02의 9.1절과 같다', () => {
  expect(ENEMIES).toMatchObject({
    'enemy.shambler': { radius: 0.45 },
    'enemy.lidbearer': { radius: 0.5 },
  })
  for (const search of ['?scenario=look', '?scenario=load']) {
    for (const { id } of open(search).sim.view.enemies) expect(ENEMIES).toHaveProperty([id])
  }
})

describe('load', () => {
  test('S2의 수량을 채운다', () => {
    const { sim, world, settings } = open('?scenario=load')
    const { enemies, fields, fx } = sim.view
    expect(enemies).toHaveLength(40)
    expect(new Set(enemies.map(({ id }) => id)).size).toBe(2)
    expect(fields).toHaveLength(32)
    expect(fx?.pointLights).toHaveLength(12)
    expect(world.structures).toHaveLength(1200)
    expect(world.districts[0].chunks).toHaveLength(9)
    expect(settings).toMatchObject({ fixedBuffer: [1920, 1080], dynamicResolution: false })
  })

  test('입자 2,850개가 늘 살아 있고(떠다니는 재 150개를 더해 3,000) 묶음의 id는 새로 뿌릴 때만 바뀐다', () => {
    const { sim } = open('?scenario=load')
    const seen = new Map<number, number>()
    for (let tick = 0; tick < 200; tick++) {
      let alive = 0
      for (const { id, bornTick, lifeTicks, count } of sim.view.fx?.particles ?? []) {
        const age = sim.view.time.tick - bornTick
        if (age >= 0 && age < lifeTicks) alive += count
        expect(seen.get(id) ?? bornTick).toBe(bornTick)
        seen.set(id, bornTick)
      }
      expect(alive).toBe(3000 - 150)
      sim.step([])
    }
    // 처음의 30묶음과, 2틱마다 하나씩 태어난 묶음
    expect(seen.size).toBe(30 + 99)
  })

  test('적은 걷는 속도로 돌고 공격 포즈를 되풀이한다', () => {
    const { sim } = open('?scenario=load')
    const motions = new Set<string>()
    for (let tick = 0; tick < 300; tick++) {
      sim.step([])
      for (const { x, z, px, pz, motion, motionTick, motionTicks } of sim.view.enemies) {
        motions.add(motion)
        expect(Math.hypot(x - px, z - pz) * 60).toBeCloseTo(2.4, 2)
        if (motionTicks > 0) expect(motionTick).toBeLessThan(motionTicks)
      }
    }
    expect(motions.size).toBe(7)
    expect(sim.view.time.tick).toBe(300)
  })

  test('같은 틱까지 돌리면 같은 상태다', () => {
    const run = () => {
      const { sim } = open('?scenario=load')
      for (let i = 0; i < 100; i++) sim.step([])
      return sim.hash()
    }
    expect(run()).toBe(run())
  })
})

test('ending은 첫 틱에 엔딩이 열리고, 두 입력으로 끝까지 간다', () => {
  const { sim } = open('?scenario=ending')
  expect(sim.view.ending).toBeNull()
  sim.step([])
  expect(sim.view.ending).toMatchObject({ step: 'quench', bells: 5 })
  expect(sim.drainEvents().map(({ type }) => type)).toContain('endingStep')
  sim.step([{ type: 'endingInput', step: 'quench' }])
  for (let i = 0; i < ENDING_TICKS.quenching; i++) sim.step([])
  sim.step([{ type: 'endingInput', step: 'strike' }])
  for (let i = 0; i < ENDING_TICKS.striking + ENDING_TICKS.cracking; i++) sim.step([])
  expect(sim.view.ending?.step).toBe('done')
})
