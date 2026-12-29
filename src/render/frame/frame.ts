// 뷰 하나를 유니폼, 극좌표 맵, 카메라, 인스턴스로 옮긴다(05의 3.1절 A단계).

import { Box3, Frustum, Matrix4, type PerspectiveCamera, Vector3 } from 'three'
import { JOBS, jobHead } from '../../data/jobs.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { CHUNK_SIZE, TICKS_PER_SEC } from '../../shared/constants.ts'
import { DEFAULT_JOB } from '../../shared/jobs.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { EnemyView, MotionView, TransformView } from '../../sim/view.ts'
import { type Actors, enemyRadius, heatColor } from '../actors/actors.ts'
import { createFolkBodies, moveFolk } from '../actors/folk.ts'
import { isTongueInside } from '../actors/rigs/bellTongue.ts'
import { JOB_REACH } from '../actors/rigs.ts'
import { actorShadow } from '../light/actorShadows.ts'
import {
  type BellShadow,
  createNearOccluders,
  LIGHT_HEIGHT,
  staticReach,
} from '../light/bellShadow.ts'
import type { PointPool } from '../light/pointPool.ts'
import { pickTelegraphs, volleyFill, writeTelegraph } from '../light/shapes.ts'
import type { PointLightRequest, RenderSettings, RenderView, RenderWorld } from '../types.ts'
import type { ContactShadows } from '../vfx/contactShadows.ts'
import type { Fields } from '../vfx/fields.ts'
import type { Markers } from '../vfx/markers.ts'
import type { Particles } from '../vfx/particles.ts'
import type { SkillMarks } from '../vfx/skillMarks.ts'
import { reachOut, type Trail } from '../vfx/trail.ts'
import type { Ground } from '../world/ground.ts'
import { TO_CAMERA } from './camera.ts'
import { writeCutouts } from './cutout.ts'
import { createFeedback, QUENCH_SECONDS } from './feedback.ts'
import { createHits } from './hits.ts'
import { createHush } from './hush.ts'
import { createKick } from './kick.ts'
import { createQuenchRings } from './quenchRings.ts'
import { writeInner } from './ringTelegraphs.ts'
import { createRollingMean } from './rollingMean.ts'
import { createSmooth, type FrameTarget, I0, type Smooth } from './smooth.ts'
import type { Tread } from './tread.ts'
import { LAMP_TEXTURE_SIZE, LONG_AGO, type SharedUniforms } from './uniforms.ts'

/** 이보다 낮은 충돌체는 종메 빛의 그림자를 드리우지 않는다(05의 7.3절) */
const LOWEST_OCCLUDER = 0.5
/** 개체가 받는 구운 빛이 따라가는 시간 상수(초). 그림자 경계에서 온몸이 한 번에 바뀌지 않게 한다 */
const BAKED_SECONDS = 0.1
/** 카메라가 땅의 높이를 따라가는 시간 상수(초) */
const FOCUS_Y_SECONDS = 0.2
/** 매질 고리는 담글 수 있는 거리의 적에게만 두른다(05의 13.4절) */
const QUENCH_REACH = 2.5
const MEDIUM_RING_GAP = 0.15
/** 몸이 화면 밖으로 이만큼 벗어나면 그리지 않는다(m) */
const CULL_MARGIN = 1
/** 표식의 판이 플레이어의 발에서 이만큼 높거나 낮은 땅에 놓일 수 있다고 본다(m) */
const PLATE_RISE = 6
/** 늘 떠 있는 적. 그림자가 넓고 옅게 진다 */
const HOVERERS: ReadonlySet<string> = new Set([
  'enemy.frostBell',
  'enemy.galeKite',
  'enemy.craneHook',
  'enemy.sootSheet',
])
const MOTHS = 'enemy.sootMoths'
/** 취소되거나 판정이 끝난 예고가 사라지는 틱(0.2초) */
const DROP_TICKS = 12
/**
 * 판정한 틱에 남는 테두리의 밝기. 채움은 그 틱에 바로 사라진다. 판정한 순간이 보이면서도,
 * 띠 여럿이 한 틱에 통째로 꺼져 화면이 번쩍이지는 않는다
 */
