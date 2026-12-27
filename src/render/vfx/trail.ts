// 메머리가 지나간 띠(04의 13.4절, 05의 13.6절). 두 끝점의 최근 자리를 매끈하게 이어 140 ms 동안 남긴다.
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  type Scene,
  Uniform,
  Vector3,
} from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createShaderMaterial } from '../materials/shaderSource.ts'
import fragment from '../shaders/trail.frag?raw'
import vertex from '../shaders/trail.vert?raw'

/** 기억하는 자리의 수. 144 Hz에서도 띠의 길이가 모자라지 않는다 */
const SAMPLES = 24
/** 자리 사이를 이만큼 나눠 굽힌다. 타격은 한 틱에 40° 넘게 돈다 */
const BENDS = 5
const LIFE_TICKS = 8.4
/** 띠의 밝기. 휘두를 때마다 화면을 넓게 쓸고 지나가므로 타격보다 어두워야 한다 */
const BRIGHT = 0.34
const ROWS = (SAMPLES - 1) * BENDS + 1

export interface Trail {
  /** 휘두르는 동안 프레임마다 두 끝점을 더한다. `now`는 틱이다 */
  add(low: ArrayLike<number>, high: ArrayLike<number>, now: number): void
  /** 띠를 다시 만든다. 색은 지금의 열색이다 */
  update(now: number, r: number, g: number, b: number): void
  dispose(): void
}

/** 네 점 가운데 둘째와 셋째 사이의 곡선(캣멀롬) */
export function curve(a: number, b: number, c: number, d: number, t: number): number {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}

/** 가장 멀리 뻗은 메의 끝이 몸에서 떨어진 거리(m) */
const HAMMER_REACH = 1.75
/**
 * 메의 두 끝점을 몸에서 바깥으로 늘여, 다 뻗은 메의 끝이 사거리 `goal`에 닿게 한다.
 * 안쪽 끝은 그 절반만 늘인다. `goal`이 메보다 짧으면 그대로 둔다
 */
export function reachOut(
  low: ArrayLike<number>,
  high: ArrayLike<number>,
  center: Readonly<{ x: number; z: number }>,
  goal: number,
  out: { low: Float32Array; high: Float32Array },
  /** 가장 멀리 뻗은 무기의 끝(m). 직업마다 다르다 */
  weapon = HAMMER_REACH,
): void {
  const far = Math.max(goal / weapon, 1)
  const near = 1 + (far - 1) * 0.5
  out.low[0] = center.x + (low[0] - center.x) * near
  out.low[1] = low[1]
  out.low[2] = center.z + (low[2] - center.z) * near
  out.high[0] = center.x + (high[0] - center.x) * far
  out.high[1] = high[1]
  out.high[2] = center.z + (high[2] - center.z) * far
}

export function createTrail(scene: Scene, shared: SharedUniforms): Trail {
  const position = new BufferAttribute(new Float32Array(ROWS * 2 * 3), 3)
  const fade = new BufferAttribute(new Float32Array(ROWS * 2 * 2), 2)
  for (const each of [position, fade]) each.setUsage(DynamicDrawUsage)
  const index: number[] = []
  for (let row = 0; row + 1 < ROWS; row++) {
    const o = row * 2
    index.push(o, o + 1, o + 3, o, o + 3, o + 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', position)
  geometry.setAttribute('aFade', fade)
  geometry.setIndex(index)
  const color = new Vector3()
  const material = createShaderMaterial(shared, { uTrail: new Uniform(color) }, vertex, fragment, {
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 10.05
  mesh.userData.look = 'marker'
  // 자리가 모두 0이라 첫 프레임에 미리 그려도 보이지 않는다
  mesh.userData.warm = true
  scene.add(mesh)

  /** 자리마다 낮은 끝 xyz, 높은 끝 xyz, 시각. 오래된 것부터다 */
  const samples: Float64Array[] = Array.from({ length: SAMPLES }, () => new Float64Array(7))
  let count = 0

  return {
    add(low, high, now) {
      // 앞 휘두름이 남긴 띠와 잇지 않는다
      if (count > 0 && now - samples[count - 1][6] > 4) count = 0
      if (count > 0 && now <= samples[count - 1][6]) return
      if (count === SAMPLES) {
        samples.push(samples.shift() as Float64Array)
        count -= 1
      }
      const to = samples[count]
      for (let k = 0; k < 3; k++) {
        to[k] = low[k]
        to[3 + k] = high[k]
      }
      to[6] = now
      count += 1
    },
    update(now, r, g, b) {
      mesh.visible = count > 1 && now - samples[count - 1][6] < LIFE_TICKS
      if (!mesh.visible) {
        if (count > 0 && now - samples[count - 1][6] >= LIFE_TICKS) count = 0
        return
      }
      // 식은 메도 지나간 자리는 읽혀야 한다. 모자란 밝기를 쇠의 잿빛으로 채운다
      const lift = Math.max(0.26 - (0.21 * r + 0.72 * g + 0.07 * b), 0)
      color.set(r + 0.9 * lift, g + 0.95 * lift, b + 1.1 * lift).multiplyScalar(BRIGHT)
      const rows = (count - 1) * BENDS + 1
      for (let row = 0; row < rows; row++) {
        const i = Math.min(Math.floor(row / BENDS), count - 2)
        const t = row / BENDS - i
        const [p0, p1, p2, p3] = [
          samples[Math.max(i - 1, 0)],
          samples[i],
          samples[i + 1],
          samples[Math.min(i + 2, count - 1)],
        ]
        for (let k = 0; k < 6; k++)
          position.array[row * 6 + k] = curve(p0[k], p1[k], p2[k], p3[k], t)
        const age = (now - (p1[6] + (p2[6] - p1[6]) * t)) / LIFE_TICKS
        const fresh = Math.min(Math.max(1 - age, 0), 1)
        fade.array.set([fresh, 0, fresh, 1], row * 4)
      }
      geometry.setDrawRange(0, (rows - 1) * 6)
      for (const each of [position, fade]) {
        each.clearUpdateRanges()
        each.addUpdateRange(0, rows * 2 * each.itemSize)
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
