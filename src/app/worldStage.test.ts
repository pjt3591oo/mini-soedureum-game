import { describe, expect, test } from 'vitest'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import { parseUrlParams, type WorldParams } from './urlParams.ts'
import { createWorldStage } from './worldStage.ts'

const open = (search: string) =>
  createWorldStage(parseUrlParams(`?scenario=world${search}`) as WorldParams)

describe('시험용 월드', () => {
  test('곁종에 다가가면 그 구역만 그 틱에 켜진다', () => {
    const { sim, world } = open('')
    const [{ id, bell }, other] = world.districts
    expect(Object.values(sim.view.world.districts).every((tick) => tick === null)).toBe(true)
    sim.step([])
    sim.applyPaused([{ type: 'debug', op: 'teleport', x: bell.x + 2, z: bell.z }])
    sim.step([])
    expect(sim.view.world.districts[id]).toBe(sim.view.time.tick)
    expect(sim.view.world.districts[other.id]).toBeNull()
    // 나머지 뷰는 sim의 것이다
    expect(sim.view.world.sootStage).toBe(3)
    expect(sim.view.player.x).toBeCloseTo(bell.x + 2, 0)
  })

  test('restored=1이면 파동이 끝난 지 오래다', () => {
    const { sim } = open('&restored=1')
    const ticks = Object.values(sim.view.world.districts)
    expect(ticks).toHaveLength(5)
    for (const tick of ticks) expect(tick).toBe(-1000 * TICKS_PER_SEC)
  })

  test('등은 구역마다 있고 구역의 경계에서 8 m 안에는 없다', () => {
    const { world } = open('')
    const lamps = world.terrain?.lamps ?? []
    const at = (x: number, z: number) => {
      const chunk = Math.floor(z / 64) * 16 + Math.floor(x / 64)
      return world.districts.find(({ chunks }) => chunks.includes(chunk))?.id
    }
    expect(new Set(lamps.map(({ x, z }) => at(x, z))).size).toBeGreaterThanOrEqual(4)
    for (const { x, z } of lamps) {
      for (const d of [-8, 8]) {
        expect(at(x + d, z)).toBe(at(x, z))
        expect(at(x, z + d)).toBe(at(x, z))
      }
    }
  })
})
