// 엔진 초기화와 한 프레임의 순서(05의 3.1절, 4.2절).
import {
  type InstancedBufferGeometry,
  type InstancedMesh,
  LinearSRGBColorSpace,
  type Mesh,
  NoToneMapping,
  type Object3D,
  PerspectiveCamera,
  Scene,
  type ShaderMaterial,
  WebGLRenderer,
} from 'three'
import type { DelveMap } from '../../data/world/delvePieces.ts'
import { STREET_MAP } from '../../data/world/streetMap.ts'
import type { StreetMap } from '../../data/world/streetTypes.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { createActors } from '../actors/actors.ts'
import { createContourPass } from '../actors/contourPass.ts'
import { createMoths } from '../actors/moths.ts'
import { regionAt } from '../actors/regionLooks.ts'
import type { SkinId } from '../actors/skins/skinList.ts'
import { loadSkins, type SkinModel } from '../actors/skins/skinStore.ts'
import { FAR, FOV_DEGREES, NEAR } from '../frame/camera.ts'
import { createEndingStage } from '../frame/endingStage.ts'
import { createFrame, type Frame } from '../frame/frame.ts'
import { createTongueFall } from '../frame/tongueFall.ts'
import { createTread } from '../frame/tread.ts'
import { createUniforms } from '../frame/uniforms.ts'
import { type OpenJobs, openJobStage } from '../jobStage/jobStage.ts'
import { createBellShadow } from '../light/bellShadow.ts'
import { applyDelveAir, clearDelveAir } from '../light/delveAir.ts'
import { createPointPool, POINT_COUNT } from '../light/pointPool.ts'
import { createRegionAir } from '../light/regionAir.ts'
import { applyStreetAir } from '../light/streetAir.ts'
import { createShaderMaterial } from '../materials/shaderSource.ts'
import { createPipeline } from '../post/composer.ts'
import { setColorAid, VIGNETTE } from '../post/finalPass.ts'
import { SATURATION } from '../post/toneMap.ts'
import type { PointLightRequest, Quality, Renderer, RenderSettings, RenderView } from '../types.ts'
import { createAtmosphere } from '../vfx/atmosphere.ts'
import { createBellEndingFx } from '../vfx/bellEnding.ts'
import { createBellTongueFx } from '../vfx/bellTongue.ts'
import { createCastSparks } from '../vfx/castSparks.ts'
import { createCauldronKeeperFx } from '../vfx/cauldronKeeper.ts'
import { createCharMotherFx } from '../vfx/charMother.ts'
import { createChillRings } from '../vfx/chillRings.ts'
import { createContactShadows } from '../vfx/contactShadows.ts'
import { createDrops } from '../vfx/drops.ts'
import { createEchoAir } from '../vfx/echoAir.ts'
import { createFarAir } from '../vfx/farAir.ts'
import { createFields } from '../vfx/fields.ts'
import { createForest } from '../vfx/forest.ts'
import { createGreatBellFx } from '../vfx/greatBell.ts'
import { createGreatBellowsFx } from '../vfx/greatBellows.ts'
import { createMarkers } from '../vfx/markers.ts'
import { createNeedles } from '../vfx/needles.ts'
import { createOrbs } from '../vfx/orbs.ts'
import { createParticles } from '../vfx/particles.ts'
import { createSkillMarks } from '../vfx/skillMarks.ts'
import { createStakeFx } from '../vfx/stake.ts'
import { createTrail } from '../vfx/trail.ts'
import { createWindZones } from '../vfx/windZones.ts'
import { createDelveStage } from '../world/delveStage.ts'
import { createEventProps } from '../world/eventProps.ts'
import { createFlora, underFlora, valleyFlora } from '../world/flora.ts'
import { createGround, type Ground } from '../world/ground.ts'
import { createMouthBreak } from '../world/mouthBreak.ts'
import type { StatefulWorld } from '../world/propStates.ts'
import { createProps } from '../world/props.ts'
import { createQuestItems } from '../world/questItems.ts'
import { createStreamedGround, settleWorld } from '../world/streamedGround.ts'
import { createStreetStage } from '../world/streetStage.ts'
import { createWorldProps } from '../world/worldProps.ts'

