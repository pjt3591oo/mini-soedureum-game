// 가라앉은 거리의 적 넷과 옛 종지기의 몸(04의 10.8절): 판정과 맞는 끝, 솟음과 낙하, 박자, 현상범과 벼림빛
import { describe, expect, test } from 'vitest'
import { ATTACKS } from '../../data/enemies.ts'
import { RINGER_ATTACKS } from '../../data/oldRinger.ts'
import { STREET_ENEMIES } from '../../data/streetFoes.ts'
import { GLOW_IDS } from '../../shared/goals.ts'
import { EMISSIVE, GLOWS } from '../materials/palette.ts'
import { heatColor } from './actors.ts'
import { createAnimator } from './animator.ts'
import { createAct, POSE_AT } from './motion.ts'
import { eliteVisual } from './rigs/elites.ts'
import { createPose, createVisual, RIG_IDS, roomFor } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'

function read(id: string, motion: string, tick: number, ticks: number, more = {}) {
  const visual = createVisual(id)
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose({ ...createAct(motion, tick, ticks), ...more }, pose)
  solveSkeleton(visual.frame, pose, bones)
  return (bone: Bone, up = 0) => {
    const o = BONE_INDEX[bone] * BONE_STRIDE
    return [0, 1, 2].map((k) => bones[o + 9 + k] + up * bones[o + 3 + k])
  }
}

test('다섯과 보스가 제 리그를 갖고 첫 파트가 서로 다르다', () => {
  const ids = [...Object.keys(STREET_ENEMIES), 'boss.oldRinger']
  for (const id of ids) expect(RIG_IDS).toContain(id)
  expect(new Set(ids.map((id) => createVisual(id).parts[0].shape)).size).toBe(6)
  for (const id of Object.keys(STREET_ENEMIES)) {
    expect(createVisual(id).parts.length, id).toBeLessThanOrEqual(18)
  }
  expect(createVisual('boss.oldRinger').parts.filter((p) => p.shape === 'ringerBell')).toHaveLength(
    3,
  )
})

describe('벽손', () => {
  test('숨은 동안 땅 밑에 있고 다 솟으면 사람 키를 넘는다', () => {
    const tips: Bone[] = ['lowerArmR', 'shinR', 'shinL', 'lowerArmL', 'tail']
    const sunk = read('enemy.wallHand', 'sunk', 10, 0)
    for (const bone of tips) expect(sunk(bone, 0.42)[1], bone).toBeLessThan(0)
    expect(read('enemy.wallHand', 'rise', 40, 40)('chest', 0.6)[1]).toBeGreaterThan(1.4)
  })
  test('끌어당기는 손은 판정에서 띠의 끝 가까이에 닿고, 내리친 손은 예고의 가운데를 덮는다', () => {
    const { length } = ATTACKS['attack.handGrab'].shape
    const [reach, high] = read('enemy.wallHand', 'attack.handGrab.strike', 5, 12)('shinR', 0.42)
    expect(reach).toBeGreaterThan(length - 1.2)
    expect(reach).toBeLessThan(length + 0.6)
    expect(high).toBeGreaterThan(0)
    const slam = read('enemy.wallHand', 'attack.handSlam.strike', 2, 10)('chest', 0.3)
    expect(Math.abs(slam[0] - ATTACKS['attack.handSlam'].forward)).toBeLessThan(0.6)
    expect(slam[1]).toBeLessThan(0.7)
  })
})

test('벽손의 손가락은 저마다 다른 때 굽는다', () => {
  // 손바닥에서 본 손끝의 높이를 한 바퀴 동안 재어, 가장 낮은 때가 손가락마다 다른지 본다
  const lowest = (['lowerArmR', 'shinR', 'shinL', 'lowerArmL'] as const).map((bone) => {
    const highs = Array.from({ length: 26 }, (_, i) => {
      const at = read('enemy.wallHand', 'idle', i, 0, { clock: i / 10 })
      return at(bone, 0.42)[1] - at('chest', 0.6)[1]
    })
    return highs.indexOf(Math.min(...highs))
  })
  expect(new Set(lowest).size).toBeGreaterThanOrEqual(3)
})

test('등지기의 왼손은 장대를 휘두르는 동안에도 자루에서 떨어지지 않는다', () => {
  for (const [stage, tick, ticks] of [
    ['windup', 8, 50],
    ['windup', 44, 50],
    ['strike', 4, 8],
    ['recover', 10, 44],
  ] as const) {
    const at = read('enemy.lampBearer', `attack.lampSweep.${stage}`, tick, ticks)
    const [hand, pole] = [at('handL'), at('tool', 0.36)]
    expect(Math.hypot(...hand.map((v, k) => v - pole[k])), `${stage} ${tick}`).toBeLessThan(0.15)
  }
})

test('떨어지는 그을음꾼은 다리를 접고 솔을 아래로 내민다', () => {
  const at = read('enemy.sootSweep', 'attack.sweepDrop.windup', 40, 58, { aloft: 0.8 })
  expect(at('tool', 0.95)[1]).toBeLessThan(at('hips')[1])
  expect(at('shinR', -0.42)[1]).toBeGreaterThan(0.4)
})

