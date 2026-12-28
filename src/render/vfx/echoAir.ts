// 되울림의 단계가 오를수록 짙어지는 하늘과 공기(05의 13.9절). 하늘빛이 쪽빛에서 구릿빛으로 기울고, 먼 안개가 앞당겨지고, 땅에서 불씨가 오른다.
// 밝기(휘도)는 옮기지 않는다. 색과 먼 곳만 바뀌므로 발밑의 지면과 예고는 어느 단계에서나 같은 밝기로 읽힌다.
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  type Scene,
  type Vector2,
} from 'three'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { ECHO_TIERS } from '../../shared/echo.ts'
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { colors } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import { hexToLinear, luminance, normalizeLuminance, type Rgb } from '../post/toneMap.ts'
import fragment from '../shaders/ember.frag?raw'
import vertex from '../shaders/ember.vert?raw'
import type { Quality, RenderView } from '../types.ts'

/** 불씨의 수. 깊은 단계와 여는 순간에만 다 켜진다 */
export const EMBER_COUNT: Record<Quality, number> = { low: 90, medium: 180, high: 300 }
/** 단계 1은 한눈에 다르고, 그 뒤로는 고르게 짙어진다 */
const FIRST = 0.28
/** 단계가 바뀔 때 공기가 바뀌는 시간 상수(초) */
const SETTLE = 1.6
/** 단계를 여는 순간. 켜지고 꺼지는 초 */
const SURGE = { rise: 0.9, fall: 4.5 }
/** 마지막 단계의 먼 안개: 시작을 당기는 비율과 최대량. 종메 빛 안(6~9 m)은 닿지 않는다 */
const FOG = { nearer: 0.3, nearest: 9, most: 0.8 }
/** 마지막 단계에서 옮겨 가는 몫 */
const SHARE = { fog: 0.85, sky: 0.72, moon: 0.8 }

const HOT_FOG: Rgb = [0.0375, 0.0148, 0.0098]
const HOT_SKY = normalizeLuminance(hexToLinear('#8a6a62'))
const HOT_MOON = normalizeLuminance(hexToLinear('#d8936a'))

/** 단계 0~10을 짙기 0~1로 */
export const echoLevel = (tier: number): number =>
  tier <= 0 ? 0 : FIRST + ((1 - FIRST) * (Math.min(tier, ECHO_TIERS) - 1)) / (ECHO_TIERS - 1)

/** 휘도를 지키며 `to`의 색으로 `share`만큼 옮긴다. `to`의 휘도는 1이다 */
export function warm(from: ArrayLike<number>, to: Rgb, share: number, out: Float32Array): void {
  const y = luminance([from[0], from[1], from[2]])
  for (let c = 0; c < 3; c++) out[c] = from[c] + (to[c] * y - from[c]) * share
}

/** 여는 순간의 세기 0~1. `age`는 초다 */
export function surgeAt(age: number): number {
  const t = age < SURGE.rise ? age / SURGE.rise : 1 - (age - SURGE.rise) / SURGE.fall
  if (t <= 0) return 0
  return t * t * (3 - 2 * t)
}

export interface EchoAir {
  setQuality(quality: Quality): void
  /** 이 프레임의 사건. 단계를 열거나 끝내면 불씨가 한꺼번에 오른다 */
  consume(events: readonly SimEvent[]): void
  /** 프레임의 빛과 안개(frame.ts)를 정한 뒤에 부른다 */
  update(view: RenderView, alpha: number, readable: boolean): void
  dispose(): void
}

export function createEchoAir(
  scene: Scene,
  shared: SharedUniforms,
  /** 최종 패스가 화면 가장자리의 붉은 기운에 쓴다. x는 짙기, y는 여는 순간이다 */
  edge: Vector2,
  quality: Quality,
): EchoAir {
  const geometry = new InstancedBufferGeometry()
  const corners = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0])
  geometry.setAttribute('position', new BufferAttribute(corners, 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const rng = createRng(hash('echoAir'))
  const seeds = Float32Array.from({ length: EMBER_COUNT.high * 4 }, () => nextFloat(rng))
  geometry.setAttribute('iSeed', new InstancedBufferAttribute(seeds, 4))
  const material = createShaderMaterial(
    shared,
    { uEcho: { value: edge }, uHot: colors([EMISSIVE.red, EMISSIVE.yellow]) },
    joinChunks(['common', 'lighting', 'fog', 'shapes', 'smoke'], vertex),
    fragment,
    {
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    },
  )
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 8.7
  mesh.visible = false
  // 처음 켜지는 순간에 셰이더를 만들지 않게 첫 화면에서 한 번 그려 둔다
  mesh.userData.warm = true
  scene.add(mesh)

  const sky = new Float32Array(3)
  const moon = new Float32Array(3)
  let level = 0
  let last = Number.NaN
  let opened = Number.NEGATIVE_INFINITY
  const setQuality = (next: Quality) => {
    geometry.instanceCount = EMBER_COUNT[next]
  }
  setQuality(quality)

  return {
    setQuality,
    consume(events) {
      for (const { type, tick } of events) {
        if (type === 'echoStarted' || type === 'echoCleared') opened = tick
      }
    },
    update({ time, run }, alpha, readable) {
      const now = (time.tick + alpha) / TICKS_PER_SEC
      const seconds = now >= last ? now - last : Number.POSITIVE_INFINITY
      last = now
      level += (echoLevel(run?.echo?.tier ?? 0) - level) * (1 - Math.exp(-seconds / SETTLE))
      if (level < 0.002) level = 0
      const surge = surgeAt(now - opened / TICKS_PER_SEC)
      edge.set(level, surge)
      mesh.visible = level + surge > 0
      const { uFog, uFogColor, uAmbient, uMoon } = shared
      const deep = Math.min(level + 0.35 * surge, 1)
      if (deep === 0) return
      const share = SHARE.fog * deep
      // 지역의 안개(light/regionAir.ts)에서 옮긴다
      const { x: r, y: g, z: b } = uFogColor.value
      uFogColor.value.set(
        r + (HOT_FOG[0] - r) * share,
        g + (HOT_FOG[1] - g) * share,
        b + (HOT_FOG[2] - b) * share,
      )
      // 프레임마다 새로 쓴 값(frame.ts)에서 옮긴다. 쌓이지 않는다
      const { value: fog } = uFog
      const thick = (readable ? 0.4 : 1) * level
      const near = Math.max(fog.x * (1 - FOG.nearer), Math.min(fog.x, FOG.nearest))
      fog.x += (near - fog.x) * thick
      fog.y += Math.max(FOG.most - fog.y, 0) * thick
      warm(uAmbient.value, HOT_SKY, SHARE.sky * deep, sky)
      warm(uMoon.value, HOT_MOON, SHARE.moon * deep, moon)
      uAmbient.value = sky
      uMoon.value = moon
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
