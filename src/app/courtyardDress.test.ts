import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { CASTING_RUNS, GREAT_BELL } from '../data/world/courtyardTerrain.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import { FOUNDRY_CENTER, VALLEY_TERRAINS, WALL_RADIUS } from '../data/world/valleyTerrain.ts'
import { RUN_LEAST, RUN_REACH, runShare, yardShare } from '../render/build/foundryFloor.ts'
import { CAMERA_PITCH } from '../shared/camera.ts'
import { toRadians } from '../shared/math.ts'
import { generateWorld } from '../sim/world/generate.ts'
import { cathedralRuins, foundryFloor } from './courtyardDress.ts'

const floor = foundryFloor(VALLEY_LAYOUT)
if (!floor) throw new Error('안뜰이 없다')

describe('안뜰의 바닥', () => {
  test('먼동종이 없는 배치에는 안뜰도 없다', () => {
    expect(foundryFloor({ ...VALLEY_LAYOUT, pois: [] })).toBeUndefined()
  })

  test('줄기의 한가운데가 가장 크고, 멀어지면 바닥값이며, 담장 너머는 0이다', () => {
    for (const run of CASTING_RUNS) {
      for (const { x, z } of run) expect(runShare(floor, x, z)).toBeCloseTo(1)
    }
    expect(runShare(floor, 512, 580)).toBeCloseTo(RUN_LEAST)
    expect(runShare(floor, 512, 512 + WALL_RADIUS + 20)).toBe(0)
    expect(runShare(floor, 512, 100)).toBe(0)
  })

  test('섞이는 폭 안에는 늘 줄기의 값이 있다', () => {
    for (let i = 0; i < 360; i += 5) {
      const angle = (i / 180) * Math.PI
      for (const away of [0, 60, WALL_RADIUS - 3, WALL_RADIUS, WALL_RADIUS + 3]) {
        const x = FOUNDRY_CENTER.x + away * Math.cos(angle)
        const z = FOUNDRY_CENTER.z + away * Math.sin(angle)
        if (yardShare(floor, x, z) > 0) {
          expect(runShare(floor, x, z)).toBeGreaterThanOrEqual(RUN_LEAST - 1e-9)
        }
      }
    }
    expect(yardShare(floor, GREAT_BELL.x, GREAT_BELL.z)).toBe(1)
  })

  test('셰이더의 상수와 같다', () => {
    const source = readFileSync(
      new URL('../render/shaders/foundryGround.glsl', import.meta.url),
      'utf8',
    )
    const read = (name: string) =>
      Number(new RegExp(`float ${name} = ([\\d.]+);`).exec(source)?.[1])
    expect(read('RUN_REACH')).toBe(RUN_REACH)
    expect(read('RUN_LEAST')).toBe(RUN_LEAST)
  })
})

describe('담장 위에 남은 성당', () => {
  const made = generateWorld(VALLEY_LAYOUT, { terrains: VALLEY_TERRAINS })
  const { blocked, heightAt, spawns, structures } = made
  const { size } = VALLEY_LAYOUT
  const ruins = cathedralRuins(VALLEY_LAYOUT, { size, blocked, heightAt }, spawns)

  test('막힌 띠 안에만 서고 걷는 땅에 걸치지 않는다', () => {
    expect(ruins.length).toBeGreaterThan(12)
    expect(new Set(ruins.map(({ kind }) => kind)).size).toBeGreaterThanOrEqual(4)
    for (const { x, z, facing, width } of ruins) {
      for (const side of [-0.5, 0, 0.5]) {
        const at = [z + side * width * Math.sin(facing), x + side * width * Math.cos(facing)]
        expect(blocked[Math.floor(at[0]) * size + Math.floor(at[1])]).not.toBe(0)
      }
    }
  })

  /** 카메라는 남서쪽에서 46도로 내려다본다. 서 있는 것은 북동쪽으로 높이 ÷ tan 46°만큼을 가린다 */
  const covers = (each: { x: number; z: number; width: number; depth: number; height: number }) => {
    const half = Math.max(each.width, each.depth) / 2
    return ({ x, z }: { x: number; z: number }) => {
      const [dx, dz] = [x - each.x, z - each.z]
      const behind = (dx - dz) * Math.SQRT1_2
      const aside = Math.abs((dx + dz) * Math.SQRT1_2)
      return behind > 0 && behind < each.height / Math.tan(toRadians(CAMERA_PITCH)) && aside < half
    }
  }

  test('2 m가 넘는 것이 안뜰과 담장 너머의 무리를 가리지 않는다', () => {
    const inYard = structures.filter(
      ({ x, z, height }) =>
        height > 2 && Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z) < WALL_RADIUS - 3,
    )
    expect(inYard.length).toBeGreaterThan(20)
    for (const each of [...inYard, ...ruins]) expect(spawns.filter(covers(each))).toEqual([])
  })
})