/** 05의 16.1절. `bloomDivide`가 2면 블룸이 1/4 해상도에서 시작한다 */
const PRESETS: Record<Quality, { scale: number; maxPixelRatio: number; bloomDivide: number }> = {
  low: { scale: 0.67, maxPixelRatio: 1, bloomDivide: 2 },
  medium: { scale: 0.85, maxPixelRatio: 1, bloomDivide: 1 },
  high: { scale: 1, maxPixelRatio: 1.5, bloomDivide: 1 },
}

/** 카메라가 보지 않는 층 */
const HIDDEN = 1

/** 완벽 회피의 느린 시간에 색이 빠진다(04의 13.4절). 들고 나는 시간 상수는 초다 */
const SLOW_LOOK = { saturation: 0.6, seconds: 0.06 }

/** 굴을 지은 뒤 이만큼 그려 버퍼와 텍스처를 올릴 때까지 app이 덮은 채 기다린다 */
const DELVE_SETTLE_FRAMES = 3
/** 거리를 짓는 데 한 프레임에 쓰는 시간(ms) [가설]. 골짜기를 걷는 동안과, 다 지을 때까지 화면이 덮인 동안 */
/** 모형을 기다리는 시간(ms). 느린 망에서는 먼저 시작하고 받는 대로 새로 나는 몸부터 입는다 */
const SKIN_WAIT = 12000
const STREET_WORK = { ahead: 2, covered: 24 }

