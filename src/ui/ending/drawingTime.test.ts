import { expect, test } from 'vitest'
import { ENDING_CHORD, SIDE_BELLS } from '../../data/bellNotes.ts'
import { GREAT_BELL } from '../../data/world/courtyardTerrain.ts'
import { findPoi, STAGE_MAPS } from '../../data/world/stages/index.ts'
import { STAGE_IDS } from '../../shared/stages.ts'
import { turnToScreen } from '../map/mapSpace.ts'
import { fitOf } from './drawing.ts'
import {
  ALL_BELLS,
  createRing,
  dawnOf,
  ENDING_TIMES,
  litBells,
  onPlan,
  PLAN_CORNERS,
} from './drawingTime.ts'

test('시간표는 소리의 화음과 같고 모두 16초다', () => {
  expect([ENDING_TIMES.out, ENDING_TIMES.swept]).toEqual([
    ENDING_CHORD.start,
    ENDING_CHORD.together,
  ])
  expect(ENDING_TIMES.dawned).toBe(16)
})

test('새벽빛은 0구 20%에서 모두 80%까지 고르게 오른다', () => {
  const steps = Array.from({ length: ALL_BELLS + 1 }, (_, bells) => dawnOf(bells))
  expect([steps[0], steps[ALL_BELLS]]).toEqual([0.2, 0.8])
  for (let i = 1; i < steps.length; i++)
    expect(steps[i] - steps[i - 1]).toBeCloseTo(0.6 / ALL_BELLS)
})

test('어느 종을 울렸든 고리가 지난 뒤에 제 음으로 켜지고, 고리는 골짜기 끝까지 간다', () => {
  const all = SIDE_BELLS.map(({ poi }) => poi)
  // 하나씩, 앞에서부터, 뒤에서부터, 듬성듬성
  const some = all.flatMap((poi, i) => [
    [poi],
    all.slice(0, i),
    all.slice(i),
    all.filter((_, k) => k % (i + 2) === 0),
  ])
  for (const rung of some) {
    const lit = litBells(rung)
    expect(lit.map(({ poi }) => poi)).toEqual(rung)
    const reach = createRing(GREAT_BELL, ENDING_TIMES, lit, PLAN_CORNERS)
    for (const { at, seconds } of lit) {
      const far = Math.hypot(at.x - GREAT_BELL.x, at.z - GREAT_BELL.z)
      expect(reach(seconds)).toBeGreaterThanOrEqual(far - 1e-6)
    }
    expect(reach(ENDING_TIMES.out)).toBe(0)
    expect(reach(ENDING_TIMES.swept)).toBeGreaterThan(720)
  }
})

test('결과가 놓일 자리만큼 비켜도 도면은 화면 안에 남는다', () => {
  for (const [width, height] of [
    ...([
      [1280, 720],
      [1920, 1080],
      [1440, 900],
      [1024, 768],
      [2560, 1080],
    ] as const),
  ]) {
    const { across, slide } = fitOf(width, height)
    expect(across).toBeGreaterThan(height * 0.6)
    expect(width / 2 - slide - across / 2).toBeGreaterThanOrEqual(0)
  }
})

test('엔딩의 도면에서 여섯 땅은 서로 겹치지 않는다', () => {
  // 돌려 놓은 땅은 제 좌표로는 반듯한 네모다
  const boxes = STAGE_IDS.map((id) => {
    const { size } = STAGE_MAPS[id].layout
    return { from: onPlan(id, { x: 0, z: 0 }), to: onPlan(id, { x: size, z: size }) }
  })
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) {
      const apart = Math.max(
        ...[b.from.x - a.to.x, a.from.x - b.to.x, b.from.z - a.to.z, a.from.z - b.to.z],
      )
      expect(apart).toBeGreaterThan(20)
    }
  })
  // 처음 울린 종은 가운데의 아래에 놓인다
  const first = onPlan('stage.pond', findPoi('poi.sluiceBell')?.poi.at ?? { x: 0, z: 0 })
  expect(turnToScreen(first.x - 512, first.z - 512).y).toBeGreaterThan(400)
})
