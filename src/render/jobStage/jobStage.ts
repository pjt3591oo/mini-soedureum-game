// 직업 고르기의 한 장면. 이 화면에서만 살고 닫으면 자원을 모두 푼다. 게임의 후처리(블룸, 톤매핑)를 빌려 그린다.
import {
  BufferAttribute,
  BufferGeometry,
  DepthTexture,
  type IUniform,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type ShaderMaterialParameters,
  UnsignedIntType,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import type { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import type { JobSpot, JobStage, JobStageOptions } from '../../shared/jobStage.ts'
import { JOB_IDS, type JobId } from '../../shared/jobs.ts'
import { clamp01, smooth } from '../actors/motion.ts'
import type { SkinId } from '../actors/skins/skinList.ts'
import type { SkinModel } from '../actors/skins/skinStore.ts'
import { JOB_SKINS } from '../actors/skins/wardrobe.ts'
import type { PartMeshData } from '../build/partBuilder.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createShaderMaterial } from '../materials/shaderSource.ts'
import type { Pipeline } from '../post/composer.ts'
import bump from '../shaders/bump.glsl?raw'
import air from './air.glsl?raw'
import depthFrag from './depth.frag?raw'
import { createFigure, type Figure, PARTS } from './figure.ts'
import flowFrag from './flow.frag?raw'
import flowVert from './flow.vert?raw'
import { buildAnvil, buildForge, HEARTH, RUNNER } from './forgeSet.ts'
import { applyFraming, frameFor, PLACES, spotOf } from './framing.ts'
import sparkFrag from './spark.frag?raw'
import sparkVert from './spark.vert?raw'
import { createSparks, OVER } from './sparks.ts'
import stageFrag from './stage.frag?raw'
import stageVert from './stage.vert?raw'
import { createStance, type Stance } from './stances.ts'

const SHADOW = 1536
/** 앞으로 나서고 물러나는 초, 무기가 다는 초 */
const STEP = 0.85
const HEATING = 1.2
const HOT = 0.8
/** 카메라와 등불이 고른 사람을 따라가는 시간 상수(초) */
const FOLLOW = 0.38
const VIGNETTE = 0.34

/** 등불의 카메라. 그림자 지도를 그리고 그 행렬을 재질이 읽는다 */
interface Lamp {
  camera: PerspectiveCamera
  target: WebGLRenderTarget
  view: Matrix4
}
function createLamp(fov: number, near: number, far: number): Lamp {
  const target = new WebGLRenderTarget(SHADOW, SHADOW)
  target.depthTexture = new DepthTexture(SHADOW, SHADOW, UnsignedIntType)
  return { camera: new PerspectiveCamera(fov, 1, near, far), target, view: new Matrix4() }
}
const aimLamp = ({ camera, view }: Lamp, from: Vector4, at: Vector3) => {
  camera.position.set(from.x, from.y, from.z)
  camera.lookAt(at)
  camera.updateMatrixWorld()
  view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
}

interface Actor {
  job: JobId
  figure: Figure
  stance: Stance
  /** 고른 정도, 가리킨 정도, 무기의 열. 재질이 그대로 읽는다 */
  lit: Vector3
  tip: Vector4
  /** 앞으로 나선 정도 0~1. 곧게 는다 */
  step: number
  x: number
  z: number
}

export interface OpenJobs extends JobStage {
  /** 게임의 장면 대신 이것을 그린다 */
  render(): void
}

function geometryOf(mesh: PartMeshData): BufferGeometry {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3))
  geometry.setAttribute('aNormal', new BufferAttribute(mesh.normal, 4, true))
  geometry.setAttribute('aColor', new BufferAttribute(mesh.color, 4, true))
  geometry.setAttribute('aSoft', new BufferAttribute(mesh.smooth, 4, true))
  return geometry
}

