// 지역의 적 스무 종의 자세와, 지역마다 다른 비틀쇠와 네 종(02의 9.8절, 04의 10.7절). 판정 틱에 무기가 도형 안에 닿는지를 본다.
import { expect, test } from 'vitest'
import { ATTACKS } from '../../data/enemies.ts'
import { LOG_FLIGHT_TICKS, REGION_ENEMIES } from '../../data/regionFoes.ts'
import { STREET_ENEMIES } from '../../data/streetFoes.ts'
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import { createAct, POSE_AT } from './motion.ts'
import {
  FOE_ARMS,
  foeSize,
  isRegional,
  lookOf,
  REGION_PIECES,
  REGION_WEARS,
  regionAt,
  SHAMBLER_REGIONS,
  shamblerSize,
} from './regionLooks.ts'
import { HEAT } from './rigs/region.ts'
import { SWELL } from './rigs/visual.ts'
import { createPose, createVisual, LOOKS, RIG_IDS, roomFor, visualIn, visualsOf } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'

function read(rig: string, motion: string, tick: number, ticks: number, aloft = 0) {
  const visual = createVisual(rig)
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose({ ...createAct(motion, tick, ticks), aloft }, pose)
  solveSkeleton(visual.frame, pose, bones)
  /** 뼈의 위축을 따라 `up`만큼 간 점 */
  const at = (bone: Bone, up = 0) => {
    const o = BONE_INDEX[bone] * BONE_STRIDE
    return [0, 1, 2].map((k) => bones[o + 9 + k] + up * bones[o + 3 + k])
  }
  return { pose, at }
}

test('지역의 적 스무 종이 모두 제 리그를 갖고 파트는 열여덟을 넘지 않는다', () => {
  const ids = Object.keys(REGION_ENEMIES)
  expect(ids).toHaveLength(20)
  for (const id of ids) {
    expect(RIG_IDS, id).toContain(id)
    expect(createVisual(id).parts.length).toBeLessThanOrEqual(18)
  }
  const outlines = ids.map((id) => createVisual(id).parts[0].shape)
  expect(new Set(outlines).size).toBe(ids.length)
  const known = [...ids, ...Object.keys(STREET_ENEMIES), 'boss.oldRinger']
  for (const id of Object.keys(FOE_ARMS)) expect(known).toContain(id)
})

test('장대와 창의 끝은 판정에서 띠의 끝 가까이에 닿는다', () => {
  for (const [id, attack, tip] of [
    ['enemy.gaffer', 'attack.gaffThrust', 2.3],
    ['enemy.castGuard', 'attack.guardThrust', 1.5],
  ] as const) {
    const { length } = ATTACKS[attack].shape
    const [x, y, z] = read(id, `${attack}.strike`, 2, 8).at('tool', tip)
    expect(x, id).toBeGreaterThan(0.7 * length)
    expect(x, id).toBeLessThan(length + 0.45)
    expect(y, id).toBeGreaterThan(0.4)
    expect(Math.abs(z), id).toBeLessThan(0.5)
  }
})

test('큰메꾼의 메는 두 번 모두 원 안의 땅을 친다', () => {
  for (const attack of ['attack.sledgeFirst', 'attack.sledgeSecond'] as const) {
    const { forward, shape, strikeTicks } = ATTACKS[attack]
    const [x, y] = read('enemy.sledger', `${attack}.strike`, 2, strikeTicks).at('tool', 1.44)
    expect(Math.abs(x - forward), attack).toBeLessThan(shape.radius)
    expect(y, attack).toBeLessThan(0.75)
  }
  const [, top] = read('enemy.sledger', 'attack.sledgeFirst.windup', 54, 64).at('tool', 1.44)
  expect(top).toBeGreaterThan(3)
})

