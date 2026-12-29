import { expect, test } from 'vitest'
import { NPCS } from '../../../data/village.ts'
import { DEFAULT_JOB } from '../../../shared/jobs.ts'
import { STAGE_IDS } from '../../../shared/stages.ts'
import { FOLK } from '../rigs/folk.ts'
import { bodyOf, createVisual } from '../rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, POSE_SIZE, solveSkeleton } from '../skeleton.ts'
import { ROW_FLOATS, writeSkin } from './fit.ts'
import { SKIN_BONES, SKIN_IDS, type SkinHeader } from './skinList.ts'
import { createWardrobe, FOE_SKINS, FOLK_SKINS, JOB_SKINS } from './wardrobe.ts'

/** 선 사람의 관절 자리. 축은 모두 몸의 축 그대로다 */
const SPOTS: Record<(typeof SKIN_BONES)[number], [number, number, number]> = {
  ...{ hips: [0, 0.95, 0], spine: [0, 1.05, 0], chest: [0, 1.2, 0], head: [0, 1.55, 0] },
  ...{ upperArmR: [0, 1.45, 0.2], lowerArmR: [0, 1.17, 0.2], handR: [0, 0.9, 0.2] },
  ...{ upperArmL: [0, 1.45, -0.2], lowerArmL: [0, 1.17, -0.2], handL: [0, 0.9, -0.2] },
  ...{ thighR: [0, 0.9, 0.1], shinR: [0, 0.5, 0.1], footR: [0, 0.09, 0.1] },
  ...{ thighL: [0, 0.9, -0.1], shinL: [0, 0.5, -0.1], footL: [0, 0.09, -0.1] },
}
const HEADER: SkinHeader = {
  joints: SKIN_BONES.map((bone) => [...SPOTS[bone], 1, 0, 0, 0, 1, 0, 0, 0, 1]),
  height: 1.8,
  ...{ from: [0, 0, 0], size: [1, 1, 1], lods: [], images: [0, 0] },
}

test('모형을 받지 못하면 몸이 그대로다', () => {
  const visual = createVisual('enemy.gaffer')
  expect(createWardrobe().foe(visual, 'enemy.gaffer', 0, null)).toBe(visual)
})

test('모형을 입으면 손에 든 것만 남고, 뼈의 관절이 뼈대의 자리에 온다', () => {
  const wardrobe = createWardrobe()
  wardrobe.open(SKIN_IDS.map((id) => [id, HEADER]))
  const rigs = [
    ...Object.keys(FOE_SKINS).map((id) => wardrobe.foe(createVisual(id), id, 0, null)),
    wardrobe.player(bodyOf(DEFAULT_JOB, 'head.broad'), DEFAULT_JOB),
  ]
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  const rows = new Float32Array(ROW_FLOATS)
  for (const { skin, parts, frame } of rigs) {
    if (!skin) throw new Error('모형을 입지 않았다')
    expect(parts.length).toBeLessThan(skin.base.parts.length)
    solveSkeleton(frame, new Float32Array(POSE_SIZE), bones)
    writeSkin(skin, bones, 3, 0, 5, 0, 1, rows, 0)
    SKIN_BONES.forEach((bone, i) => {
      const [x, y, z] = SPOTS[bone]
      const o = BONE_INDEX[bone] * BONE_STRIDE + 9
      const goal = [bones[o] + 3, bones[o + 1], bones[o + 2] + 5]
      for (let row = 0; row < 3; row++) {
        const [a, b, c, d] = rows.subarray(i * 16 + row * 4)
        expect(a * x + b * y + c * z + d, `${skin.id} ${bone}`).toBeCloseTo(goal[row], 3)
      }
    })
  }
})

test('모형마다 쓰는 몸이 있다', () => {
  const used = [...Object.values(FOE_SKINS).flat(), ...Object.values(FOLK_SKINS)]
  expect(new Set([...used, ...Object.values(JOB_SKINS)])).toEqual(new Set(SKIN_IDS))
})

test('한 마을의 사람은 저마다 다른 모형을 입고, 다른 마을 사람은 쓴 것과 지닌 것이 남는다', () => {
  for (const stage of STAGE_IDS) {
    const folk = NPCS.filter((each) => each.stage === null || each.stage === stage)
    expect(new Set(folk.map(({ id }) => FOLK_SKINS[id])).size, stage).toBe(folk.length)
  }
  const wardrobe = createWardrobe()
  wardrobe.open(SKIN_IDS.map((id) => [id, HEADER]))
  const kept = NPCS.filter(({ stage }) => stage && stage !== 'stage.pond').map(({ id }) => {
    const { parts, skin } = wardrobe.folk(FOLK[id].visual, id)
    expect(skin?.id, id).toBe(FOLK_SKINS[id])
    expect(parts.length, id).toBeGreaterThanOrEqual(2)
    return parts.map(({ shape }) => shape).join()
  })
  expect(new Set(kept).size).toBe(20)
})