export function openJobStage(
  gl: WebGLRenderer,
  pipeline: Pipeline,
  shared: SharedUniforms,
  options: JobStageOptions,
  skins: ReadonlyMap<SkinId, SkinModel>,
  closed: () => void,
): OpenJobs {
  const { calm } = options
  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 16 / 9, 0.5, 40)
  const key = createLamp(38, 2, 12)
  const fire = createLamp(84, 0.7, 9)

  const own = {
    uClock: { value: 0 },
    uFire: { value: new Vector4(HEARTH.x, 1.05, HEARTH.z + 0.35, 1) },
    uRun: { value: new Vector4(RUNNER.z, 0, 1, 1) },
    uKey: { value: new Vector4(0, 4, 6, 3.4) },
    uAim: { value: new Vector4(0, 0, 1.1, 1.15) },
    uTool: { value: new Vector4(0, 1, 1, 0) },
    tKeyShadow: { value: key.target.depthTexture },
    tFireShadow: { value: fire.target.depthTexture },
    uKeyView: { value: key.view },
    uFireView: { value: fire.view },
    tGrain: shared.tGrain,
  }
  const material = (
    vertex: string,
    fragment: string,
    more: Record<string, IUniform>,
    parameters: ShaderMaterialParameters = {},
  ) => createShaderMaterial({} as SharedUniforms, { ...own, ...more }, vertex, fragment, parameters)
  const stageLook = `${air}\n${stageFrag}`.replace('//:bump', bump)

  // ── 무대 ──
  const still = material(stageVert, stageLook, {})
  const forge = new Mesh(geometryOf(buildForge()), still)
  const anvil = new Mesh(geometryOf(buildAnvil()), still)
  const depthOf = (more: Record<string, IUniform>, defines: Record<string, unknown>) =>
    new ShaderMaterial({
      ...{ glslVersion: still.glslVersion, vertexShader: stageVert, fragmentShader: depthFrag },
      ...{ uniforms: more, defines, colorWrite: false },
    })
  /** 그림자를 드리우는 것과 그때 쓰는 재질 */
  const casters = new Map<Mesh, ShaderMaterial>([[anvil, depthOf({}, {})]])
  const flow = `${air}\n${flowFrag}`
  const high = HEARTH.spring + HEARTH.rise - HEARTH.sill + 0.1
  const flame = new Mesh(
    new PlaneGeometry(2 * HEARTH.half + 0.3, high),
    material(flowVert, flow, {}, { defines: { FLAME: '' } }),
  )
  flame.position.set(HEARTH.x, HEARTH.sill + high / 2, HEARTH.z - 0.62)
  const melt = new Mesh(
    new PlaneGeometry(15, 2 * RUNNER.half),
    material(flowVert, flow, {}, { defines: { MELTED: '' } }),
  )
  melt.position.set(0, RUNNER.y, RUNNER.z)
  melt.rotation.x = -Math.PI / 2
  const smokeLook = material(flowVert, flow, {}, { defines: { SMOKE: '' }, ...OVER })
  const smokes = [
    { z: -2.4, wide: 15, tall: 2.6 },
    { z: -1.0, wide: 12, tall: 1.5 },
    { z: 1.65, wide: 11, tall: 0.8 },
    { z: 2.5, wide: 10, tall: 0.75 },
  ].map(({ z, wide, tall }) => {
    const mesh = new Mesh(new PlaneGeometry(wide, tall), smokeLook)
    mesh.position.set(0, tall / 2 - 0.02, z)
    mesh.renderOrder = 2
    return mesh
  })
  const sparks = createSparks(material(sparkVert, sparkFrag, {}, OVER))
  scene.add(forge, anvil, flame, melt, ...smokes, sparks.mesh)

  // ── 네 사람 ──
  const actors = JOB_IDS.map((job, i): Actor => {
    const lit = new Vector3()
    const skin = skins.get(JOB_SKINS[job]) ?? null
    const figure = createFigure(job, skin, (rows, worn) =>
      material(
        stageVert,
        stageLook,
        {
          uParts: { value: rows },
          uLit: { value: lit },
          ...(worn && { tSkin: { value: worn.color }, tDetail: { value: worn.detail } }),
        },
        { defines: { FIGURE: '', PARTS, ...(worn && { SKIN: '' }) } },
      ),
    )
    for (const mesh of figure.meshes) {
      const { uniforms, defines } = mesh.material as ShaderMaterial
      casters.set(mesh, depthOf({ uParts: uniforms.uParts }, { ...defines }))
      scene.add(mesh)
    }
    const { x, z } = PLACES[job].rest
    return {
      ...{ job, figure, lit, x, z },
      stance: createStance(job, i + 1, calm),
      tip: new Vector4(x, 1, z, 0),
      step: 0,
    }
  })
  scene.traverse((each) => each.updateMatrixWorld())

  let chosen = options.job
  let pointed: JobId | null = null
  let reserved = 0.34
  let isReady = false
  let isClosed = false
  let last: number | null = null
  let clock = 0
  let look = PLACES[chosen].out.x
  let listener: ((spots: readonly JobSpot[]) => void) | null = null
  const spots: JobSpot[] = JOB_IDS.map(() => ({ x: 0.5, top: 0, bottom: 1, half: 0 }))
  const aim = new Vector3()
  const fireAim = new Vector3(0, 0.75, 2)

  const updateActor = (actor: Actor, seconds: number) => {
    const { job, lit, stance, tip } = actor
    const { rest, out } = PLACES[job]
    const isOut = job === chosen
    const goal = isOut ? 1 : 0
    const was = actor.step
    // 움직임을 줄이면 걷지 않고 자리만 바뀐다
    actor.step = calm
      ? goal
      : clamp01(was + Math.sign(goal - was) * Math.min(seconds / STEP, Math.abs(goal - was)))
    const t = smooth(actor.step)
    const [beforeX, beforeZ] = [actor.x, actor.z]
    actor.x = rest.x + (out.x - rest.x) * t
    actor.z = rest.z + (out.z - rest.z) * t
    const facing = rest.facing + (out.facing - rest.facing) * t
    const [vx, vz] = calm ? [0, 0] : [actor.x - beforeX, actor.z - beforeZ]
    const gone = Math.hypot(vx, vz)
    const [c, s] = [Math.cos(facing), Math.sin(facing)]
    const along = gone > 1e-6 ? (vx * c + vz * s) / gone : 1
    const across = gone > 1e-6 ? (vz * c - vx * s) / gone : 0
    stance.update(seconds, t, along, across, seconds > 0 ? gone / seconds : 0)
    lit.x = calm ? lit.x + (goal - lit.x) * (1 - Math.exp(-seconds / 0.3)) : t
    lit.y += ((job === pointed ? 1 : 0) - lit.y) * (1 - Math.exp(-seconds / 0.12))
    lit.z = clamp01(lit.z + (isOut ? seconds / HEATING : -seconds / 0.9) * HOT)
    lit.z = Math.min(lit.z, HOT)
    actor.figure.place(stance.pose, actor.x, actor.z, facing, tip)
    if (stance.landed) sparks.burst(tip)
  }

  const castShadows = () => {
    const kept: [Mesh, Mesh['material']][] = []
    scene.traverse((each) => {
      const mesh = each as Mesh
      if (!mesh.isMesh) return
      const depth = casters.get(mesh)
      if (depth) {
        kept.push([mesh, mesh.material])
        mesh.material = depth
      } else mesh.visible = false
    })
    for (const { target, camera: from } of [key, fire]) {
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, from)
    }
    gl.setRenderTarget(null)
    for (const [mesh, before] of kept) mesh.material = before
    scene.traverse((each) => {
      each.visible = true
    })
  }

  const ready = gl.compileAsync(scene, camera).then(() => {
    isReady = true
  })
  // 닫힌 뒤에 끝나면 아무 일도 하지 않는다
  ready.catch(() => {})

  const [scenePass] = pipeline.composer.passes as [RenderPass]
  const game = { scene: scenePass.scene, camera: scenePass.camera }
  const { uVignette, uSaturation, uFrame } = pipeline.final.uniforms
  const before = uVignette.value
  uVignette.value = before > 0 ? VIGNETTE : 0

  return {
    choose(job) {
      if (job === chosen) return
      chosen = job
      actors.find((actor) => actor.job === job)?.stance.reset()
    },
    point(job) {
      pointed = job
    },
    reserve(bottom) {
      reserved = bottom
    },
    follow(next) {
      listener = next
    },
    render() {
      if (!isReady || isClosed) return
      const now = performance.now() / 1000
      // 가려졌다 돌아온 탭에서 한꺼번에 흐르지 않게 막는다
      const seconds = last === null ? 0 : Math.min(now - last, 0.05)
      last = now
      clock += seconds
      own.uClock.value = clock

      for (const actor of actors) updateActor(actor, seconds)
      sparks.update(calm ? seconds * 0.5 : seconds, clock)

      const near = calm ? 1 : 1 - Math.exp(-seconds / FOLLOW)
      const front = actors.find(({ job }) => job === chosen) ?? actors[0]
      look += (PLACES[chosen].out.x - look) * near
      // 불의 숨. 세 물결이 겹쳐 되풀이가 보이지 않는다. 폭은 12%를 넘지 않는다
      own.uFire.value.w =
        1 +
        0.06 * Math.sin(clock * 1.9) +
        0.035 * Math.sin(clock * 3.7 + 1) +
        0.02 * Math.sin(clock * 6.1)
      own.uRun.value.set(RUNNER.z, look, 1, 1)
      own.uAim.value.set(look, 0, 1.1, 1.15)
      own.uKey.value.set(look - 3.1, 3.7, 4.6, 5)
      aim.set(look, 0.9, 0.9)
      aimLamp(key, own.uKey.value, aim)
      aimLamp(fire, own.uFire.value, fireAim)
      const { tip, lit } = front
      own.uTool.value.set(tip.x, tip.y, tip.z, 0.16 * lit.z * lit.z)

      const { width, height } = pipeline.composer.renderTarget1
      const framing = frameFor(width / height, reserved, calm ? 0 : look)
      applyFraming(camera, framing)
      actors.forEach(({ x, z }, i) => {
        spotOf(framing, x, z, spots[i])
      })

      gl.info.reset()
      castShadows()
      scenePass.scene = scene
      scenePass.camera = camera
      uSaturation.value = 1
      uFrame.value += 1
      pipeline.composer.render(0)
      scenePass.scene = game.scene
      scenePass.camera = game.camera
      listener?.(spots)
    },
    close() {
      if (isClosed) return
      isClosed = true
      listener = null
      uVignette.value = before
      for (const { figure } of actors) figure.dispose()
      for (const mesh of [forge, anvil, flame, melt, ...smokes]) {
        mesh.geometry.dispose()
        ;(mesh.material as ShaderMaterial).dispose()
      }
      for (const depth of casters.values()) depth.dispose()
      sparks.dispose()
      for (const { target } of [key, fire]) {
        target.depthTexture?.dispose()
        target.dispose()
      }
      closed()
    },
  }
}