export function createRenderer(
  canvas: HTMLCanvasElement,
  given: StatefulWorld,
  settings: Readonly<RenderSettings>,
): Renderer {
  const settled = settleWorld(given)
  const world = settled?.world ?? given
  // 장면은 별도 타깃에 그리고 캔버스에는 최종 패스만 쓴다
  const gl = new WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false })
  // 톤매핑과 출력 색 변환은 최종 패스가 맡는다
  gl.toneMapping = NoToneMapping
  gl.outputColorSpace = LinearSRGBColorSpace
  gl.setClearColor(0x000000, 1)
  // 한 프레임의 여러 패스를 합쳐 센다
  gl.info.autoReset = false

  const scene = new Scene()
  scene.matrixWorldAutoUpdate = false
  const camera = new PerspectiveCamera(FOV_DEGREES, 16 / 9, NEAR, FAR)
  const contour = createContourPass(!settings.readable)
  const pipeline = createPipeline(gl, scene, camera, {
    resize: contour.resize,
    render: () => contour.render(gl, camera),
  })
  const applyLook = () => {
    const { uVignette, uGamma, uColorAid } = pipeline.final.uniforms
    uVignette.value = settings.readable ? 0 : VIGNETTE
    uGamma.value = settings.gamma
    setColorAid(uColorAid.value, settings.colorAid ?? 'off')
  }
  applyLook()

  const bellShadow = createBellShadow()
  const tread = createTread()
  const uniforms = createUniforms(bellShadow.data, contour.texture, tread.data)
  // 룩과 부하 장면의 플레이어는 땅의 가운데에 있다. 실제 게임에서는 시작 지점이다
  const { ground: area, def } = world
  const inside = (at: number, from: number) => at > from && at < from + area.size
  const start =
    inside(def.start.x, area.x) && inside(def.start.z, area.z)
      ? def.start
      : { x: area.x + area.size / 2, z: area.z + area.size / 2 }
  /** 골짜기에만 있는 것. 굴에 있는 동안 카메라가 보지 않는 층으로 옮긴다 */
  const valley: Object3D[] = []
  const ofValley = <T>(make: () => T): T => {
    const before = scene.children.length
    const made = make()
    valley.push(...scene.children.slice(before))
    return made
  }
  const streamed =
    settled &&
    ofValley(() => createStreamedGround(gl, scene, uniforms, settled.source, start.x, start.z))
  const field = streamed ?? ofValley(() => createGround(scene, uniforms, world, start.x, start.z))
  const worldProps =
    streamed && ofValley(() => createWorldProps(scene, uniforms, settled.source, streamed))
  const props =
    worldProps ?? ofValley(() => createProps(scene, uniforms, world, field, start.x, start.z))
  const delveStage = createDelveStage(scene, uniforms, world, given.solidsOf)
  const streetStage = createStreetStage(scene, uniforms, world, given.solidsOf)
  /** 골짜기가 아닌 곳에 있으면 그 장면 */
  const underneath = () => delveStage.built ?? streetStage.built
  /** 지금 서 있는 땅. 굴이나 거리에 있으면 그 바닥이다 */
  const ground: Ground = {
    get meshes() {
      return (underneath()?.ground ?? field).meshes
    },
    isWalkable: (x, z) => (underneath()?.ground ?? field).isWalkable(x, z),
    heightAt: (x, z) => (underneath()?.ground ?? field).heightAt(x, z),
    sample: (x, z, out) => (underneath()?.ground ?? field).sample(x, z, out),
    dispose() {
      delveStage.dispose()
      streetStage.dispose()
      field.dispose()
    },
  }
  /** 룩과 부하 장면의 빈 땅에는 심지 않는다 */
  const flora = streamed && createFlora(scene, uniforms, settings.quality)
  const valleyGreen =
    streamed && valleyFlora(settled.source.terrain, settled.source.structures, streamed)
  let underGreen: ReturnType<typeof underFlora> | null = null
  const eventProps = createEventProps(scene, uniforms, ground)
  const questItems = createQuestItems(scene, uniforms, ground)
  const mouthBreak = createMouthBreak(scene, uniforms, ground)
  const greatBellAt = world.structures.find(({ kind }) => kind === 'greatBell') ?? null
  const actors = createActors(
    ...([scene, uniforms, settings.readable, contour, greatBellAt, ground.heightAt] as const),
    world.terrain ? regionAt : undefined,
  )
  const contacts = createContactShadows(scene, uniforms)
  const markers = createMarkers(scene, uniforms)
  const points = createPointPool(
    uniforms.uPointPos.value,
    uniforms.uPointColor.value,
    settings.quality,
  )
  const fields = createFields(scene, uniforms, ground.sample)
  const firstAir = scene.children.length
  const atmosphere = createAtmosphere(scene, uniforms, world, settings.quality, ground.heightAt)
  // 문틀을 지나는 달빛은 골짜기의 것이다. 안개 판(처음)과 떠다니는 재(끝)는 굴에서도 쓴다
  valley.push(...scene.children.slice(firstAir + 1, -1))
  const particles = createParticles(
    scene,
    uniforms,
    (x, z, out) => {
      ground.sample(x, z, out)
      out[2] += fields.fireAt(x, z)
    },
    settings.quality,
  )
  const trail = createTrail(scene, uniforms)
  const drops = createDrops(scene, uniforms, ground.heightAt, world)
  const orbs = createOrbs(scene, uniforms, ground.heightAt)
  const moths = createMoths(scene, uniforms, ground.heightAt)
  const charMother = createCharMotherFx(scene, uniforms, ground.heightAt)
  const cauldronKeeper = createCauldronKeeperFx(scene, uniforms, ground.heightAt)
  const greatBellows = ofValley(() => createGreatBellowsFx(scene, uniforms, world, ground.heightAt))
  const greatBell = ofValley(() => createGreatBellFx(scene, uniforms, world, ground.heightAt))
  const endingStage = createEndingStage()
  const tongueFall = createTongueFall()
  const bellTongue = createBellTongueFx(scene, uniforms, ground.heightAt, particles)
  const bellEnding = ofValley(() => createBellEndingFx(scene, uniforms, world, ground.heightAt))
  const windZones = ofValley(() => createWindZones(scene, uniforms))
  const chillRings = createChillRings(scene, uniforms)
  const stake = createStakeFx(ground.heightAt)
  const marks = createSkillMarks(scene, uniforms, ground.heightAt)
  const castSparks = createCastSparks(scene, uniforms)
  const needles = createNeedles(scene, uniforms)
  const forest = ofValley(() => createForest(scene, uniforms, world, ground.heightAt))
  const farAir = createFarAir(uniforms, world)
  const regionAir = createRegionAir(uniforms, world)
  const { value: echoEdge } = pipeline.final.uniforms.uEcho
  const echoAir = createEchoAir(scene, uniforms, echoEdge, settings.quality)
  const frameParts = {
    settings,
    uniforms,
    bellShadow,
    actors,
    contacts,
    tread,
    markers,
    points,
    fields,
    particles,
    trail,
    marks,
    bossLights: (now: number, out: PointLightRequest[]) => {
      charMother.lights(now, out)
      cauldronKeeper.lights(now, out)
      greatBellows.lights(now, out)
      bellTongue.lights(now, out)
      greatBell.lights(now, out)
      stake.lights(out)
      marks.lights(out)
      drops.lights(out)
    },
    camera,
  }
  let frame: Frame = createFrame({ ...frameParts, world, ground })
  const cursor = { x: 0, y: 0 }
  /**
   * 굴이나 거리에 들고 난다. 좌표가 겹치므로 땅과 차폐체를 읽는 프레임을 새로 만든다. 골짜기로 돌아올 때도 그림자가
   * 굴의 벽에 남지 않게 다시 만든다. 골짜기의 메시는 그대로 두고 보이지 않는 층으로만 옮긴다
   */
  let settling = 0
  /** 거리에 들었는데 아직 다 짓지 못했다. 화면은 덮여 있고 sim은 멈춰 기다린다 */
  let isBuilding = false
  const moveStage = (view: RenderView) => {
    const map = (view.run?.delve?.map ?? null) as DelveMap | null
    const street = map ? null : ((view.run?.street?.map ?? null) as StreetMap | null)
    const wanted = map?.id ?? (street ? 'street' : null)
    isBuilding = false
    if ((underneath()?.id ?? null) === wanted) return
    if (street && !streetStage.prepare(street, STREET_WORK.covered)) {
      isBuilding = true
      return
    }
    delveStage.leave()
    streetStage.leave()
    clearDelveAir(uniforms)
    if (map) delveStage.enter(map, POINT_COUNT[quality])
    if (street) streetStage.enter(street, POINT_COUNT[quality])
    const now = underneath()
    if (now) settling = DELVE_SETTLE_FRAMES
    else streamed?.reclaim()
    underGreen = now && underFlora(`${now.id}`, now.ground)
    for (const each of valley) each.traverse((one) => one.layers.set(now ? HIDDEN : 0))
    frame = createFrame({
      ...frameParts,
      world: now?.world ?? world,
      ground: now?.ground ?? field,
    })
    frame.setCursor(cursor.x, cursor.y)
  }

  let quality = settings.quality
  let cssSize = { width: 1, height: 1, pixelRatio: 1 }
  let lastView: RenderView | null = null
  /** 직업 고르기가 열려 있으면 게임 대신 그 장면을 그린다 */
  let jobs: OpenJobs | null = null

  const applySize = () => {
    const { scale, maxPixelRatio, bloomDivide } = PRESETS[quality]
    const ratio = Math.min(cssSize.pixelRatio, maxPixelRatio)
    const [width, height] = settings.fixedBuffer ?? [
      Math.max(1, Math.round(cssSize.width * ratio)),
      Math.max(1, Math.round(cssSize.height * ratio)),
    ]
    // 캔버스가 화면에서 차지하는 크기는 CSS가 정한다
    gl.setSize(width, height, false)
    const innerWidth = Math.max(1, Math.round(width * scale))
    uniforms.uOutput.value.set(width, height, width / innerWidth, 0)
    uniforms.uContourScale.value = height / 1080
    pipeline.resize(innerWidth, Math.max(1, Math.round(height * scale)), bloomDivide)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  /** 점광을 받는 재질. 칸 수가 셰이더 상수라 프리셋마다 프로그램이 다르다 */
  const litMeshes = () => {
    const found: Mesh<Mesh['geometry'], ShaderMaterial>[] = []
    scene.traverse((each) => {
      const mesh = each as (typeof found)[number]
      if (mesh.isMesh && mesh.material.defines && 'POINTS' in mesh.material.defines) {
        found.push(mesh)
      }
    })
    return found
  }
  for (const { material } of litMeshes()) material.defines.POINTS = POINT_COUNT[settings.quality]

  /** 입힐 수 있게 된 모형. 직업 고르기의 무대도 읽는다 */
  const skins = new Map<SkinId, SkinModel>()
  let isWarm = false
  let isGone = false
  const dressUp = async () => {
    const models = await loadSkins()
    if (isGone || models.length === 0) return
    actors.addSkins(models)
    for (const { material } of litMeshes()) material.defines.POINTS = POINT_COUNT[quality]
    await Promise.all([gl.compileAsync(scene, camera), gl.compileAsync(contour.scene, camera)])
    if (isGone) return
    for (const model of models) {
      gl.initTexture(model.color)
      gl.initTexture(model.detail)
      skins.set(model.id, model)
    }
    actors.wearSkins(models)
    isWarm = false
  }
  // 하나도 못 입혀도 게임은 돌아간다
  const dressed = dressUp().catch(() => {})

  const prepare = async () => {
    await Promise.race([dressed, new Promise((done) => setTimeout(done, SKIN_WAIT))])
    // 순간 이동한 뒤에는 아직 그리지 않은 새 자리의 둘레를 기다린다
    if (!underneath()) await streamed?.ready(() => lastView?.player ?? start)
    await Promise.all([gl.compileAsync(scene, camera), gl.compileAsync(contour.scene, camera)])
  }

  /** 마지막으로 부른 프리셋 전환의 번호. 버리면 끝없이 큰 수가 되어 기다리던 전환이 모두 뒤처진다 */
  let turn = 0

  /**
   * 지금 재질로 그리는 동안 새 칸 수의 프로그램을 만들어 두고 한꺼번에 바꾼다.
   * 기다리는 사이 다른 전환이나 정리가 끼어들었으면 사본만 버리고 false를 돌려준다.
   */
  const switchPoints = async (count: number, own: number) => {
    const meshes = litMeshes()
    const copies = new Map<ShaderMaterial, ShaderMaterial>()
    for (const { material } of meshes) {
      if (copies.has(material)) continue
      const {
        uniforms: values,
        vertexShader,
        fragmentShader,
        defines,
        transparent,
        blending,
        side,
      } = material
      const parameters = { defines: { ...defines, POINTS: count }, transparent, blending, side }
      copies.set(
        material,
        createShaderMaterial(uniforms, values, vertexShader, fragmentShader, parameters),
      )
    }
    const originals = meshes.map((mesh) => mesh.material)
    for (const mesh of meshes) mesh.material = copies.get(mesh.material) ?? mesh.material
    const compiled = gl.compileAsync(scene, camera)
    meshes.forEach((mesh, i) => {
      mesh.material = originals[i]
    })
    await compiled
    if (own !== turn) {
      for (const copy of copies.values()) copy.dispose()
      return false
    }
    for (const material of copies.keys()) {
      material.defines.POINTS = count
      material.needsUpdate = true
    }
    // 원본이 만들어 둔 프로그램을 잡은 뒤에 사본을 버린다
    gl.compile(scene, camera)
    for (const copy of copies.values()) copy.dispose()
    return true
  }

  /**
   * 아직 비어 있는 층(적, 조각, 입자, 표식)을 넓이 0으로 한 번 그려 정점과 GPU 파이프라인을 미리 만든다.
   * 셰이더를 컴파일해 두어도 처음 그리는 순간에 수십 ms가 들어, 첫 적중과 첫 처치에서 화면이 멎는다.
   */
  const warmUp = (render: () => void) => {
    const undo: (() => void)[] = []
    scene.traverse((each) => {
      const mesh = each as InstancedMesh
      if (!mesh.isMesh) return
      const geometry = mesh.geometry as InstancedBufferGeometry
      const isEmpty = mesh.isInstancedMesh
        ? mesh.count === 0
        : geometry.isInstancedBufferGeometry && geometry.instanceCount === 0
      if (!isEmpty && !mesh.userData.warm) return
      const { visible } = mesh
      mesh.visible = true
      if (isEmpty && mesh.isInstancedMesh) mesh.count = 1
      else if (isEmpty) geometry.instanceCount = 1
      undo.push(() => {
        mesh.visible = visible
        if (isEmpty && mesh.isInstancedMesh) mesh.count = 0
        else if (isEmpty) geometry.instanceCount = 0
      })
    })
    render()
    for (const each of undo) each()
  }

  let drained = 0
  let drainedAt: number | null = null
  const drain = (view: RenderView, alpha: number) => {
    const now = (view.time.tick + alpha) / TICKS_PER_SEC
    const goal = settings.slowmoLook && view.time.worldTickSpan > 1 ? 1 : 0
    const seconds = drainedAt === null ? 0 : Math.max(now - drainedAt, 0)
    drained += (goal - drained) * (1 - Math.exp(-seconds / SLOW_LOOK.seconds))
    drainedAt = now
    pipeline.final.uniforms.uSaturation.value =
      SATURATION + (SLOW_LOOK.saturation - SATURATION) * drained
  }

  const stats: Renderer['stats'] = () => ({
    preset: quality,
    scale: PRESETS[quality].scale,
    size: [canvas.width, canvas.height],
    gpuPrograms: gl.info.programs?.length ?? 0,
    drawCalls: gl.info.render.calls,
    triangles: gl.info.render.triangles,
    bellShadowMs: frame.bellShadowMs,
    instancesMs: frame.instancesMs,
    memory: { textures: gl.info.memory.textures, geometries: gl.info.memory.geometries },
    ...(streamed && { chunks: streamed.stats() }),
  })

  // 되살리는 일은 three가 한다. 여기서는 그동안 그리지 않고 바깥에 알리기만 한다
  let onContext: ((lost: boolean) => void) | null = null
  const lost = () => onContext?.(true)
  const back = () => {
    // three가 새 컨텍스트를 잡은 뒤에 크기와 GPU 쪽 타깃을 다시 맞춘다
    applySize()
    onContext?.(false)
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', back)

  applySize()

  return {
    ready: prepare,
    consume(events) {
      frame.consume(events)
      echoAir.consume(events)
    },
    setCursor(x, y) {
      Object.assign(cursor, { x, y })
      frame.setCursor(x, y)
    },
    get focus() {
      return frame.focus
    },
    get waiting() {
      if (isBuilding) return true
      return underneath() ? settling > 0 : (streamed?.waiting ?? false)
    },
    draw(given, alpha) {
      const stood = endingStage.stand(tongueFall.stand(given))
      const doors = stood.run?.delve?.doors
      // 굴의 문짝은 골짜기의 문과 같은 자리에서 그림자를 여닫는다
      const view = doors ? { ...stood, world: { ...stood.world, gates: doors } } : stood
      lastView = view
      if (gl.getContext().isContextLost()) return
      if (jobs) {
        jobs.render()
        return
      }
      const { x, z } = view.player
      if (settling > 0) settling -= 1
      moveStage(view)
      if (isBuilding) return
      const delve = delveStage.built ? view.run?.delve : null
      const street = streetStage.built ? view.run?.street : null
      const isUnder = Boolean(delve || street)
      if (delve) delveStage.update(delve, view.time.tick, x, z)
      else if (street) streetStage.update(street, view.boss?.ringer ?? null, x, z)
      else {
        streamed?.follow(x, z)
        worldProps?.follow(x, z)
        // 입구가 열려 있으면 들기 전에 조금씩 지어 둔다
        if (view.run?.streetLog?.open && !streamed?.waiting) {
          streetStage.prepare(STREET_MAP, STREET_WORK.ahead)
        }
      }
      const green = underGreen ?? valleyGreen
      if (flora && green) flora.follow(green, x, z, settings.cameraDistance)
      eventProps.update(view)
      questItems.update(view)
      mouthBreak.update(view)
      actors.cue(view)
      frame.update(view, alpha)
      drops.update(view, alpha)
      orbs.update(view, alpha)
      moths.update(view, alpha)
      charMother.update(view, alpha, actors.boss)
      cauldronKeeper.update(view, alpha, actors.boss)
      greatBellows.update(view, alpha, actors.boss)
      bellTongue.update(view, alpha, actors.boss)
      greatBell.update(view, alpha)
      bellEnding.update(view, alpha)
      windZones.update(view)
      chillRings.update(view, alpha)
      stake.update(view, alpha)
      marks.update(view, alpha)
      castSparks.update(view, alpha)
      needles.update(view, alpha)
      if (!isUnder) {
        forest.update(view, alpha)
        farAir.update(view, alpha)
        regionAir.update(view, alpha)
      }
      echoAir.update(view, alpha, settings.readable)
      if (delve) applyDelveAir(uniforms, settings.readable)
      else if (street) applyStreetAir(uniforms, settings.readable)
      gl.info.reset()
      drain(view, alpha)
      pipeline.final.uniforms.uFrame.value = view.time.tick
      if (isWarm) pipeline.render()
      else {
        isWarm = true
        warmUp(() => pipeline.render())
        // 첫 화면에는 제대로 된 장면만 남긴다
        gl.info.reset()
        pipeline.render()
      }
    },
    openJobs(options) {
      jobs?.close()
      jobs = openJobStage(gl, pipeline, uniforms, options, skins, () => {
        jobs = null
      })
      return jobs
    },
    resize(width, height, pixelRatio) {
      cssSize = { width, height, pixelRatio }
      applySize()
    },
    async setQuality(next) {
      turn += 1
      if (!(await switchPoints(POINT_COUNT[next], turn))) return
      quality = next
      points.setQuality(next)
      flora?.setQuality(next)
      particles.setQuality(next)
      atmosphere.setQuality(next)
      echoAir.setQuality(next)
      applySize()
    },
    applySettings() {
      applyLook()
      contour.setEnabled(!settings.readable)
      actors.setReadable(settings.readable)
    },
    stats,
    async lookReport(variant) {
      // 배포 빌드에서는 이 가지가 사라져 재는 코드가 번들에 들지 않는다
      if (import.meta.env.DEV || import.meta.env.MODE === 'verify') {
        const { measureLook } = await import('../look/lookReport.ts')
        if (!lastView) throw new Error('아직 그린 프레임이 없다')
        return measureLook(
          { gl, scene, camera, pipeline, uniforms, bellShadow, frame, settings, view: lastView },
          variant,
          stats(),
        )
      }
      throw new Error('lookReport는 개발 빌드와 검증용 빌드에만 있다')
    },
    onContextChange(listener) {
      onContext = listener
    },
    dispose() {
      turn = Number.POSITIVE_INFINITY
      isGone = true
      for (const { color, detail } of skins.values()) {
        color.dispose()
        detail.dispose()
      }
      jobs?.close()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', back)
      ground.dispose()
      flora?.dispose()
      eventProps.dispose()
      questItems.dispose()
      mouthBreak.dispose()
      props.dispose()
      actors.dispose()
      contour.dispose()
      contacts.dispose()
      markers.dispose()
      fields.dispose()
      particles.dispose()
      trail.dispose()
      drops.dispose()
      orbs.dispose()
      moths.dispose()
      charMother.dispose()
      cauldronKeeper.dispose()
      greatBellows.dispose()
      bellTongue.dispose()
      greatBell.dispose()
      bellEnding.dispose()
      windZones.dispose()
      chillRings.dispose()
      marks.dispose()
      castSparks.dispose()
      needles.dispose()
      forest.dispose()
      atmosphere.dispose()
      echoAir.dispose()
      pipeline.dispose()
      for (const each of [
        uniforms.tBellShadow,
        uniforms.tLamp,
        uniforms.tHeight,
        uniforms.tGrain,
      ]) {
        each.value.dispose()
      }
      gl.dispose()
    },
  }
}
