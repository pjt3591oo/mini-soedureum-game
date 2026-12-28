import { describe, expect, test } from 'vitest'
import { heatColor, PLAYER_HEIGHT } from './actors.ts'
import { createAct } from './motion.ts'
import { createPose, createVisual, RIG_IDS } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'

const MOTIONS = [
  'idle',
  'run',
  'walk',
  'light1',
  'light2',
  'light3',
  'heavy',
  'roll',
  'skill',
  'flask',
  'dead',
  'quench',
  'stagger',
  'charge',
  'x.windup',
].concat(['x.strike', 'x.recover'])

function solve(rig: string, motion: string, tick: number, ticks: number): Float32Array {
  const visual = createVisual(rig)
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose(createAct(motion, tick, ticks), pose)
  solveSkeleton(visual.frame, pose, bones)
  return bones
}
const at = (bones: Float32Array, bone: Bone) => {
  const o = BONE_INDEX[bone] * BONE_STRIDE + 9
  return [bones[o], bones[o + 1], bones[o + 2]]
}
const gap = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe('리그', () => {
  test('파트의 수는 04의 10.3절과 같다', () => {
    expect(RIG_IDS.map((id) => createVisual(id).parts.length)).toEqual([
      18, 16, 16, 15, 17, 17, 17, 18, 18, 17, 10, 15, 12, 15, 13, 13, 17, 22, 11, 13, 12, 13, 9, 12,
      4, 4, 13, 15, 8, 9, 6, 15, 5, 11, 14, 13, 13, 23,
    ])
    expect(createVisual('player').height).toBe(PLAYER_HEIGHT)
  })

  test('어느 자세에서도 뼈의 축은 직교하고 뒤집히지 않는다', () => {
    for (const rig of RIG_IDS) {
      for (const motion of MOTIONS) {
        for (const tick of [0, 7, 13, 24]) {
          const b = solve(rig, motion, tick, 24)
          for (let o = 0; o < b.length; o += BONE_STRIDE) {
            const [x, y, z] = [
              b.subarray(o, o + 3),
              b.subarray(o + 3, o + 6),
              b.subarray(o + 6, o + 9),
            ]
            const det =
              x[0] * (y[1] * z[2] - y[2] * z[1]) -
              x[1] * (y[0] * z[2] - y[2] * z[0]) +
              x[2] * (y[0] * z[1] - y[1] * z[0])
            expect(det, `${rig} ${motion} ${tick} ${BONES[o / BONE_STRIDE]}`).toBeCloseTo(1, 3)
          }
        }
      }
    }
  })

  test('팔다리의 길이는 자세가 바뀌어도 같다', () => {
    for (const rig of RIG_IDS) {
      const { frame } = createVisual(rig)
      for (const motion of MOTIONS) {
        const b = solve(rig, motion, 9, 24)
        expect(gap(at(b, 'upperArmR'), at(b, 'lowerArmR'))).toBeCloseTo(frame.upperArm, 3)
        expect(gap(at(b, 'lowerArmL'), at(b, 'handL'))).toBeCloseTo(frame.lowerArm, 3)
        expect(gap(at(b, 'thighL'), at(b, 'shinL'))).toBeCloseTo(frame.thigh, 3)
      }
    }
  })

  test('타격 순간의 메머리는 몸 앞 1.2~1.8 m, 허리에서 가슴 높이에 있다', () => {
    const b = solve('player', 'light1', 12, 24)
    const o = BONE_INDEX.tool * BONE_STRIDE
    const x = b[o + 9] + b[o + 3] * 0.84
    const y = b[o + 10] + b[o + 4] * 0.84
    expect(x).toBeGreaterThan(1.2)
    expect(x).toBeLessThan(1.8)
    expect(y).toBeGreaterThan(0.6)
    expect(y).toBeLessThan(1.4)
  })

  test('메머리의 열색은 열 단계의 가운데에서 제 색이다', () => {
    const read = (heat: number) => {
      let got: number[] = []
      heatColor(heat, {
        set: (...values) => {
          got = values
        },
      })
      return got
    }
    expect(read(37)[0]).toBeCloseTo(0.74)
    expect(read(62)[0]).toBeCloseTo(1.365)
    expect(read(100)[1]).toBeCloseTo(0.92)
    expect(read(100)[3]).toBe(100)
  })
})
