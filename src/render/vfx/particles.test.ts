import { describe, expect, test } from 'vitest'
import { CAMERA_PITCH } from '../../shared/camera.ts'
import type { ParticleBurst } from '../types.ts'
import { type Grain, grainsOf, jetsOf, secondVeilOf } from './particles.ts'

const PITCH = (CAMERA_PITCH * Math.PI) / 180

const burst = (over: Partial<ParticleBurst> = {}): ParticleBurst => ({
  id: 3,
  kind: 'steam',
  bornTick: 600,
  lifeTicks: 60,
  x: 10,
  y: 0,
  z: 20,
  radius: 6,
  count: 60,
  ...over,
})

// particle.vert와 particle.frag의 식. 잡음은 평균으로 본다
function thickest(ring: readonly Grain[], tick: number, jets: readonly Grain[] = []): number {
  const t = tick / 60
  const step = (from: number, to: number, x: number) => {
    const k = Math.min(Math.max((x - from) / (to - from), 0), 1)
    return k * k * (3 - 2 * k)
  }
  const puffAt = (drag: number) => (grain: Grain) => {
    const x = Math.min(t / grain.life, 1)
    const gone = (1 - Math.exp(-drag * t)) / drag
    return {
      x: grain.x - 10 + grain.vx * gone,
      z: grain.z - 20 + grain.vz * gone,
      half: (grain.start + (grain.end - grain.start) * x * (2 - x)) / 2,
      alpha: grain.bright * step(0, 0.16, x) * (1 - step(0.33, 1, x)),
    }
  }
  const puffs = [...ring.map(puffAt(9)), ...jets.map(puffAt(6))]
  let most = 0
  for (let z = -6; z <= 6; z += 0.25) {
    for (let x = -6; x <= 6; x += 0.25) {
      let clear = 1
      for (const puff of puffs) {
        // 화면을 보는 판은 지면을 시선 방향으로 1 / sin 46°만큼 길게 덮는다
        const d = Math.hypot(x - puff.x, (z - puff.z) * Math.sin(PITCH)) / puff.half
        clear *= 1 - puff.alpha * (1 - step(0.35, 1, d)) * (1 - step(0.75, 1, d))
      }
      most = Math.max(most, 1 - clear)
    }
  }
  return most
}

describe('입자 묶음', () => {
  test('같은 묶음은 같은 입자가 되고 id가 다르면 달라진다', () => {
    expect([...grainsOf(burst())]).toEqual([...grainsOf(burst())])
    expect([...grainsOf(burst())]).not.toEqual([...grainsOf(burst({ id: 4 }))])
  })

  test.each(['steam', 'spark', 'rustChip', 'dust', 'ash', 'flame', 'smoke'] as const)(
    '%s는 묶음의 반경과 수명을 넘지 않는다',
    (kind) => {
      const grains = [...grainsOf(burst({ kind }))]
      expect(grains).toHaveLength(60)
      for (const { x, z, life } of grains) {
        expect(Math.hypot(x - 10, z - 20)).toBeLessThanOrEqual(6)
        expect(life).toBeLessThanOrEqual(1)
        expect(life).toBeGreaterThan(0)
      }
    },
  )

  test('담금 증기는 폭발 반경 6 m까지 20틱에 거의 다 퍼지고 높이가 1.2 m를 넘지 않는다', () => {
    const drag = 9
    const seconds = 20 / 60
    let far = 0
    for (const { vx, vy, vz, end } of grainsOf(burst())) {
      const gone = (1 - Math.exp(-drag * seconds)) / drag
      far = Math.max(far, Math.hypot(vx, vz) * gone + end / 2)
      // 판은 화면을 보고 눕는다. 세로로는 지름 × cos 46°를 차지하고 아래쪽이 지면에 닿게 띄운다
      const half = (end / 2) * Math.cos(PITCH)
      expect(Math.max(vy / drag, half) + half).toBeLessThanOrEqual(1.25)
    }
    expect(far).toBeGreaterThan(5.4)
    expect(far).toBeLessThanOrEqual(6)
  })
  test.each([
    [9, 6, 60],
    [14, 6, 60],
    [20, 6, 60],
    [45, 6, 60],
    [9, 3, 80],
    [20, 3, 80],
    [20, 2, 100],
    [9, 6, 85],
    [20, 6, 85],
  ])('증기의 합친 불투명도는 %i틱, 반경 %i m, %i장에서 35퍼센트 이하다', (tick, radius, count) => {
    const most = thickest([...grainsOf(burst({ radius, count }))], tick)
    expect(most).toBeLessThanOrEqual(0.35)
    if (tick === 20) expect(most).toBeGreaterThan(0.15)
  })

  test.each([5, 9, 14, 20, 40])(
    '%i틱에 솟는 김을 고리에 더해도 35퍼센트와 1.2 m 안이다',
    (tick) => {
      const jets = [...jetsOf(10, 0, 20, 600)]
      expect(thickest([...grainsOf(burst())], tick, jets)).toBeLessThanOrEqual(0.35)
      // 완전 담금은 7틱 뒤에 둘째 겹이 더 온다
      const second = [...secondVeilOf(10, 0, 20, 6, 600)]
      expect(second.length).toBeGreaterThan(0)
      for (const { y, vy, end } of [...jets, ...second]) {
        expect(y + vy / 6 + (end / 2) * Math.cos(PITCH)).toBeLessThanOrEqual(1.2)
      }
    },
  )
})
