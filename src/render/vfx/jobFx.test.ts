import { type InstancedBufferGeometry, type Mesh, Scene, type ShaderMaterial } from 'three'
import { expect, test } from 'vitest'
import { JOBS, jobHead } from '../../data/jobs.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import { createJobFx } from './jobFx.ts'
import { JOB_MARK } from './jobMarks.ts'
import { STREAK } from './jobStreaks.ts'

const flat = () => 0
const none = () => {}
type Fx = ReturnType<typeof createJobFx>

function setUp() {
  const scene = new Scene()
  const fx = createJobFx(scene, {} as SharedUniforms, flat)
  const [marks, streaks] = scene.children as Mesh<InstancedBufferGeometry, ShaderMaterial>[]
  /** 그린 칸마다 [종류, 길이, 갈래] */
  const drawn = () =>
    Array.from({ length: marks.geometry.instanceCount }, (_, i) => [
      marks.geometry.getAttribute('iPlace').getW(i),
      marks.geometry.getAttribute('iSize').getX(i),
      marks.geometry.getAttribute('iSize').getW(i),
    ])
  return { fx, marks, streaks, drawn }
}
const viewOf = (tick: number, more: { motion?: string; jobFields?: object[] } = {}) =>
  ({
    time: { tick, worldTickAge: 0, worldTickSpan: 1 },
    player: {
      x: 0,
      z: 0,
      px: 0,
      pz: 0,
      facing: 0,
      heat: 300,
      alive: true,
      motion: 'idle',
      ...more,
    },
    projectiles: [],
    enemies: [],
    jobFields: more.jobFields ?? [],
    run: { job: 'job.bellows' },
  }) as unknown as RenderView

const strike = (fx: Fx, skill: string, tick: number, branch: 0 | 1 | 2) => {
  const at = { tick, x: 0, z: 0, facing: 0 }
  fx.used({ type: 'skillUsed', skill, heated: false, ...at } as never, branch, none)
  fx.struck(
    { type: 'skillStruck', skill, shape: { kind: 'circle', radius: 5 }, ...at } as never,
    branch,
    none,
  )
}

test('불줄기의 자국은 판정 틱에 판정의 길이로 남고, 벽에서 짧아지면 함께 짧아진다', () => {
  const { shape } = JOBS['job.bellows'].heavy
  const light = jobHead('job.bellows', 'head.pick').light[0]
  if (shape.kind !== 'lane' || light.kind !== 'lane') throw new Error('불줄기는 띠다')
  const cases = [
    ['heavy', undefined, shape.length],
    ['light', undefined, light.length],
    ['light', 2.5, 2.5],
  ] as const
  for (const [kind, reach, long] of cases) {
    const { fx, drawn } = setUp()
    const motion = kind === 'heavy' ? 'heavy' : 'light1'
    const event = { type: 'swingStarted', kind, step: 0, head: 'head.pick', tick: 10, hitTicks: 6 }
    fx.swing({ ...event, reach } as never, 'job.bellows')
    fx.update(viewOf(15, { motion }), 0)
    expect(drawn()).toEqual([])
    fx.update(viewOf(16, { motion }), 0)
    expect(drawn()).toEqual([[JOB_MARK.scorch, expect.closeTo(long, 5), expect.any(Number)]])
  }
})

test('끊긴 휘두름과 담금장이의 휘두름은 자국을 남기지 않는다', () => {
  for (const [job, motion] of [
    ['job.bellows', 'dodge'],
    ['job.quencher', 'light1'],
  ] as const) {
    const { fx, drawn } = setUp()
    const event = { type: 'swingStarted', kind: 'light', step: 0, head: 'head.pick' }
    fx.swing({ ...event, tick: 10, hitTicks: 6 } as never, job)
    fx.update(viewOf(16, { motion }), 0)
    expect(drawn()).toEqual([])
  }
})

test('갈래는 셰이더까지 간다', () => {
  for (const skill of ['skill.leapSlam', 'skill.steamBurst', 'skill.bladeFan']) {
    const branches = ([0, 1, 2] as const).map((branch) => {
      const { fx, drawn } = setUp()
      strike(fx, skill, 10, branch)
      fx.update(viewOf(20), 0)
      return drawn()[0][2]
    })
    expect(branches).toEqual([0, 1, 2])
  }
})

test('아무리 겹쳐도 만들어 둔 칸을 넘지 않고, 드로우콜은 둘이다', () => {
  const { fx, marks, streaks } = setUp()
  const field = { alive: true, heated: true, x: 0, z: 0, facing: 0, left: 100, total: 200 }
  const jobFields = Array.from({ length: 12 }, (_, i) => ({
    ...{ ...field, gen: i, branch: 'b', radius: 6 },
    skill: ['skill.fireWall', 'skill.emberRain', 'skill.ironBind', 'skill.chainWhirl'][i % 4],
  }))
  for (let i = 0; i < 200; i++) strike(fx, 'skill.edgeFlurry', 10, 1)
  const room = [marks, streaks].map((mesh) => mesh.geometry.getAttribute('iPlace')?.count)
  fx.update(viewOf(14, { jobFields }), 0)
  expect(marks.geometry.instanceCount).toBeLessThanOrEqual(48)
  expect(streaks.geometry.instanceCount).toBeLessThanOrEqual(384)
  expect([marks, streaks].map((mesh) => mesh.geometry.getAttribute('iPlace')?.count)).toEqual(room)
  const lights: PointLightRequest[] = []
  fx.lights(lights)
  expect(lights.length).toBeLessThanOrEqual(8)
  expect(marks.parent?.children).toHaveLength(2)
})

test('적의 예고(5)보다 먼저 그리고, 청록을 쓰지 않는다', () => {
  const { marks, streaks } = setUp()
  expect(marks.renderOrder).toBeLessThan(5)
  for (const { material } of [marks, streaks]) {
    const colors = Object.entries(material.uniforms)
      .filter(([name]) => /^u(Hot|Sheen|Pale|Rust|Iron|Core)/.test(name))
      .flatMap(([, { value }]) => (Array.isArray(value) ? value : [value]))
      .filter((value) => typeof value === 'object' && value !== null)
      .map((value) => ('r' in value ? [value.r, value.g, value.b] : [value.x, value.y, value.z]))
    expect(colors.length).toBeGreaterThan(2)
    // 청록은 초록이 붉음과 파랑을 함께 크게 넘는다
    for (const [r, g, b] of colors) expect(g).toBeLessThan(1.25 * Math.max(r, b) + 1e-6)
  }
})

test('같은 틱을 두 번 그려도 똑같다', () => {
  const draw = () => {
    const { fx, marks, streaks } = setUp()
    strike(fx, 'skill.edgeFlurry', 10, 1)
    fx.update(viewOf(14), 0.5)
    return [marks, streaks].map(({ geometry }) =>
      Object.values(geometry.attributes).map(({ array }) => [...array.slice(0, 64)]),
    )
  }
  expect(draw()).toEqual(draw())
  expect(STREAK.slash).toBe(4)
})
