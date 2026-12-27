// 지역의 적 열 종의 자세와 지역마다의 비틀쇠(02의 9.8절, 04의 10.7절). 판정 틱에 무기가 도형 안에 닿는지를 본다.
import { expect, test } from 'vitest'
import { ATTACKS } from '../../data/enemies.ts'
import { LOG_FLIGHT_TICKS, REGION_ENEMIES } from '../../data/regionFoes.ts'
import { STREET_ENEMIES } from '../../data/streetFoes.ts'
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import { createAct, POSE_AT } from './motion.ts'
import { FOE_ARMS, regionAt, SHAMBLER_REGIONS, shamblerSize } from './regionLooks.ts'
import { SWELL } from './rigs/visual.ts'
import { createPose, createVisual, RIG_IDS, roomFor, visualIn } from './rigs.ts'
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

test('새 적 열 종이 모두 제 리그를 갖고 파트는 열여덟을 넘지 않는다', () => {
  const ids = Object.keys(REGION_ENEMIES)
  expect(ids).toHaveLength(10)
  for (const id of ids) {
    expect(RIG_IDS, id).toContain(id)
    expect(createVisual(id).parts.length).toBeLessThanOrEqual(18)
  }
  const outlines = ids.map((id) => createVisual(id).parts[0].shape)
  expect(new Set(outlines).size).toBe(10)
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
