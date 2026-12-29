import { describe, expect, test } from 'vitest'
import { HEAD_IDS } from '../../data/heads.ts'
import { JOB_IDS } from '../../shared/jobs.ts'
import { bodyOf } from '../actors/rigs/jobs.ts'
import { createVisual, RIG_IDS, visualsOf } from '../actors/rigs.ts'
import { FOE_PAINTS, FOLK_PAINTS } from '../materials/palette.ts'
import type { PartMeshData } from './partBuilder.ts'
import { buildPartMesh, type PartPalette, SHAPE_IDS, type ShapeId } from './partMesh.ts'

const gray = [0.4, 0.4, 0.4] as const
const PALETTE: PartPalette = {
  shell: gray,
  iron: [0.02, 0.02, 0.03],
  cloth: gray,
  leather: gray,
  ironArm: gray,
  brass: gray,
  wood: gray,
  folk: FOLK_PAINTS,
  foes: FOE_PAINTS,
}
const meshes = Object.fromEntries(
  SHAPE_IDS.map((id) => [id, buildPartMesh(id, PALETTE)]),
) as Record<ShapeId, PartMeshData>

const triangles = (id: ShapeId) => meshes[id].position.length / 9
const span = (id: ShapeId, axis: number) => {
  const values = meshes[id].position.filter((_, i) => i % 3 === axis)
  return Math.max(...values) - Math.min(...values)
}

