import { describe, expect, test } from 'vitest'
import { displayColor, displayValue, luminance, type Rgb } from '../post/toneMap.ts'
import { createSmooth, type FrameTarget } from './smooth.ts'

const target = (over: Partial<FrameTarget>): FrameTarget => ({
  heat: 0,
  lightRadius: 6,
  sootStage: 3,
  restored: false,
  readable: false,
  ...over,
})
const rgb = (color: Float32Array): Rgb => [color[0], color[1], color[2]]

/** 달빛을 받는, 빛 없는 돌 지면의 출력 명도 */
function groundValue(over: Partial<FrameTarget>): number {
  const smooth = createSmooth()
  smooth.update(target(over), 0, true)
  const sum = [0, 1, 2].map((c) => 0.11 * (smooth.ambient[c] + smooth.moon[c]))
  return Math.round(displayValue(displayColor([sum[0], sum[1], sum[2]])))
}

describe('화면 값', () => {
  test.each([
    [3, 26, 29],
    [2, 29, 32],
    [1, 32, 35],
    [0, 35, 38],
  ] as const)('그을음 단 %i의 빛 없는 지면은 %i / %i이다(05의 9.1절)', (sootStage, dark, lit) => {
    expect(Math.abs(groundValue({ sootStage }) - dark)).toBeLessThanOrEqual(1)
    expect(Math.abs(groundValue({ sootStage, restored: true }) - lit)).toBeLessThanOrEqual(1)
  })

  test('종메 빛의 휘도는 열기와 상관없이 같다', () => {
    const smooth = createSmooth()
    for (const heat of [0, 20, 37, 50, 62, 81, 100]) {
      smooth.update(target({ heat }), 0, true)
      expect(luminance(rgb(smooth.bell))).toBeCloseTo(0.025 / 0.11, 6)
    }
  })

  test('처음에는 곧바로, 그 뒤에는 0.12초의 시간 상수로 따라간다', () => {
    const smooth = createSmooth()
    smooth.update(target({ heat: 50, lightRadius: 8.5 }), 0, false)
    expect(smooth.radius).toBe(8.5)
    smooth.update(target({ heat: 50, lightRadius: 9.5 }), 0.12, false)
    expect(smooth.radius).toBeCloseTo(8.5 + (1 - Math.exp(-1)), 6)
  })

  test('담금의 암전은 0.15초에 곧게 내려가고 다시 오르지 않는다', () => {
    const smooth = createSmooth()
    smooth.update(target({ heat: 100, lightRadius: 11 }), 0, true)
    smooth.quench(0, 0.15)
    const radii = [0.05, 0.1, 0.15, 0.2].map((now) => {
      smooth.update(target({}), now, false)
      return smooth.radius
    })
    expect(radii[0]).toBeCloseTo(11 - 5 / 3, 6)
    expect(radii[1]).toBeCloseTo(11 - 10 / 3, 6)
    expect(radii[2]).toBeCloseTo(6, 6)
    expect(radii[3]).toBeCloseTo(6, 6)
    expect(smooth.heat).toBeCloseTo(0, 6)
  })

  test('꽂은 지 0.05초 뒤에 처음 그려도 암전은 시작에서 잰 만큼만 나아간다', () => {
    const smooth = createSmooth()
    smooth.update(target({ heat: 100, lightRadius: 11 }), 10, true)
    smooth.quench(10, 0.15)
    smooth.update(target({}), 10.05, false)
    expect(smooth.radius).toBeCloseTo(11 - 5 / 3, 6)
  })

  test('담근 뒤의 한 장면으로 시작하면 곧바로 목표에 선다', () => {
    const smooth = createSmooth()
    smooth.quench(0, 0.15)
    smooth.update(target({}), 0.15, true)
    expect(smooth.radius).toBe(6)
  })

  test('단이 바뀌는 도중에 되돌아가도 화면의 값에서 이어진다', () => {
    const smooth = createSmooth()
    smooth.update(target({}), 0, false)
    smooth.update(target({ sootStage: 2 }), 2, false)
    const middle = smooth.fogStart
    expect(middle).toBeCloseTo(8, 5)
    smooth.update(target({}), 2, false)
    expect(smooth.fogStart).toBeCloseTo(middle, 5)
    smooth.update(target({}), 6, false)
    expect(smooth.fogStart).toBeCloseTo(7, 5)
  })
})
