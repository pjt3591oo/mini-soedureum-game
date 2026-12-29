import { afterEach, describe, expect, test } from 'vitest'
import { NPCS } from '../../data/village.ts'
import { enterStage, stageHere } from '../../data/world/stages/index.ts'
import { STAGE_IDS } from '../../shared/stages.ts'
import { SHAPE_IDS } from '../build/partMesh.ts'
import { createFolkBodies, moveFolk } from './folk.ts'
import { FOLK, folkRoom } from './rigs/folk.ts'
import { BONE_STRIDE, BONES, solveSkeleton } from './skeleton.ts'

/** 1초를 60번에 나눠 흘린다 */
const live = (
  body: ReturnType<typeof createFolkBodies>[number],
  player: { x: number; z: number } | null,
  seconds: number,
) => {
  for (let i = 0; i < seconds * 60; i++) moveFolk(body, player, i / 60, 1 / 60)
}

describe('마을 사람', () => {
  afterEach(() => enterStage('stage.pond'))

  test('스테이지에는 그 마을의 사람만 서고, 모두 제 모습과 소품까지 그릴 칸이 있다', () => {
    for (const id of STAGE_IDS) {
      enterStage(id)
      const folk = stageHere().village.folk.map((each) => each.id)
      expect(createFolkBodies().map(({ def }) => def.id)).toEqual(folk)
    }
    for (const { id } of NPCS) expect(FOLK[id], id).toBeDefined()
    for (const { visual } of Object.values(FOLK)) {
      for (const { shape } of visual.parts) {
        expect(SHAPE_IDS).toContain(shape)
        expect(folkRoom(shape)).toBeGreaterThan(0)
      }
    }
  })

  test('4 m 안에 들면 플레이어를 향해 돌아서고 멀어지면 제 일로 돌아간다', () => {
    for (const body of createFolkBodies()) {
      const { x, z } = body.def
      const home = body.facing
      live(body, { x: x + 6, z }, 3)
      expect(body.attend).toBeLessThan(0.01)
      live(body, { x: x + 3, z }, 3)
      expect(Math.cos(body.facing)).toBeGreaterThan(0.99)
      expect(body.attend).toBeGreaterThan(0.99)
      live(body, null, 4)
      expect(Math.cos(body.facing - home)).toBeGreaterThan(0.99)
    }
  })

  test('일하는 내내 뼈가 어긋나지 않는다', () => {
    const bones = new Float32Array(BONES.length * BONE_STRIDE)
    for (const { visual, move } of Object.values(FOLK)) {
      for (const attend of [0, 0.5, 1]) {
        const [body] = createFolkBodies()
        for (let i = 0; i < 120; i++) {
          move(i * 0.13, attend, body.pose)
          solveSkeleton(visual.frame, body.pose, bones)
          expect(bones.every(Number.isFinite)).toBe(true)
        }
      }
    }
  })
})