test('도로 드는 벽손은 뚝 끊기지 않고 가라앉는다', () => {
  const animator = createAnimator(1)
  const visual = createVisual('enemy.wallHand')
  const depth = (motion: string, now: number, fresh = false) => {
    const view = { motion, motionTick: now, motionTicks: 0, frozen: false }
    animator.update(visual, view, now, now, 0, 0, 0, fresh)
    return animator.pose[POSE_AT.hips + 1]
  }
  depth('idle', 100, true)
  const path = [101, 109, 117, 125, 134].map((now) => depth('sunk', now))
  expect(path[0]).toBeGreaterThan(-0.2)
  expect(path[2]).toBeLessThan(-0.8)
  expect(path[2]).toBeGreaterThan(-1.8)
  expect(path[4]).toBeLessThan(-2.3)
})

describe('옛 종지기', () => {
  const windup = RINGER_ATTACKS['attack.tollRing'].windupTicks
  test('박마다 다른 쪽으로 기울고 박 앞에서 멍에를 든다', () => {
    const toll = (beat: number, beat01: number) =>
      read('boss.oldRinger', 'attack.tollRing.windup', windup - 1, windup, {
        ...{ beats: 3, beat, beat01 },
      })
    const tilt = (at: ReturnType<typeof toll>) => at('drape')[1] - at('hang')[1]
    expect(tilt(toll(0, 0.999))).toBeLessThan(-0.5)
    expect(tilt(toll(1, 0.999))).toBeGreaterThan(0.5)
    expect(toll(1, 0.7)('chest')[1]).toBeGreaterThan(toll(1, 0.999)('chest')[1] + 0.3)
  })
  test('뽑은 종의 사슬은 오른손에서 종까지 이어지고, 멍에를 멘 동안 추는 종마다 다르게 기운다', () => {
    const visual = createVisual('boss.oldRinger')
    const pose = createPose()
    const bones = new Float32Array(BONES.length * BONE_STRIDE)
    visual.pose(createAct('attack.bellCast.strike', 6, 12), pose)
    solveSkeleton(visual.frame, pose, bones)
    const chain = visual.parts.find((p) => p.shape === 'ringerChain')
    const long = 1 + pose[chain?.stretch ?? 0]
    const spot = (bone: Bone, up: number) => {
      const o = BONE_INDEX[bone] * BONE_STRIDE
      return [0, 1, 2].map((k) => bones[o + 9 + k] + up * bones[o + 3 + k])
    }
    const [top, wrist] = [spot('spine', long), spot('lowerArmR', -visual.frame.lowerArm)]
    expect(Math.hypot(...top.map((v, k) => v - wrist[k]))).toBeLessThan(0.02)
    const at = read('boss.oldRinger', 'walk', 10, 0, { phase: 0.2, cycle: 2.15, speed: 2.5 })
    const tilts = (['spine', 'tool', 'handR'] as const).map((bone, i) => {
      const bell = (['drape', 'hang', 'tail'] as const)[i]
      return Math.hypot(...at(bone, -1).map((v, k) => v - at(bell, -1)[k])).toFixed(2)
    })
    expect(new Set(tilts).size).toBe(3)
  })
  test('던진 종은 띠의 끝 가까이 가고 어느 종도 땅에 묻히지 않는다', () => {
    const { length } = RINGER_ATTACKS['attack.bellCast'].shape
    const [reach, , side] = read('boss.oldRinger', 'attack.bellCast.strike', 4, 12)('drape', -0.9)
    expect(Math.abs(side)).toBeLessThan(0.4)
    expect(reach).toBeGreaterThan(length - 1.6)
    expect(reach).toBeLessThan(length + 0.2)
    for (const [motion, tick, ticks] of [
      ['groggy', 60, 300],
      ['dead', 100, 0],
    ] as const) {
      const at = read('boss.oldRinger', motion, tick, ticks)
      for (const bone of ['drape', 'hang'] as const) expect(at(bone)[1]).toBeGreaterThan(0.85)
    }
  })
})

test('현상범은 정예의 부품에 수배 쪽지가 더 붙고, 그릴 칸이 있다', () => {
  const base = createVisual('enemy.shambler')
  const shapes = (wanted: boolean) =>
    eliteVisual(base, 'enemy.shambler', 'elite.echoing', null, wanted).parts.map((p) => p.shape)
  expect(shapes(true)).toEqual([...shapes(false), 'bountyBoard'])
  expect(roomFor('bountyBoard', 248)).toBeGreaterThanOrEqual(1)
})

describe('벼림빛', () => {
  const luma = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  const read = (heat: number, glow: (typeof GLOW_IDS)[number]) => {
    let got: number[] = []
    heatColor(heat, { set: (...values) => (got = values) }, glow)
    return got
  }
  const hue = ([r, g, b]: readonly number[]) =>
    ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360

  test('여덟 빛 모두 열 단계가 오를수록 밝다', () => {
    for (const id of GLOW_IDS) {
      const steps = [12, 37, 62, 87].map((heat) => luma(read(heat, id)))
      expect(steps, id).toEqual([...steps].sort((a, b) => a - b))
      expect(read(62, id)[3]).toBe(62)
    }
  })
  test('예고의 색조에서 35도 넘게 떨어진다', () => {
    const danger = hue(EMISSIVE.telegraph.map((c) => Math.max(c, 0)))
    for (const id of GLOW_IDS) {
      const gap = Math.abs(((hue(GLOWS[id]) - danger + 540) % 360) - 180)
      expect(gap, id).toBeGreaterThan(35)
    }
  })
})
