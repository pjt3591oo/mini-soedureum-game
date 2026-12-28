import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import type { JobSpot } from '../../shared/jobStage.ts'
import { JOB_IDS } from '../../shared/jobs.ts'
import { FULL_CHAINS } from '../actors/rigs/chainer.ts'
import { bodyOf } from '../actors/rigs.ts'
import { mergeParts, PARTS } from './figure.ts'
import { applyFraming, frameFor, PLACES, spotOf, TALL } from './framing.ts'
import { createStance } from './stances.ts'

const RATIOS = [1280 / 720, 1600 / 900, 1920 / 1080, 2560 / 1080, 4 / 3]
const spot = (): JobSpot => ({ x: 0, top: 0, bottom: 0, half: 0 })

test('누구를 골라도 네 사람이 모두 화면에 들고 발이 글 위에 있다', () => {
  for (const aspect of RATIOS) {
    for (const reserved of [0.3, 0.43]) {
      for (const chosen of JOB_IDS) {
        const framing = frameFor(aspect, reserved, PLACES[chosen].out.x)
        const spots = JOB_IDS.map((job) => {
          const { x, z } = job === chosen ? PLACES[job].out : PLACES[job].rest
          const out = spot()
          spotOf(framing, x, z, out)
          return out
        })
        for (const { x, top, bottom, half } of spots) {
          expect(x - half).toBeGreaterThan(0)
          expect(x + half).toBeLessThan(1)
          expect(top).toBeGreaterThan(0.05)
          expect(bottom).toBeLessThan(1 - reserved)
        }
        // 왼쪽부터 차례로 서고 가운데가 겹치지 않는다
        for (let i = 1; i < spots.length; i++) {
          expect(spots[i].x - spots[i - 1].x).toBeGreaterThan(spots[i].half)
        }
      }
    }
  }
})

test('단추의 자리가 카메라가 그리는 자리와 같다', () => {
  const camera = new PerspectiveCamera(30, 1, 0.5, 40)
  const framing = frameFor(16 / 9, 0.34, PLACES['job.edge'].out.x)
  applyFraming(camera, framing)
  const { x, z } = PLACES['job.chain'].rest
  const out = spot()
  spotOf(framing, x, z, out)
  const head = new Vector3(x, TALL, z).project(camera)
  const feet = new Vector3(x, 0, z).project(camera)
  expect(head.x / 2 + 0.5).toBeCloseTo(out.x, 5)
  expect(0.5 - head.y / 2).toBeCloseTo(out.top, 5)
  expect(0.5 - feet.y / 2).toBeCloseTo(out.bottom, 5)
})

test('직업마다 한 벌이 셰이더의 파트 상한에 든다', () => {
  for (const job of JOB_IDS) {
    const { parts } = bodyOf(job, 'head.broad')
    expect(parts.length, job).toBeLessThanOrEqual(PARTS)
    const { array } = mergeParts(parts, job).getAttribute('aPart')
    expect(new Set(array).size, job).toBe(parts.length)
  }
  expect(FULL_CHAINS[0].parts.length).toBeLessThanOrEqual(PARTS)
})

test('나선 사람은 동작을 되풀이하고, 움직임을 줄이면 서 있기만 한다', () => {
  for (const job of JOB_IDS) {
    for (const calm of [false, true]) {
      const stance = createStance(job, 1, calm)
      let landed = 0
      for (let i = 0; i < 60 * 14; i++) {
        stance.update(1 / 60, 1, 1, 0, 0)
        if (stance.landed) landed += 1
        expect(stance.pose.every(Number.isFinite), job).toBe(true)
      }
      if (calm) expect(landed, job).toBe(0)
      else expect(landed, job).toBeGreaterThanOrEqual(2)
    }
  }
})