const STRUCK_LEVEL = 0.5
/** 예고가 반의 밝기로 나타나 다 밝아지기까지. 가장 짧은 예고(24틱)의 반이다 */
const RAISE_TICKS = 12
/** 끓음 띠가 다 밝아지기까지. 끓음 창(6초)에 견준 비율이다 */
const BOIL_RISE = 0.05
const LONG_BEFORE = Number.NEGATIVE_INFINITY
/** 종의 혀는 2막에 때릴 수 없고, 아가리에 멈춰 있는 동안에는 종 안에 있다 */
const isTongue = ({ id }: EnemyView) => id === 'boss.bellTongue'
/** 엔딩의 주시점이 플레이어에서 종 쪽으로 옮겨 가는 몫과 가장 먼 거리(m), 시간 상수(초). 걸어오는 몸이 화면에 남는다 */
const ENDING_LEAD = { share: 0.6, most: 5, seconds: 0.9 }
/** 엔딩의 마지막에 쇠허물이 모두 부서졌다. 조각은 corpses.ts가 그린다 */
const isBroken = ({ ending }: RenderView) => ending?.step === 'cracking' || ending?.step === 'done'
/** 엔딩에서 종메에 남은 정도 0~1. 금에 꽂은 열이 다 빠지면 종메 빛이 꺼진 채다(04의 15.1절) */
const heatLeft = ({ ending }: RenderView) =>
  !ending || ending.step === 'quench' ? 1 : ending.step === 'quenching' ? 1 - ending.step01 : 0
/** 종메 빛의 세기. 바깥이 밝은 새벽이라 열기 0에서도 둘레와 갈리게 받치고, 열기 100에서는 3.85다 */
const BELL = { base: 2.6, perHeat: 0.0125 }
/**
 * 카메라가 내 자리를 따라가는 시간 상수(초). 발을 뗄 때마다 화면 전체가 한 틱에 밀리면 밝은 바닥의 무늬만으로
 * 섬광의 넓이에 이른다(06의 18.6절). `jump`(m)보다 멀어지면 옮겨진 것이므로 곧바로 간다
 */
const FOCUS = { seconds: 0.12, jump: 4 }
/** 커서 쪽으로 앞서가는 거리(m)와 따라가는 시간 상수(초) */
const LEAD = { distance: 1.5, seconds: 0.2 }
/** 타격점에서 이 안에 선 적을 맞은 적으로 본다(m) */
const STRUCK_REACH = 1
/** 갱신 비용은 이만큼 돌린 평균으로 낸다(05의 17.4절) */
const TIMED_FRAMES = 1000

const lerp = (from: number, to: number, t: number) => from + (to - from) * t
/** 짧은 쪽으로 도는 각의 보간 */
export const lerpAngle = (from: number, to: number, t: number) => {
  const turn = to - from - 2 * Math.PI * Math.round((to - from) / (2 * Math.PI))
  return from + turn * t
}

/** 달리기나 회피로는 낼 수 없는 이동인가. 초당 30 m에 2 m의 여유를 둔다 */
export const isTeleport = (dx: number, dz: number, seconds: number) =>
  Math.hypot(dx, dz) > 2 + 30 * seconds

export interface Frame {
  /** 보간한 플레이어의 발 위치 */
  readonly player: Readonly<{ x: number; y: number; z: number }>
  readonly smooth: Smooth
  /** 극좌표 맵을 채우는 시간과 인스턴스 속성을 채우는 시간(ms). 최근 1,000프레임의 평균이다 */
  readonly bellShadowMs: number | null
  readonly instancesMs: number | null
  /** 이 프레임 앞의 틱들이 낸 사건. `update`보다 먼저 준다 */
  consume(events: readonly SimEvent[]): void
  /** 화면 가운데에서 잰 커서의 자리 −1~1. 오른쪽과 아래가 양수다 */
  setCursor(x: number, y: number): void
  /** 카메라가 보는 땅. 화면 밀림은 넣지 않는다 */
  readonly focus: Readonly<{ x: number; z: number }>
  update(view: RenderView, alpha: number): void
}

interface FrameParts {
  world: RenderWorld
  settings: Readonly<RenderSettings>
  uniforms: SharedUniforms
  bellShadow: BellShadow
  ground: Ground
  actors: Actors
  contacts: ContactShadows
  tread: Tread
  markers: Markers
  points: PointPool
  fields: Fields
  particles: Particles
  /** 테스트에는 없다 */
  trail?: Trail
  /** 새 스킬과 상태의 바닥 자국. 테스트에는 없다 */
  marks?: SkillMarks
  /** 보스의 점광을 덧붙인다 */
  bossLights?: (now: number, out: PointLightRequest[]) => void
  camera: PerspectiveCamera
}

/** 장대와 짐이 몸 밖으로 나온 거리(m) */
const FOLK_REACH = 1.6