describe('파트 메시', () => {
  test('플레이어의 몸은 가까이서 사람으로 보이게 촘촘하되 10,400개를 넘지 않는다', () => {
    for (const job of JOB_IDS) {
      for (const head of HEAD_IDS) {
        const { parts } = bodyOf(job, head)
        const total = parts.reduce((sum, part) => sum + triangles(part.shape), 0)
        expect(total, `${job} ${head}`).toBeLessThanOrEqual(10_400)
      }
    }
  })

  const others = RIG_IDS.filter((id) => id !== 'player')
  test.each(others)('%s의 삼각형은 떼로 나와도 되는 만큼이다', (id) => {
    for (const { parts } of visualsOf(id)) {
      const total = parts.reduce((sum, part) => sum + triangles(part.shape), 0)
      expect(total).toBeLessThanOrEqual(id.startsWith('boss.') ? 8_000 : 3_000)
    }
  })

  test('외곽선과 실루엣의 성긴 껍데기는 적의 삼각형을 60퍼센트 이하로 줄이고 윤곽은 4 cm 안에서 지킨다', () => {
    const coarse = Object.fromEntries(
      SHAPE_IDS.map((id) => [id, buildPartMesh(id, PALETTE, 'shell')]),
    ) as Record<ShapeId, PartMeshData>
    for (const rig of RIG_IDS.filter((id) => id !== 'player')) {
      const { parts } = createVisual(rig)
      const full = parts.reduce((sum, part) => sum + triangles(part.shape), 0)
      const thin = parts.reduce((sum, part) => sum + coarse[part.shape].position.length / 9, 0)
      expect(thin / full, rig).toBeLessThanOrEqual(0.6)
    }
    for (const id of SHAPE_IDS) {
      for (let axis = 0; axis < 3; axis++) {
        const [a, b] = [meshes[id], coarse[id]].map(({ position }) => {
          const values = position.filter((_, i) => i % 3 === axis)
          return [Math.min(...values), Math.max(...values)]
        })
        expect(Math.abs(a[0] - b[0]), `${id} ${axis}`).toBeLessThan(0.04)
        // 자락의 윗단은 가슴 속에 묻혀 있어 성긴 껍데기에서 그리지 않는다
        if (id === 'shamblerDrape' && axis === 1) continue
        expect(Math.abs(a[1] - b[1]), `${id} ${axis}`).toBeLessThan(0.04)
      }
    }
  })

  test('윤곽 밑그림의 메시는 적의 삼각형을 줄이고 윤곽은 1.5 cm 안에서 지킨다', () => {
    const traced = Object.fromEntries(
      SHAPE_IDS.map((id) => [id, buildPartMesh(id, PALETTE, 'trace')]),
    ) as Record<ShapeId, PartMeshData>
    for (const rig of RIG_IDS.filter((id) => id !== 'player')) {
      const { parts } = createVisual(rig)
      const full = parts.reduce((sum, part) => sum + triangles(part.shape), 0)
      const thin = parts.reduce((sum, part) => sum + traced[part.shape].position.length / 9, 0)
      expect(thin / full, rig).toBeLessThanOrEqual(0.9)
    }
    for (const id of SHAPE_IDS) {
      for (let axis = 0; axis < 3; axis++) {
        const [a, b] = [meshes[id], traced[id]].map(({ position }) => {
          const values = position.filter((_, i) => i % 3 === axis)
          return [Math.min(...values), Math.max(...values)]
        })
        expect(Math.abs(a[0] - b[0]), `${id} ${axis}`).toBeLessThan(0.015)
        expect(Math.abs(a[1] - b[1]), `${id} ${axis}`).toBeLessThan(0.015)
      }
    }
  })

  test('종메와 뚜껑은 04의 10.5절 치수를 지킨다', () => {
    const length = span('hammerHandle', 1) + 0.25 + 0.25
    expect(length).toBeGreaterThan(1.3)
    expect(span('pickHead', 0)).toBeCloseTo(0.88, 1)
    expect(span('pickHead', 1)).toBeCloseTo(0.49, 1)
    expect(span('pickHead', 2)).toBeCloseTo(0.43, 1)
    expect(span('crucibleLid', 1)).toBeCloseTo(1.2, 1)
  })

  test('면이 바깥을 보게 감겨 부피가 양수다', () => {
    for (const id of SHAPE_IDS) {
      const { position: p } = meshes[id]
      let volume = 0
      for (let t = 0; t < p.length; t += 9) {
        volume +=
          p[t] * (p[t + 4] * p[t + 8] - p[t + 5] * p[t + 7]) -
          p[t + 1] * (p[t + 3] * p[t + 8] - p[t + 5] * p[t + 6]) +
          p[t + 2] * (p[t + 3] * p[t + 7] - p[t + 4] * p[t + 6])
      }
      expect(volume, id).toBeGreaterThan(0)
    }
  })

  test('균열은 적의 상체에만 있고, 공용 팔다리는 색을 인스턴스에서 받는다', () => {
    const glows = (id: ShapeId) =>
      meshes[id].smooth.some((value, i) => i % 4 === 3 && value === 127)
    expect(SHAPE_IDS.filter(glows).sort()).toEqual([
      'anvilBlock',
      'anvilFore',
      'bearerLamp',
      'bellowsPlate',
      'bellowsTorso',
      'cartBox',
      'chainerSpike',
      'chainerWeight',
      'charCrown',
      'charHead',
      'charTorso',
      'crabShell',
      'craneBill',
      'edgerBlade',
      'guardHelm',
      'handPalm',
      'hornCrown',
      'houndFore',
      'houndHead',
      'houndRear',
      'houndTail',
      'keeperChest',
      'keeperPot',
      'kindlerCan',
      'kindlerPoker',
      'lidbearerTorso',
      'logHeld',
      'lumpChest',
      'lungerFore',
      'lungerPlate',
      'millHub',
      'moldLeft',
      'moldRight',
      'needlerChest',
      'pickHead',
      'ratPot',
      'regionSlab',
      'regionStake',
      'ringerBell',
      'ringerCoat',
      'ringerHead',
      'shamblerChest',
      'shamblerHump',
      'slagBall',
      'sledgerBody',
      'sledgerHead',
      'sparkerPouch',
      'spewBelly',
      'spewHorn',
      'spewNeck',
      'stokerNozzle',
      'stokerPot',
      'stumpTrunk',
      'sweepHead',
      'tonguePlate',
      'tongueTorso',
      'urnBody',
      'wheeletHub',
    ])
    expect(meshes.thigh.normal.every((value, i) => i % 4 !== 3 || value === 127)).toBe(true)
  })
})
