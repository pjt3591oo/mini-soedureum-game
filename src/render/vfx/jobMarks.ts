// 고유 스킬 열둘과 새 약공격의 바닥 자국(05의 13.8절). 드로우콜은 하나이고 칸은 처음에 만들어 다시 쓴다.
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import { buildPlateMesh } from '../build/plate.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, color, colors } from '../materials/marker.ts'
import { EMISSIVE, MATTER } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import fragment from '../shaders/jobMark.frag?raw'
import vertex from '../shaders/jobMark.vert?raw'
import { createGlowEdge, type GlowEdge } from './glowEdge.ts'

/** 셰이더(jobMark.frag)와 같은 번호. 20~29는 앞으로 뻗는 띠다. 25와 그 뒤는 이름쇠의 것이다(vfx/uniqueFx.ts) */
export const JOB_MARK = {
  ...{ slam: 0, steam: 1, forge: 2, wallRing: 3, rain: 4, splat: 5, whirl: 6, net: 7, pull: 8 },
  ...{ dent: 9, chainSweep: 10, edgeSweep: 11, fan: 12, flurry: 13, last: 14, quake: 15 },
  ...{ shock: 16, scorch: 20, wall: 21, dash: 22, shockLane: 23, thrust: 24 },
  ...{ anvil: 25, charred: 26, seam: 27 },
  ...{ steamRing: 30, lung: 31, force: 32, nails: 33, shatter: 34, night: 35, bell: 36 },
  ...{ name: 37, four: 38, tally: 39 },
  // 셋째 갈래의 것(vfx/branchFx.ts)
  ...{ surge: 40, orbit: 41, call: 42, fuse: 43, ice: 44, ripen: 45 },
} as const
export type JobMarkKind = keyof typeof JOB_MARK

/** 한꺼번에 그리는 수. 모자라면 가장 오래된 자국부터 덮는다 */
const ROOM = 48
/** 남아 도는 것의 몫. 나머지가 순간의 자국이다 */
const STEADY = 12
const CELLS = 20

export interface JobMarkShape {
  x: number
  z: number
  facing: number
  /** 반경이나 띠의 길이(m) */
  long: number
  /** 둥근 것은 반각(라디안), 띠는 반폭(m) */
  half: number
}

export interface JobMarks {
  /** 순간의 자국. `life`는 틱이다 */
  add(
    kind: JobMarkKind,
    tick: number,
    life: number,
    at: JobMarkShape,
    heat: number,
    branch: number,
  ): void
  /** 이 프레임을 시작한다. 살아 있는 순간의 자국을 먼저 쓴다 */
  begin(now: number, seconds: number): void
  /** 남아 도는 것 하나. `age`는 산 시간의 비율, `show`는 켜진 정도다 */
  put(
    kind: JobMarkKind,
    at: JobMarkShape,
    age: number,
    show: number,
    heat: number,
    seed: number,
    branch: number,
  ): void
  finish(): void
  readonly count: number
  dispose(): void
}

export function createJobMarks(
  scene: Scene,
  shared: SharedUniforms,
  edge: GlowEdge = createGlowEdge(),
): JobMarks {
  const plate = buildPlateMesh(CELLS / 2)
  const geometry = new InstancedBufferGeometry()
  const unit = plate.position.map((v, i) => (i % 3 === 1 ? 0 : v / (CELLS / 4) - 1))
  geometry.setAttribute('position', new BufferAttribute(unit, 3))
  geometry.setIndex(new BufferAttribute(plate.index, 1))
  const buffer = (name: string) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
    attribute.setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  }
  const [place, look, size] = [buffer('iPlace'), buffer('iLook'), buffer('iSize')]
  geometry.instanceCount = 0
  const material = createShaderMaterial(
    shared,
    {
      uHot: colors([EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow]),
      uSheen: color(EMISSIVE.waterSheen),
      uPale: color(EMISSIVE.ash),
      uEdge: edge.uniform,
      uRust: color(MATTER.rust),
    },
    joinChunks(['common'], vertex),
    joinChunks(['common'], fragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND },
  )
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  // 적의 예고(markers.ts)보다 먼저 그려 늘 그 밑에 깔린다
  mesh.renderOrder = 4.85
  scene.add(mesh)

  const marks = Array.from({ length: ROOM - STEADY }, () => ({
    ...{ kind: 0, x: 0, z: 0, facing: 0, long: 1, half: 1 },
    ...{ born: Number.NEGATIVE_INFINITY, life: 1, heat: 0, branch: 0 },
  }))
  let next = 0
  let count = 0
  let clock = 0
  const write = (
    kind: number,
    { x, z, facing, long, half }: JobMarkShape,
    age: number,
    show: number,
    heat: number,
    seed: number,
    branch: number,
  ) => {
    if (count >= ROOM) return
    place.setXYZW(count, x, z, facing, kind)
    look.setXYZW(count, age, show, heat, clock)
    size.setXYZW(count, long, half, seed, branch)
    count += 1
  }

  return {
    get count() {
      return count
    },
    add(kind, tick, life, { x, z, facing, long, half }, heat, branch) {
      const mark = marks[next]
      next = (next + 1) % marks.length
      mark.kind = JOB_MARK[kind]
      mark.x = x
      mark.z = z
      mark.facing = facing
      mark.long = long
      mark.half = half
      mark.born = tick
      mark.life = life
      mark.heat = heat
      mark.branch = branch
    },
    begin(now, seconds) {
      count = 0
      clock = seconds
      for (const mark of marks) {
        const age = (now - mark.born) / mark.life
        if (age < 0 || age >= 1) continue
        write(mark.kind, mark, age, 1, mark.heat, mark.born % 97, mark.branch)
      }
    },
    put(kind, at, age, show, heat, seed, branch) {
      write(JOB_MARK[kind], at, age, show, heat, seed, branch)
    },
    finish() {
      geometry.instanceCount = count
      mesh.visible = count > 0
      if (count === 0) return
      for (const each of [place, look, size]) each.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
