import { type InstancedBufferGeometry, type Mesh, Scene } from 'three'
import { expect, test } from 'vitest'
import { UNIQUE_IDS } from '../../data/uniques.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { RenderView } from '../types.ts'
import { createJobFx } from './jobFx.ts'
import { JOB_MARK } from './jobMarks.ts'
import { STREAK } from './jobStreaks.ts'

const NEW = UNIQUE_IDS.slice(UNIQUE_IDS.indexOf('unique.craterHead'))

function setUp() {
  const scene = new Scene()
  const fx = createJobFx(scene, {} as SharedUniforms, () => 0)
  const [marks, streaks] = scene.children as Mesh<InstancedBufferGeometry>[]
  const kinds = (mesh: Mesh<InstancedBufferGeometry>, name: string) =>
    Array.from({ length: mesh.geometry.instanceCount }, (_, i) =>
      mesh.geometry.getAttribute(name).getW(i),
    )
  let bursts = 0
  return {
    ...{ scene, fx, marks, streaks },
    burst: () => {
      bursts += 1
    },
    seen: () => ({ marks: kinds(marks, 'iPlace'), streaks: kinds(streaks, 'iTo'), bursts }),
  }
}
const viewOf = (tick: number, more: object = {}, effects: object[] = []) =>
  ({
    time: { tick, worldTickAge: 0, worldTickSpan: 1 },
    player: { x: 0, z: 0, px: 0, pz: 0, facing: 0, heat: 300, alive: true, motion: 'idle' },
    ...{ projectiles: [], enemies: [], jobFields: [] },
    run: { job: 'job.chain', growth: { effects } },
    ...more,
  }) as unknown as RenderView
const fired = (unique: UniqueId, tick: number, more: object = {}) =>
  ({ type: 'uniqueFired', unique, tick, x: 1, z: 1, ...more }) as never
const circle = { shape: { kind: 'circle', radius: 3 }, facing: 0 }
const foe = { alive: true, gen: 1, x: 3, z: 0, px: 3, pz: 0 }

test('새 이름쇠 스물넷은 저마다 그림이 있고, 옛 열셋은 옛 고리에 맡긴다', () => {
  expect(NEW).toHaveLength(24)
  for (const unique of UNIQUE_IDS) {
    const { fx, burst, seen } = setUp()
    fx.uniques.fell({ type: 'enemyDied', tick: 9, x: 3, z: 0 } as never)
    const push = fx.uniques.fired(fired(unique, 10, circle), viewOf(10), burst)
    if (!NEW.includes(unique)) {
      expect(push, unique).toBeNull()
      continue
    }
    expect(push, unique).toBeGreaterThanOrEqual(0)
    // 몸으로 모이는 것은 쓰러진 사건을 다 받은 다음 프레임부터 보인다
    fx.update(viewOf(11), 0)
    fx.update(viewOf(12), 0)
    const { marks, streaks, bursts } = seen()
    expect(marks.length + streaks.length + bursts, unique).toBeGreaterThan(0)
  }
})

test('불씨와 쇳조각은 방금 쓰러진 자리에서만 온다', () => {
  const count = (died: number) => {
    const { fx, burst, seen } = setUp()
    fx.uniques.fired(fired('unique.scrapEater', 40), viewOf(40), burst)
    // 쓰러진 사건이 뒤에 와도 잇는다
    fx.uniques.fell({ type: 'enemyDied', tick: died, x: 3, z: 0 } as never)
    fx.update(viewOf(41), 0)
    fx.update(viewOf(42), 0)
    return seen().streaks.filter((kind) => kind === STREAK.scrap).length
  }
  expect(count(40)).toBe(1)
  expect(count(10)).toBe(0)
})

test('걸려 있는 동안 발밑에 돌고, 모인 힘의 겹이 셰이더까지 간다', () => {
  const { fx, marks, seen } = setUp()
  const effect = { left: 100, left01: 0.5, stacks: 7 }
  const effects = ['boon.gatheredForce', 'boon.nightSoles', 'boon.oldName']
  const view = viewOf(
    5,
    {},
    effects.map((id) => ({ ...effect, id })),
  )
  fx.update(view, 0)
  expect(seen().marks).toEqual([JOB_MARK.force, JOB_MARK.night, JOB_MARK.name])
  expect(marks.geometry.getAttribute('iSize').getW(0)).toBe(7)
})

test('이름쇠가 바꾼 장판과 실금이 간 적이 보인다', () => {
  const { fx, seen } = setUp()
  const field = {
    ...{ alive: true, heated: false, x: 0, z: 0, facing: 0, left: 100, total: 180 },
    ...{ gen: 1, branch: null, radius: 5 },
  }
  const jobFields = [
    { ...field, skill: 'skill.steamBurst', unique: 'unique.lingeringSteam' },
    { ...field, skill: 'skill.ironBind', unique: 'unique.nailedNet' },
  ]
  const enemies = [{ ...foe, thinCrack: 100 }, foe]
  fx.update(viewOf(5, { jobFields, enemies }), 0)
  const { marks, streaks } = seen()
  expect(marks.toSorted()).toEqual([JOB_MARK.steamRing, JOB_MARK.nails, JOB_MARK.net].toSorted())
  expect(streaks).toEqual([STREAK.cut])
})

test('떼를 한꺼번에 쳐도 칸을 넘지 않고 드로우콜은 둘이다', () => {
  const { fx, burst, scene, marks, streaks } = setUp()
  for (let i = 0; i < 60; i++) {
    for (const unique of NEW) fx.uniques.fired(fired(unique, 10, circle), viewOf(10), burst)
  }
  fx.update(
    viewOf(12, { enemies: Array.from({ length: 80 }, () => ({ ...foe, thinCrack: 9 })) }),
    0,
  )
  expect(marks.geometry.instanceCount).toBeLessThanOrEqual(48)
  expect(streaks.geometry.instanceCount).toBeLessThanOrEqual(384)
  expect(scene.children).toHaveLength(2)
})