test('장작은 규칙이 던지는 틱까지 손에 있고 그 뒤에는 없다', () => {
  const { windupTicks } = ATTACKS['attack.logToss']
  const hand = (tick: number) =>
    read('enemy.logThrower', 'attack.logToss.windup', tick, windupTicks).at('tool')[1]
  expect(hand(windupTicks - LOG_FLIGHT_TICKS - 1)).toBeGreaterThan(0.8)
  expect(hand(windupTicks - LOG_FLIGHT_TICKS + 1)).toBeLessThan(-2)
})

test('진흙뜀이는 뜨면 다리를 뻗고 내려찍으면 옆으로 퍼진다', () => {
  const feet = (aloft: number) => read('enemy.mudHopper', 'walk', 0, 0, aloft).at('shinR')[0]
  expect(feet(0.28)).toBeLessThan(feet(0) - 0.05)
  expect(read('enemy.mudHopper', 'attack.mudStomp.strike', 2, 5).pose[SWELL]).toBeGreaterThan(0.15)
})

test('쇳물뱉이는 뿜기 전에 배가 부풀고 바람연은 솟았다 낮게 스친다', () => {
  expect(read('enemy.spewer', 'attack.spewCone.windup', 46, 56).pose[SWELL]).toBeGreaterThan(0.2)
  const height = (motion: string, tick: number, ticks: number) =>
    read('enemy.galeKite', motion, tick, ticks).pose[POSE_AT.hips + 1]
  expect(height('attack.kiteSwoop.windup', 40, 52)).toBeGreaterThan(2)
  expect(height('attack.kiteSwoop.strike', 6, 18)).toBeLessThan(1)
})

test('찌끼게의 여섯 다리는 셋씩 번갈아 땅을 딛고, 디딘 끝은 몸이 나아간 만큼 뒤로 간다', () => {
  const visual = createVisual('enemy.slagCrab')
  const tips = [...(['shinR', 'shinL', 'head'] as const), ...(['hang', 'tail', 'footL'] as const)]
  const walk = (phase: number) => {
    const act = { ...createAct('walk', 5, 0), phase, speed: 2.9, cycle: visual.cycle(2.9) }
    const pose = createPose()
    const bones = new Float32Array(BONES.length * BONE_STRIDE)
    visual.pose(act, pose)
    solveSkeleton(visual.frame, pose, bones)
    return tips.map((bone) => {
      const o = BONE_INDEX[bone] * BONE_STRIDE
      return [0, 1, 2].map((k) => bones[o + 9 + k] - visual.frame.shin * bones[o + 3 + k])
    })
  }
  const cycle = visual.cycle(2.9)
  for (const start of [0.1, 0.6]) {
    const [from, to] = [walk(start), walk(start + 0.2)]
    const down = tips.map((_, i) => i).filter((i) => from[i][1] < 0.01 && to[i][1] < 0.01)
    expect(down).toHaveLength(3)
    for (const i of down) expect(from[i][0] - to[i][0]).toBeCloseTo(0.2 * cycle, 2)
  }
})

test('숯개는 달릴 때 등이 접혔다 펴진다', () => {
  const visual = createVisual('enemy.charHound')
  const reach = Array.from({ length: 12 }, (_, i) => {
    const pose = createPose()
    const bones = new Float32Array(BONES.length * BONE_STRIDE)
    const act = { ...createAct('walk', 5, 0), phase: i / 12, speed: 5, cycle: visual.cycle(5) }
    visual.pose(act, pose)
    solveSkeleton(visual.frame, pose, bones)
    // 골반과 가슴의 등뼈가 이루는 각
    const [a, b] = [BONE_INDEX.hips * BONE_STRIDE, BONE_INDEX.chest * BONE_STRIDE]
    const dot = [3, 4, 5].reduce((sum, k) => sum + bones[a + k] * bones[b + k], 0)
    return Math.acos(Math.min(dot, 1))
  })
  expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.4)
})

