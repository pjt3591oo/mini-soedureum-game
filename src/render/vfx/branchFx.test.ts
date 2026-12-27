import { expect, test } from 'vitest'
import { BRANCH_C } from '../../data/branches.ts'
import type { SkillId } from '../../shared/ids.ts'
import type { RenderView } from '../types.ts'
import { createBranchFx } from './branchFx.ts'
import type { UniqueKit } from './uniqueFx.ts'

function setUp() {
  const marks: { kind: string; x: number; z: number; long: number }[] = []
  const streaks: { kind: string; to: [number, number] }[] = []
  const fx = createBranchFx({
    marks: {
      add: (kind: string, _t: number, _l: number, at: { x: number; z: number; long: number }) =>
        marks.push({ kind, x: at.x, z: at.z, long: at.long }),
      put: (kind: string, at: { x: number; z: number; long: number }) =>
        marks.push({ kind, x: at.x, z: at.z, long: at.long }),
    },
    streaks: {
      add: (kind: string, ...n: number[]) => {
        streaks.push({ kind, to: [n[5], n[7]] })
        return {}
      },
      put: (kind: string, ...n: number[]) => streaks.push({ kind, to: [n[3], n[5]] }),
    },
    ...{ heightAt: () => 0, glow: () => {}, jet: () => {} },
  } as unknown as UniqueKit)
  const draw = (tick: number, field: object, me = { x: 0, z: 0 }) => {
    marks.length = streaks.length = 0
    const base = {
      alive: true,
      gen: 1,
      heated: false,
      x: 0,
      z: 0,
      facing: 0,
      left: 100,
      total: 200,
    }
    const view = {
      ...{ time: { tick, worldTickAge: 0, worldTickSpan: 1 }, player: me, enemies: [] },
      branchFields: [{ ...base, radius: 3, count: 0, ...field }],
    }
    fx.draw(view as unknown as RenderView, tick + 1, me.x, me.z)
    return { marks: [...marks], streaks: [...streaks] }
  }
  return { draw }
}

test('도는 불똥과 날은 뷰가 준 각과 반경에 놓이고 몸을 따른다', () => {
  const { draw } = setUp()
  for (const [skill, kind, count] of [
    ['skill.sparkCast', 'fireball', 5],
    ['skill.bladeFan', 'blade', 6],
  ] as [SkillId, string, number][]) {
    const me = { x: 7, z: -2 }
    const heads = draw(5, { skill, count, facing: 0.4 }, me).streaks.filter((e) => e.kind === kind)
    expect(heads).toHaveLength(count)
    heads.forEach(({ to: [x, z] }, i) => {
      const turn = 0.4 + (i * 2 * Math.PI) / count
      expect(x).toBeCloseTo(me.x + 3 * Math.cos(turn), 5)
      expect(z).toBeCloseTo(me.z + 3 * Math.sin(turn), 5)
    })
  }
})

test('던진 회오리는 나와 상관없이 제자리에서 돌고, 테가 판정의 반경이다', () => {
  const { draw } = setUp()
  const field = { skill: 'skill.chainWhirl', x: 9, z: 4, radius: BRANCH_C.chainWhirl.radius }
  const { marks, streaks } = draw(5, field, { x: 0, z: 0 })
  expect(marks).toEqual([{ kind: 'whirl', x: 9, z: 4, long: BRANCH_C.chainWhirl.radius }])
  for (const { kind, to } of streaks) {
    if (kind !== 'weight') continue
    const away = Math.hypot(to[0] - 9, to[1] - 4)
    expect(away).toBeGreaterThan(3.4)
    expect(away).toBeLessThanOrEqual(BRANCH_C.chainWhirl.radius + 0.1)
  }
})

test('튀는 쇳물은 끝나는 틱에 닿을 자리에 있다', () => {
  const { draw } = setUp()
  const field = { skill: 'skill.slagThrow', to: { x: 3, z: 1 }, left: 1, total: 14 }
  // 왼쪽 틱이 1 남았고 한 틱을 더 그리면 끝이다
  const [drop] = draw(5, field).streaks
  expect(drop.to[0]).toBeCloseTo(3, 5)
  expect(drop.to[1]).toBeCloseTo(1, 5)
})