const LIGHTS = ['light1', 'light2', 'light3'] as const

export function createFrame(parts: FrameParts): Frame {
  const {
    world,
    settings,
    uniforms,
    bellShadow,
    ground,
    actors,
    contacts,
    tread,
    markers,
    camera,
  } = parts
  const { points, fields, particles, trail } = parts
  const smooth = createSmooth()
  const player = { x: 0, y: 0, z: 0 }
  const target: FrameTarget = {
    heat: 0,
    lightRadius: 6,
    sootStage: 3,
    restored: false,
    readable: settings.readable,
  }
  const occluders = world.colliders.filter((each) => each.top - each.bottom >= LOWEST_OCCLUDER)
  const occludersNear = createNearOccluders(occluders)
  /** 정적 차폐체의 그림자를 마지막으로 구한 자리와 문의 상태 */
  const stand = { x: Number.NaN, y: 0, z: 0, wide: 0 }
  const gateIds = [...new Set(occluders.flatMap(({ gate }) => gate ?? []))]
  const gatesOpen: boolean[] = []
  const districtOfChunk = new Map(
    world.districts.flatMap(({ id, chunks }) => chunks.map((chunk) => [chunk, id] as const)),
  )
  /** 칸마다 화면의 구운 빛 셋과 세대 */
  const baked = { player: new Float32Array(3), enemies: [] as Float32Array[], gens: [] as number[] }
  const sampled = new Float32Array(3)
  /** 마을이 있는 월드에만 사람이 산다 */
  const folk = world.structures.some(({ kind }) => kind === 'folkMat') ? createFolkBodies() : []
  /** 점등 틱이 바뀌었을 때만 텍스처를 고친다 */
  const lampTicks: (number | null | undefined)[] = world.districts.map(() => undefined)
  let lastSeconds: number | null = null
  let wasAlive = false
  const bellShadowMs = createRollingMean(TIMED_FRAMES)
  const instancesMs = createRollingMean(TIMED_FRAMES)
  const hits = createHits(() => settings.hitFlash)
  const kick = createKick(() => settings.shake ?? 0)
  const quenchRings = createQuenchRings()
  const hush = createHush()
  /** 지난 프레임에 그린 예고. 끝나면 뷰에서 바로 사라지므로 모양을 적어 둔다. `level`은 사라지기 시작하는 밝기다 */
  const drawn: {
    gen: number
    a: Float32Array
    b: Float32Array
    dropped: number
    level: number
    fill: number
  }[] = []
  const feedback = createFeedback({
    actors,
    particles,
    hits,
    kick,
    smooth,
    uniforms,
    settings,
    heightAt: ground.heightAt,
    dropTelegraph(index, gen, tick) {
      if (drawn[index]?.gen === gen) drawn[index].dropped = tick
    },
    spendQuenchRing: () => quenchRings.spend(),
    marks: parts.marks,
  })
  const cursor = { x: 0, y: 0 }
  const lead = { x: 0, z: 0 }
  /** 카메라가 따라가는 내 자리 */
  const followed = { x: 0, z: 0 }
  const focus = { x: 0, z: 0 }
  /** 카메라가 보는 높이. 턱을 오르내릴 때 화면이 튀지 않게 천천히 따른다(05의 4.3절) */
  let focusY = 0
  const pushed = { x: 0, z: 0 }
  let strikeTick: number | null = null
  let quenchTick: number | null = null

  const chunkOf = (x: number, z: number) =>
    Math.floor(z / CHUNK_SIZE) * LAMP_TEXTURE_SIZE + Math.floor(x / CHUNK_SIZE)

  const updateLamps = (view: RenderView) => {
    world.districts.forEach(({ id, bell, chunks }, i) => {
      const tick = view.world.districts[id] ?? null
      if (lampTicks[i] === tick) return
      lampTicks[i] = tick
      const data = uniforms.tLamp.value.image.data as Float32Array
      for (const chunk of chunks) {
        data[chunk * 4] = tick === null ? 0 : 1
        data[chunk * 4 + 1] = tick === null ? 0 : Math.max(tick / TICKS_PER_SEC, LONG_AGO)
        data[chunk * 4 + 2] = bell.x
        data[chunk * 4 + 3] = bell.z
      }
      uniforms.tLamp.value.needsUpdate = true
    })
  }

  const updateShadow = (view: RenderView, t: number) => {
    const start = performance.now()
    // 제자리에서 싸우는 동안에는 벽의 그림자가 그대로다. 적의 것만 다시 구한다
    const { x, y, z } = player
    const wide = staticReach(smooth.radius)
    const isSame =
      stand.x === x &&
      stand.y === y &&
      stand.z === z &&
      stand.wide === wide &&
      gateIds.every((id, i) => gatesOpen[i] === view.world.gates[id])
    bellShadow.begin(x, y, z, smooth.radius, isSame)
    if (!isSame) {
      Object.assign(stand, { x, y, z, wide })
      gateIds.forEach((id, i) => {
        gatesOpen[i] = view.world.gates[id]
      })
      for (const { collider, cos, sin } of occludersNear(x, z, smooth.radius)) {
        if (collider.gate !== null && view.world.gates[collider.gate]) continue
        bellShadow.addStatic(collider, cos, sin)
      }
    }
    for (const enemy of view.enemies) {
      if (!enemy.alive || enemy.id === MOTHS) continue
      if (isBroken(view) || (isTongue(enemy) && isTongueInside(view.boss?.tongue, enemy))) continue
      const x = lerp(enemy.px, enemy.x, t)
      const z = lerp(enemy.pz, enemy.z, t)
      const facing = lerpAngle(enemy.pfacing, enemy.facing, t)
      const y = ground.heightAt(x, z)
      bellShadow.addActor(
        x,
        z,
        enemyRadius(enemy.id),
        facing,
        actorShadow(enemy.id, enemy.shield),
        y,
      )
    }
    bellShadow.finish()
    uniforms.tBellShadow.value.needsUpdate = true
    bellShadowMs.add(performance.now() - start)
  }

  /** 고정 장면이 직접 주는 순간들. 게임에서는 feedback.ts가 사건으로 같은 함수를 부른다 */
  const updateMoments = (view: RenderView) => {
    const { fx, enemies } = view
    if (!fx) return
    if (fx.strike && fx.strike.tick !== strikeTick) {
      const { tick, x, z } = fx.strike
      strikeTick = tick
      let slot = -1
      let nearest = STRUCK_REACH
      for (let i = 0; i < enemies.length; i++) {
        const away = Math.hypot(enemies[i].x - x, enemies[i].z - z)
        if (!enemies[i].alive || away >= nearest) continue
        nearest = away
        slot = i
      }
      hits.land(tick, x, z, slot, slot < 0 ? 0 : enemies[slot].gen)
      // 고정 장면은 맞은 직후의 멈춘 틱이다. 첫 프레임부터 메를 맞은 자리에 둔다
      const hit = Math.round(view.player.motionTicks / 2)
      actors.player.swing(hit, Math.round(hit / 2))
      actors.player.land()
      const away = Math.hypot(x - player.x, z - player.z) || 1
      particles.strike(fx.strike, (x - player.x) / away, (z - player.z) / away)
    }
    if (fx.quench && fx.quench.tick !== quenchTick) {
      quenchTick = fx.quench.tick
      const { normal, gentle } = QUENCH_SECONDS
      particles.quench(fx.quench)
      smooth.quench(quenchTick / TICKS_PER_SEC, settings.hitFlash < 1 ? gentle : normal)
    }
    particles.show(fx.particles)
  }

  const strikeLight: PointLightRequest[] = []
  const updatePoints = (view: RenderView, clock: number, seconds: number, first: boolean) => {
    let requests: readonly PointLightRequest[] = view.fx?.pointLights ?? strikeLight
    if (!view.fx) {
      const struck = hits.light(clock, ground.heightAt)
      strikeLight.length = 0
      if (struck) strikeLight.push(struck)
      feedback.lights(clock, strikeLight)
      parts.bossLights?.(clock, strikeLight)
      requests = strikeLight
    }
    points.update(requests, player.x, player.z, smooth.bell, I0, seconds, first)
  }

  /** 구운 빛을 읽어 화면의 값을 따라가게 한다. 고정 불에는 가까운 장판의 불을 더한다 */
  const follow = (shown: Float32Array, x: number, z: number, rate: number) => {
    ground.sample(x, z, sampled)
    sampled[2] += fields.fireAt(x, z)
    for (let c = 0; c < 3; c++) shown[c] += (sampled[c] - shown[c]) * rate
  }

  const center = new Vector3()
  /** 몸의 가운데가 화면에 드는가. 몸 반경과 1 m의 여유를 둔다 */
  const isOnScreen = (x: number, y: number, z: number, radius: number): boolean => {
    center.set(x, y + 0.9, z).applyMatrix4(camera.matrixWorldInverse)
    const halfHeight = -center.z * Math.tan((camera.fov * Math.PI) / 360)
    const margin = radius + CULL_MARGIN
    return (
      Math.abs(center.y) < halfHeight + margin &&
      Math.abs(center.x) < halfHeight * camera.aspect + margin
    )
  }
  const tickOf = ({ motionTick, frozen }: MotionView, t: number) => motionTick + (frozen ? 0 : t)

  const heatNow = { rgb: [0, 0, 0] }
  /** 휘두르는 동안만 메머리의 자리를 적는다 */
  const blade = { low: new Float32Array(3), high: new Float32Array(3) }
  /** 바닥의 호를 이미 그린 휘두름. 한 번에 하나만 남긴다 */
  let marked = false
  /** 담금장이의 약공격의 호와 강공격의 띠를 바닥에 남긴다. 크기는 판정의 도형 그대로다. 다른 직업의 자국은 vfx/jobFx.ts가 그린다 */
  const markSwing = ({ head, motion, facing }: RenderView['player'], tick: number) => {
    const { act } = actors.player
    const step = LIGHTS.indexOf(motion as (typeof LIGHTS)[number])
    if ((step < 0 && motion !== 'heavy') || act.hit <= 0 || act.tick < act.hit - 2) {
      marked = false
      return
    }
    if (marked || act.tick > act.hit + 2) return
    marked = true
    const { x, z } = player
    if (step < 0) {
      const { shape } = JOBS[DEFAULT_JOB].heavy
      if (shape.kind !== 'lane') return
      const { length, width } = shape
      parts.marks?.lane('cleft', tick, { x, z, facing, long: length, half: width / 2 })
      return
    }
    const swing = jobHead(DEFAULT_JOB, head).light[step]
    if (swing.kind !== 'sector') return
    const { degrees, radius } = swing
    const half = Math.min((degrees * Math.PI) / 360, Math.PI)
    // 2타만 왼쪽에서 오른쪽으로 돈다. 쌍메는 셋이 모두 한쪽으로 돈다
    const way = step === 1 && head !== 'head.twin' ? 2 : 1
    parts.marks?.arc('sweep', tick, { x, z, facing, radius, half }, way)
  }
  const updateTrail = (view: RenderView, now: number) => {
    const job = view.run?.job ?? DEFAULT_JOB
    const glow = view.run?.goals?.glow ?? null
    parts.marks?.wear(glow, heatColor)
    if (job === DEFAULT_JOB) markSwing(view.player, view.time.tick)
    if (!trail) return
    const { act } = actors.player
    const isSwing =
      act.hit > 0 &&
      (act.motion.startsWith('light') || act.motion === 'heavy' || act.motion === 'skill')
    const [from, to] = act.motion === 'quench' ? [11.5, 16.5] : [act.hit - act.strike, act.hit + 3]
    if ((isSwing || act.motion === 'quench') && act.tick >= from && act.tick <= to) {
      // 쇠가 가른 바람은 메의 끝보다 멀리, 판정의 사거리까지 닿는다
      const step = LIGHTS.indexOf(act.motion as (typeof LIGHTS)[number])
      const shape =
        step >= 0
          ? jobHead(job, view.player.head).light[step]
          : act.motion === 'heavy'
            ? JOBS[job].heavy.shape
            : null
      // 불줄기는 휘두르지 않는다. 띠는 vfx/jobFx.ts의 불이 대신한다
      if (job !== 'job.bellows' || shape === null || shape.kind === 'sector') {
        const goal = shape === null ? 0 : shape.kind === 'lane' ? shape.length : shape.radius
        const { low, high } = actors.hammer
        // 불대의 부채는 불이 채우고, 끌날의 강공격은 곧은 찌르기다. 둘은 쇠의 길이만큼만 긋는다
        const isShort = job === 'job.bellows' || (job === 'job.edge' && shape?.kind === 'lane')
        reachOut(low, high, player, isShort ? 0 : goal, blade, JOB_REACH[job])
        trail.add(blade.low, blade.high, now)
      }
    }
    heatColor(smooth.heat, heatOut, glow)
    // 식은 메는 쇠의 옅은 잔상만 남긴다
    const [r, g, b] = heatNow.rgb
    trail.update(now, r + 0.08, g + 0.09, b + 0.1)
  }
  const heatOut = {
    set(r: number, g: number, b: number) {
      heatNow.rgb[0] = r
      heatNow.rgb[1] = g
      heatNow.rgb[2] = b
    },
  }

  const updateActors = (
    view: RenderView,
    alpha: number,
    t: number,
    seconds: number,
    first: boolean,
  ) => {
    const start = performance.now()
    const rate = 1 - Math.exp(-seconds / BAKED_SECONDS)
    actors.begin()
    contacts.begin()
    if (view.player.alive) {
      follow(baked.player, player.x, player.z, first ? 1 : rate)
      const { pfacing, facing } = view.player
      actors.setPlayer(
        view.player,
        player.x,
        player.y,
        player.z,
        lerpAngle(pfacing, facing, alpha),
        tickOf(view.player, alpha),
        view.time.tick + alpha,
        smooth.heat,
        baked.player,
        first,
      )
      updateTrail(view, view.time.tick + alpha)
      contacts.add(player.x, player.z, PLAYER_RADIUS)
    }
    for (let i = 0; i < view.enemies.length; i++) {
      const enemy = view.enemies[i]
      if (!enemy.alive || isBroken(view)) continue
      const fresh = baked.gens[i] !== enemy.gen
      if (fresh) {
        baked.gens[i] = enemy.gen
        baked.enemies[i] ??= new Float32Array(3)
      }
      const x = lerp(enemy.px, enemy.x, t)
      const z = lerp(enemy.pz, enemy.z, t)
      follow(baked.enemies[i], x, z, first || fresh ? 1 : rate)
      if (enemy.id === MOTHS) continue
      const y = ground.heightAt(x, z)
      const radius = enemyRadius(enemy.id)
      // 보스의 자락은 몸 반경보다 멀리 끌린다
      if (!isOnScreen(x, y, z, enemy.id.startsWith('boss.') ? 5 : radius)) continue
      const facing = lerpAngle(enemy.pfacing, enemy.facing, t)
      const white = hits.white(i, enemy.gen, view.time.tick + alpha)
      const now = view.time.tick - view.time.worldTickAge + t
      actors.addEnemy(enemy, i, x, y, z, facing, tickOf(enemy, t), now, baked.enemies[i], white)
      if (!enemy.hidden && !(isTongue(enemy) && isTongueInside(view.boss?.tongue, enemy))) {
        contacts.add(x, z, HOVERERS.has(enemy.id) ? 1.7 * radius : radius)
        tread.add(x, z, radius)
      }
    }
    actors.addLogs(view.hazards, t)
    actors.addThrown(view, t)
    for (const body of folk) {
      const { def, lightAt } = body
      follow(body.baked, lightAt.x, lightAt.z, first ? 1 : rate)
      const y = ground.heightAt(def.x, def.z)
      if (!isOnScreen(def.x, y, def.z, FOLK_REACH)) continue
      moveFolk(body, view.player.alive ? player : null, (view.time.tick + alpha) / 60, seconds)
      actors.addFolk(body, y)
      contacts.add(def.x, def.z, body.folk.radius)
    }
    actors.finish(view.time.tick + alpha)
    contacts.finish()
    tread.finish(seconds, first)
    uniforms.tTread.value.needsUpdate = true
    instancesMs.add(performance.now() - start)
  }

  const frustum = new Frustum()
  const plateBox = new Box3()
  const toClip = new Matrix4()
  /** 표식의 판이 화면에 걸치는가. 땅의 높낮이만큼 위아래로 넉넉히 본다 */
  const isPlateSeen = (x: number, z: number, size: number): boolean => {
    plateBox.min.set(x, player.y - PLATE_RISE, z)
    plateBox.max.set(x + size, player.y + PLATE_RISE, z + size)
    return frustum.intersectsBox(plateBox)
  }

  const lineA = new Float32Array(4)
  const lineB = new Float32Array(4)
  const updateMarkers = (view: RenderView, t: number, seconds: number, first: boolean) => {
    const pulse = uniforms.uBell.value.w
    const [boilRing, quenchRing] = uniforms.uMarkRing.value
    frustum.setFromProjectionMatrix(
      toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    boilRing.w = 0
    quenchRing.w = 0
    markers.begin(isPlateSeen)
    for (const enemy of view.enemies) {
      if (!enemy.alive || enemy.id === MOTHS || view.ending) continue
      if (enemy.hidden || (isTongue(enemy) && view.boss?.tongue?.hidden)) continue
      const x = lerp(enemy.px, enemy.x, t)
      const z = lerp(enemy.pz, enemy.z, t)
      if (Math.hypot(x - player.x, z - player.z) > QUENCH_REACH) continue
      markers.mediumRing(x, z, enemyRadius(enemy.id) + MEDIUM_RING_GAP, enemy.medium)
    }
    if (view.player.alive && view.player.motion !== 'dead' && !view.ending) {
      const { boil, quenchTarget, quenchRadius } = view.player
      markers.feetRings(player.x, player.z, smooth.heat, view.player.charge01 ?? 0)
      if (boil.state === 'running' || boil.state === 'held') {
        const held = boil.state === 'held'
        const radius = lerp(1.2, 7, boil.left01)
        // 끓음을 연 타격의 빛에 겹치지 않게 막대(ui.css의 ignite)와 함께 0.3초에 걸쳐 켠다
        const lit = Math.min((1 - boil.left01) / BOIL_RISE, 1)
        markers.boilBand(player.x, player.z, radius, held, pulse * lit)
        boilRing.set(player.x, player.z, radius, 1)
      }
      const rings = quenchRings.update(quenchTarget, view.enemies, quenchRadius, t, seconds, first)
      for (const ring of rings) {
        markers.quenchRing(ring.x, ring.z, ring.radius, pulse, ring.level)
      }
      // 연기는 지금 표적의 고리에서만 비켜난다
      if (rings[0]) quenchRing.set(rings[0].x, rings[0].z, rings[0].radius, rings[0].level)
    }
    for (let i = 0; i < view.hazards.length; i++) {
      const hazard = view.hazards[i]
      drawn[i] ??= {
        gen: -1,
        a: new Float32Array(4),
        b: new Float32Array(4),
        dropped: LONG_BEFORE,
        level: 1,
        fill: 1,
      }
      const kept = drawn[i]
      const left = 1 - (view.time.tick - kept.dropped) / DROP_TICKS
      if (left > 0 && left <= 1) markers.telegraph(kept.a, kept.b, 0, kept.level * left, kept.fill)
      if (!writeTelegraph(hazard, lineA, lineB, 0)) {
        // 취소를 알리지 않고 사라졌으면 판정한 것이다. 채움을 지우고 어두워진 테두리만 옅어진다
        if (kept.gen >= 0 && kept.dropped === LONG_BEFORE) {
          kept.dropped = view.time.tick
          kept.level = STRUCK_LEVEL
          kept.a[3] = 0
          markers.telegraph(kept.a, kept.b, 0, kept.level)
        }
        continue
      }
      lineB[3] = (hazard.shape?.kind === 'circle' && hazard.inner) || 0
      const bright = Math.min(0.5 + (0.5 * hazard.elapsed) / RAISE_TICKS, 1)
      const fill = volleyFill(view.hazards, hazard)
      markers.telegraph(lineA, lineB, 0, bright, fill)
      if (left > 0) continue
      kept.gen = hazard.gen
      kept.a.set(lineA)
      kept.b.set(lineB)
      kept.dropped = LONG_BEFORE
      kept.level = 1
      kept.fill = fill
    }
    markers.finish()
  }

  const onScreen = (x: number, z: number, radius: number) => isOnScreen(x, player.y, z, radius)

  const interpolatePlayer = (from: TransformView, alphaNow: number) => {
    // 순간 이동한 틱은 두 자리 사이를 미끄러지지 않는다
    const alpha = isTeleport(from.x - from.px, from.z - from.pz, 1 / TICKS_PER_SEC) ? 1 : alphaNow
    player.x = lerp(from.px, from.x, alpha)
    player.z = lerp(from.pz, from.z, alpha)
    // 발은 그린 땅에 놓는다. sim의 높이는 삼각형 사이를 다르게 이어 한 칸에서 어긋난다
    player.y = ground.heightAt(player.x, player.z)
  }

  const followPlayer = (seconds: number, snap: boolean) => {
    const isFar = Math.hypot(player.x - followed.x, player.z - followed.z) > FOCUS.jump
    const rate = snap || isFar ? 1 : 1 - Math.exp(-seconds / FOCUS.seconds)
    followed.x += (player.x - followed.x) * rate
    followed.z += (player.z - followed.z) * rate
  }

  /** 화면에서 커서가 있는 쪽으로 주시점을 옮긴다 */
  const followCursor = ({ ending }: RenderView, seconds: number, snap: boolean) => {
    const reach = settings.cursorLead ? LEAD.distance * Math.SQRT1_2 : 0
    // 엔딩에서는 커서 대신 종을 본다
    const away = ending ? Math.hypot(ending.bell.x - player.x, ending.bell.z - player.z) : 0
    const share = Math.min(ENDING_LEAD.share, ENDING_LEAD.most / Math.max(away, 1))
    const goalX = ending ? share * (ending.bell.x - player.x) : reach * (cursor.x - cursor.y)
    const goalZ = ending ? share * (ending.bell.z - player.z) : reach * (cursor.x + cursor.y)
    const rate = snap ? 1 : 1 - Math.exp(-seconds / (ending ? ENDING_LEAD.seconds : LEAD.seconds))
    lead.x += (goalX - lead.x) * rate
    lead.z += (goalZ - lead.z) * rate
  }

  return {
    player,
    smooth,
    get bellShadowMs() {
      return bellShadowMs.value()
    },
    get instancesMs() {
      return instancesMs.value()
    },
    update(view, alpha) {
      const { time } = view
      const now = (time.tick + alpha) / TICKS_PER_SEC
      const seconds = lastSeconds === null ? 0 : Math.max(now - lastSeconds, 0)
      const { x: fromX, z: fromZ } = player
      interpolatePlayer(view.player, alpha)
      // 처음, 되살아난 때, 순간 이동한 때는 빛과 안개가 따라오는 시간 없이 새 자리의 값에 선다
      const first =
        lastSeconds === null ||
        (view.player.alive && !wasAlive) ||
        isTeleport(player.x - fromX, player.z - fromZ, seconds)
      lastSeconds = now
      wasAlive = view.player.alive

      const district = districtOfChunk.get(chunkOf(player.x, player.z))
      target.heat = (view.player.heat / 10) * heatLeft(view)
      target.lightRadius = view.player.lightRadius
      target.readable = settings.readable
      target.sootStage = view.world.sootStage
      target.restored = district !== undefined && (view.world.districts[district] ?? null) !== null
      updateMoments(view)
      feedback.play(view)
      smooth.update(target, now, first)

      const isPlunging = view.player.motion === 'quench' && view.player.heat > 0 && !view.ending
      hush.update(isPlunging, seconds, first)
      uniforms.uBellPos.value.set(player.x, player.y + LIGHT_HEIGHT, player.z, player.y)
      uniforms.uBell.value.set(
        smooth.radius,
        (BELL.base + BELL.perHeat * smooth.heat) * hush.level * heatLeft(view),
        now,
        0.85 + 0.15 * Math.cos(4 * Math.PI * now),
      )
      uniforms.uBellColor.value = smooth.bell
      uniforms.uAmbient.value = smooth.ambient
      uniforms.uMoon.value = smooth.moon
      uniforms.uFog.value.x = smooth.fogStart
      uniforms.uFog.value.y = smooth.fogMax

      followCursor(view, seconds, first)
      followPlayer(seconds, first)
      focus.x = followed.x + lead.x
      focus.z = followed.z + lead.z
      focusY += (player.y - focusY) * (first ? 1 : 1 - Math.exp(-seconds / FOCUS_Y_SECONDS))
      const distance = settings.cameraDistance
      const place = (offX: number, offZ: number) => {
        const x = focus.x + offX
        const z = focus.z + offZ
        camera.position.set(
          x + TO_CAMERA[0] * distance,
          focusY + TO_CAMERA[1] * distance,
          z + TO_CAMERA[2] * distance,
        )
        camera.lookAt(x, focusY, z)
        camera.updateMatrixWorld()
      }
      place(0, 0)
      writeCutouts(
        uniforms.uCutout.value,
        camera,
        uniforms.uOutput.value,
        player,
        view.hazards,
        ground.heightAt,
      )
      // 컷아웃은 밀리기 전의 카메라로 정했다. 벽의 구멍이 화면과 함께 떨지 않는다
      kick.offset(time.tick + alpha, pushed)
      if (pushed.x !== 0 || pushed.z !== 0) place(pushed.x, pushed.z)

      updateLamps(view)
      uniforms.uTeleCount.value = pickTelegraphs(
        view.hazards,
        player.x,
        player.z,
        uniforms.uTeleA.value,
        uniforms.uTeleB.value,
      )
      const { uTeleA, uTeleB, uTeleCount } = uniforms
      writeInner(view.hazards, uTeleA.value, uTeleB.value, uTeleCount.value)
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      updateShadow(view, t)
      updatePoints(view, time.tick + alpha, seconds, first)
      fields.update(view.fields, seconds, onScreen, view.foeFields)
      updateActors(view, alpha, t, seconds, first)
      feedback.simmer(view, smooth.heat)
      updateMarkers(view, t, seconds, first)
    },
    consume: feedback.consume,
    focus,
    setCursor(x, y) {
      cursor.x = Math.min(Math.max(x, -1), 1)
      cursor.y = Math.min(Math.max(y, -1), 1)
    },
  }
}