test('비틀쇠는 지역마다 색과 등의 조각이 다르고 크기는 0.9~1.12배다', () => {
  const regions = VALLEY_LAYOUT.regions.map(({ id }) => id)
  const humps = regions.map((region) => {
    const { hump } = SHAMBLER_REGIONS[region]
    expect(visualIn('enemy.shambler', region).parts.map(({ shape }) => shape)).toContain(hump)
    expect(roomFor(hump, 248)).toBeGreaterThanOrEqual(248)
    return hump
  })
  expect(new Set(humps).size).toBe(regions.length)
  expect(visualIn('enemy.shambler', null)).toBe(createVisual('enemy.shambler'))
  const sizes = Array.from({ length: 400 }, (_, i) => shamblerSize(i % 40, i))
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.9)
  expect(Math.max(...sizes)).toBeLessThanOrEqual(1.12)
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeGreaterThan(0.18)
})

test('지역은 골짜기의 자리로 정한다', () => {
  expect(regionAt(621, 846)).toBe('region.pondVillage')
  expect(regionAt(512, 512)).toBe('region.greatFoundry')
  expect(regionAt(60, 560)).toBe('region.charWood')
  expect(regionAt(960, 600)).toBe('region.slagFlat')
  expect(regionAt(-50, -50)).toBeNull()
})

test('어디서나 나오는 네 종도 지역마다 다른 조각을 달고 예고를 읽는 파트는 그대로다', () => {
  const keeps = {
    'enemy.lidbearer': 'crucibleLid',
    'enemy.needler': 'needlerSheaf',
    'enemy.sparker': 'sparkerPouch',
    'enemy.lunger': 'lungerHead',
  } as const
  expect(Object.keys(REGION_WEARS).sort()).toEqual(Object.keys(keeps).sort())
  expect(new Set(Object.values(REGION_PIECES)).size).toBe(6)
  for (const [id, sign] of Object.entries(keeps)) {
    expect(isRegional(id)).toBe(true)
    const plain = createVisual(id)
    expect(visualIn(id, null)).toBe(plain)
    for (const { id: region } of VALLEY_LAYOUT.regions) {
      const { parts, frame, pose } = visualIn(id, region)
      const shapes = parts.map(({ shape }) => shape)
      expect(shapes, `${id} ${region}`).toContain(REGION_PIECES[region])
      expect(parts.filter(({ shape }) => shape === sign)).toEqual(
        plain.parts.filter(({ shape }) => shape === sign),
      )
      // 정예의 부품 하나가 더 붙어도 열여덟이다
      expect(parts.length).toBeLessThanOrEqual(17)
      expect(frame).toBe(plain.frame)
      expect(pose).toBe(plain.pose)
      const worn = shapes.filter((shape) => shape === REGION_PIECES[region]).length
      expect(roomFor(REGION_PIECES[region], 248)).toBeGreaterThanOrEqual(248 * worn)
    }
  }
  expect(isRegional('enemy.lump')).toBe(false)
})

test('물밑이는 잠기면 등마루만 남고 그루터기는 자는 동안 식어 있다', () => {
  const sunk = read('enemy.mireLurker', 'sunk', 0, 0)
  expect(sunk.at('handR')[1]).toBeLessThan(0)
  expect(sunk.at('chest', 0.5)[1]).toBeLessThan(0)
  expect(read('enemy.mireLurker', 'rise', 36, 36).at('chest')[1]).toBeGreaterThan(0.3)
  const heat = (motion: string, tick: number, ticks: number) =>
    read('enemy.stumpling', motion, tick, ticks).pose[HEAT]
  expect(heat('sunk', 0, 0)).toBe(0)
  expect(heat('rise', 44, 44)).toBe(1)
  expect(heat('walk', 0, 0)).toBeGreaterThan(0.5)
})

