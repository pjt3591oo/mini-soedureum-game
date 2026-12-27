// 고유 스킬과 새 약공격이 공중에 긋는 띠(05의 13.8절): 불덩이, 불꽃, 불줄기, 사슬, 베기, 날, 바람. 드로우콜은 하나다.
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { color, colors } from '../materials/marker.ts'
import { EMISSIVE, MATTER } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import { luminance, type Rgb } from '../post/toneMap.ts'
import fragment from '../shaders/jobStreak.frag?raw'
import vertex from '../shaders/jobStreak.vert?raw'
import { createGlowEdge, type GlowEdge } from './glowEdge.ts'

/** 셰이더(jobStreak.frag)와 같은 번호 */
export const STREAK = {
  ...{ fireball: 0, ember: 1, flame: 2, chain: 3, slash: 4, jet: 5, blade: 6, wind: 7, cut: 8 },
  // 이름쇠의 것(vfx/uniqueFx.ts)
  ...{ molten: 9, shade: 10, scrap: 11 },
  // 셋째 갈래의 것(vfx/branchFx.ts)
  ...{ rock: 12, stake: 13, weight: 14 },
} as const
export type StreakKind = keyof typeof STREAK

const ROOM = 384
/** 사건이 남긴 것의 칸. 나머지는 남아 도는 것과 투사체가 매 프레임 쓴다 */
const KEPT = 128
/** 불의 핵. 장판의 불꽃(3)보다 어둡다. 화면을 넓게 채우는 불이 번쩍이지 않게 한다 */
const CORE_LUMINANCE = 1.9

/** 사건이 남긴 띠. 앞 끝(b)이 `move`틱 동안 c로 옮겨 간다 */
interface Kept {
  kind: number
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
  cx: number
  cy: number
  cz: number
  move: number
  width: number
  born: number
  life: number
  heat: number
}

export interface JobStreaks {
  /** 두 점을 잇는 띠를 `life`틱 남긴다. 돌려준 칸의 c와 move를 바꾸면 앞 끝이 옮겨 간다 */
  add(
    kind: StreakKind,
    tick: number,
    life: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    heat: number,
  ): Kept
  begin(now: number): void
  put(
    kind: StreakKind,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    age: number,
    seed: number,
    heat: number,
    show: number,
  ): void
  finish(): void
  readonly count: number
  dispose(): void
}

export function createJobStreaks(
  scene: Scene,
  shared: SharedUniforms,
  edge: GlowEdge = createGlowEdge(),
): JobStreaks {
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3),
  )
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const buffer = (name: string) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
    attribute.setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  }
  const [from, to, look] = [buffer('iFrom'), buffer('iTo'), buffer('iLook')]
  geometry.instanceCount = 0
  const scale = CORE_LUMINANCE / luminance(EMISSIVE.signal)
  const core = EMISSIVE.signal.map((c) => c * scale) as unknown as Rgb
  const material = createShaderMaterial(
    shared,
    {
      uHot: colors([EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow]),
      uCore: color(core),
      uPale: color(EMISSIVE.ash),
      uEdge: edge.uniform,
      uRust: color(MATTER.rust),
    },
    vertex,
    joinChunks(['common', 'lighting'], fragment),
    { ...PREMULTIPLIED, side: DoubleSide },
  )
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 9.55
  scene.add(mesh)

  const kept: Kept[] = Array.from({ length: KEPT }, () => ({
    ...{ kind: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, cx: 0, cy: 0, cz: 0 },
    ...{ move: 0, width: 1, born: Number.NEGATIVE_INFINITY, life: 1, heat: 0 },
  }))
  let next = 0
  let count = 0
  const write = (
    kind: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    age: number,
    seed: number,
    heat: number,
    show: number,
  ) => {
    if (count >= ROOM) return
    from.setXYZW(count, ax, ay, az, width)
    to.setXYZW(count, bx, by, bz, kind)
    look.setXYZW(count, age, seed, heat, show)
    count += 1
  }

  return {
    get count() {
      return count
    },
    add(kind, tick, life, ax, ay, az, bx, by, bz, width, heat) {
      const one = kept[next]
      next = (next + 1) % KEPT
      one.kind = STREAK[kind]
      one.ax = ax
      one.ay = ay
      one.az = az
      one.bx = one.cx = bx
      one.by = one.cy = by
      one.bz = one.cz = bz
      one.move = 0
      one.width = width
      one.born = tick
      one.life = life
      one.heat = heat
      return one
    },
    begin(now) {
      count = 0
      for (let i = 0; i < KEPT; i++) {
        const one = kept[i]
        const age = (now - one.born) / one.life
        if (age < 0 || age >= 1) continue
        const t = one.move > 0 ? Math.min((now - one.born) / one.move, 1) ** 2 : 0
        write(
          one.kind,
          one.ax,
          one.ay,
          one.az,
          one.bx + (one.cx - one.bx) * t,
          one.by + (one.cy - one.by) * t,
          one.bz + (one.cz - one.bz) * t,
          ...([one.width, age, (i * 0.618) % 1, one.heat, 1] as const),
        )
      }
    },
    put(kind, ax, ay, az, bx, by, bz, width, age, seed, heat, show) {
      write(STREAK[kind], ax, ay, az, bx, by, bz, width, age, seed, heat, show)
    },
    finish() {
      geometry.instanceCount = count
      mesh.visible = count > 0
      if (count === 0) return
      for (const each of [from, to, look]) {
        each.clearUpdateRanges()
        each.addUpdateRange(0, count * 4)
        each.needsUpdate = true
      }
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
