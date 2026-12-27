// 엔딩의 먼동종(04의 15.1절 3~4번): 쇳물이 금을 아래에서 위로 메우고, 식은 망치로 치면 파문 한 줄이 화면 밖까지 번진다.
// 종판과 종의 겉에 오르는 열은 greatBell.ts가 그린다. 여기의 빛도 0.3초보다 천천히 바뀐다.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
  Uniform,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { bellShell, tiltBell } from '../build/foundryProps.ts'
import type { Point } from '../build/meshBuilder.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, colors } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import rippleFragment from '../shaders/bellRipple.frag?raw'
import rippleVertex from '../shaders/bellRipple.vert?raw'
import seamFragment from '../shaders/bellSeam.frag?raw'
import seamVertex from '../shaders/bellSeam.vert?raw'
import type { RenderView, RenderWorld } from '../types.ts'

/** 파문이 번지는 빠르기(m/s)와 사라지는 거리(m) */
const RIPPLE = { speed: 22, reach: 46, tint: [0.2, 0.19, 0.17] }
/** 친 뒤 망치가 종에 닿기까지(틱) */
const RIPPLE_AFTER = 24

export interface BellEndingFx {
  update(view: RenderView, alpha: number): void
  dispose(): void
}

/** 세모의 목록. 정점마다 높이 0~1을 함께 적는다 */
function createFaces() {
  const spots: number[] = []
  const highs: number[] = []
  return {
    add(points: readonly Point[], high: readonly number[]) {
      for (let i = 1; i + 1 < points.length; i++) {
        spots.push(...points[0], ...points[i], ...points[i + 1])
        highs.push(high[0], high[i], high[i + 1])
      }
    },
    build() {
      const geometry = new InstancedBufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
      geometry.setAttribute('aHigh', new BufferAttribute(new Float32Array(highs), 1))
      const at = new InstancedBufferAttribute(new Float32Array(4), 4)
      geometry.setAttribute('iAt', at)
      geometry.instanceCount = 0
      return { geometry, at }
    },
  }
}

/** 종의 높이(m). 겉면의 높이를 0~1로 옮긴다 */
const BELL_TALL = 7.56

/** 종의 금. 겉면의 첫 칸과 마지막 칸 사이에 비어 있는 틈이다 */
export function bellSeam() {
  const seam = createFaces()
  let right: readonly Point[] = []
  bellShell((points, _tone, side) => {
    if (side === 0) right = points
    // 한 단의 마지막 칸이 오면 두 가장자리를 잇는다. 겉보다 조금 안에 묻힌다
    const isLast = right.length > 0 && Math.abs(points[0][1] - right[0][1]) < 1e-6
    if (side < 43 || !isLast) return
    const inset = ([x, y, z]: Point): Point => [x * 0.985, y, z * 0.985]
    const strip = [points[3], points[2], right[1], right[0]]
    const isOpen = Math.hypot(strip[0][0] - strip[3][0], strip[0][2] - strip[3][2]) > 1e-3
    if (!isOpen) return
    seam.add(
      strip.map((point) => tiltBell(inset(point))),
      strip.map(([, y]) => y / BELL_TALL),
    )
  }, 0.02)
  return seam
}

const HOT = [EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow, EMISSIVE.signal]

export function createBellEndingFx(
  scene: Scene,
  shared: SharedUniforms,
  { structures }: Pick<RenderWorld, 'structures'>,
  heightAt: (x: number, z: number) => number,
): BellEndingFx {
  const bell = structures.find(({ kind }) => kind === 'greatBell') ?? null
  const overlay = { ...PREMULTIPLIED, ...ABOVE_GROUND, side: DoubleSide }
  const seam = bellSeam().build()
  const fill = new Vector2()
  const seamMesh = new Mesh(
    seam.geometry,
    createShaderMaterial(
      shared,
      { uHot: colors(HOT), uFill: new Uniform(fill) },
      seamVertex,
      joinChunks(['common', 'lighting'], seamFragment),
      overlay,
    ),
  )
  seamMesh.frustumCulled = false
  seamMesh.visible = false
  seamMesh.renderOrder = 8.25
  seamMesh.userData.warm = true
  if (bell) {
    const y = heightAt(bell.x, bell.z)
    seam.at.setXYZW(0, bell.x, y, bell.z, bell.facing)
    seam.geometry.instanceCount = 1
  }

  // ── 파문 ──
  const ring = new BufferGeometry()
  const around: number[] = []
  const index: number[] = []
  const SIDES = 96
  for (let i = 0; i <= SIDES; i++) {
    const angle = (i / SIDES) * 2 * Math.PI
    around.push(angle, -1, 0, angle, 1, 0)
    if (i < SIDES) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3)
  }
  ring.setAttribute('position', new BufferAttribute(new Float32Array(around), 3))
  ring.setIndex(index)
  const wave = new Vector4()
  const waveShow = new Uniform(0)
  const ringMesh = new Mesh(
    ring,
    createShaderMaterial(
      shared,
      {
        uFrom: new Uniform(wave),
        uShow: waveShow,
        uTint: new Uniform(new Vector3(...RIPPLE.tint)),
      },
      joinChunks(['common'], rippleVertex),
      rippleFragment,
      overlay,
    ),
  )
  ringMesh.frustumCulled = false
  ringMesh.visible = false
  ringMesh.renderOrder = 5.1
  ringMesh.userData.warm = true
  const meshes = [seamMesh, ringMesh]
  scene.add(...meshes)

  let struckAt: number | null = null

  return {
    update(view, alpha) {
      // 엔딩에서는 세계의 시계가 멈춘다. 파문은 화면의 시계로 센다
      const now = view.time.tick + alpha
      const { ending } = view
      if (!bell) return

      const step = ending?.step
      const filled =
        step === undefined || step === 'quench'
          ? 0
          : step === 'quenching'
            ? (ending?.step01 ?? 0)
            : 1
      seamMesh.visible = filled > 0
      const isLate = step === 'striking' || step === 'cracking' || step === 'done'
      fill.set(1.06 * filled, isLate ? 0 : 1 - 0.8 * filled ** 4)

      // ── 치기 ──
      if (step === 'striking') struckAt ??= now + RIPPLE_AFTER
      else if (!ending) struckAt = null
      const away = struckAt === null ? 0 : ((now - struckAt) / 60) * RIPPLE.speed
      ringMesh.visible = away > 0 && away < RIPPLE.reach
      if (ringMesh.visible) {
        wave.set(bell.x, bell.z, 0, 3 + away)
        const left = 1 - away / RIPPLE.reach
        waveShow.value = Math.min(away / 6, 1) * left
      }
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      scene.remove(...meshes)
    },
  }
}