test('그루터기의 뿌리는 저마다 다른 때 땅에서 떨어지고, 늘 셋 넘게 땅을 짚는다', () => {
  const visual = createVisual('enemy.stumpling')
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  const roots = ['thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL'] as const
  const raised = new Set<string>()
  for (let i = 0; i < 24; i++) {
    visual.pose({ ...createAct('walk', i, 0), speed: 1.4, dirX: 1, phase: i / 24 }, pose)
    solveSkeleton(visual.frame, pose, bones)
    // 파트의 끝은 위축의 반대로 배율만큼 간 자리다
    const tips = roots.map((bone) => {
      const o = BONE_INDEX[bone] * BONE_STRIDE
      const long = visual.parts.find((part) => part.bone === bone)?.scale?.[1] ?? 1
      return bones[o + 10] - long * bones[o + 4]
    })
    const up = roots.filter((_, k) => tips[k] > 0.08)
    expect(up.length, `${i}`).toBeLessThanOrEqual(3)
    for (const bone of up) raised.add(bone)
  }
  expect(raised.size).toBe(6)
})

test('다섯 종의 타격은 도형의 끝 가까이에 닿는다', () => {
  const { radius } = ATTACKS['attack.lurkSweep'].shape
  const [x, , z] = read('enemy.mireLurker', 'attack.lurkSweep.strike', 1, 8).at('handR', -0.5)
  expect(Math.hypot(x, z)).toBeGreaterThan(0.55 * radius)
  expect(Math.hypot(x, z)).toBeLessThan(radius)
  const { length } = ATTACKS['attack.rootSlam'].shape
  const tip = read('enemy.stumpling', 'attack.rootSlam.strike', 3, 10).at('handR', -0.4)
  expect(tip[0]).toBeGreaterThan(0.85 * length)
  expect(tip[0]).toBeLessThan(length + 0.3)
  expect(tip[1]).toBeLessThan(0.6)
  const bite = read('enemy.oilLeech', 'attack.leechBite.strike', 2, 6).at('head')
  expect(bite[0]).toBeGreaterThan(0.6)
  expect(read('enemy.icicleBack', 'attack.icicleFan.windup', 50, 56).pose[SWELL]).toBeGreaterThan(
    0.25,
  )
  const hook = (motion: string, tick: number, ticks: number) =>
    read('enemy.craneHook', motion, tick, ticks).at('drape', -1.1)[1]
  expect(hook('idle', 0, 0)).toBeGreaterThan(0.2)
  expect(hook('attack.hookDrop.strike', 2, 8)).toBeLessThan(0.1)
})

test('떼로 나오는 네 종은 모습이 셋이고 칸과 세대로만 고르며 풀이 모두 센다', () => {
  expect(Object.keys(LOOKS).sort()).toEqual([
    'enemy.lidbearer',
    'enemy.lunger',
    'enemy.needler',
    'enemy.shambler',
  ])
  const picks = Array.from({ length: 600 }, (_, i) => lookOf(i % 40, i))
  for (const look of [0, 1, 2]) {
    expect(picks.filter((each) => each === look).length).toBeGreaterThan(140)
  }
  expect(lookOf(7, 3)).toBe(lookOf(7, 3))
  for (const [id, looks] of Object.entries(LOOKS)) {
    expect(looks).toHaveLength(3)
    expect(visualIn(id, null)).toBe(createVisual(id))
    const outlines = looks.map(({ parts }) => parts.map(({ shape }) => shape).join())
    expect(new Set(outlines).size).toBe(3)
    looks.forEach((look, at) => {
      expect(visualIn(id, null, at)).toBe(look)
      for (const region of [null, ...VALLEY_LAYOUT.regions.map((each) => each.id)]) {
        const visual = visualIn(id, region, at)
        expect(visualsOf(id)).toContain(visual)
        expect(visual.pose).toBe(look.pose)
        expect(visual.parts.length).toBeLessThanOrEqual(17)
        for (const { shape } of visual.parts) {
          const uses = visual.parts.filter((each) => each.shape === shape).length
          expect(roomFor(shape, 248)).toBeGreaterThanOrEqual(248 * uses)
        }
      }
    })
  }
  for (const id of ['enemy.lidbearer', 'enemy.lunger', 'enemy.needler']) {
    const sizes = Array.from({ length: 400 }, (_, i) => foeSize(id, i % 40, i))
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.94)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1.06)
  }
  expect(foeSize('boss.charMother', 1, 1)).toBe(1)
})
