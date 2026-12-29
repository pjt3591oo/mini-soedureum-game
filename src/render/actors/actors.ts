// 뷰의 플레이어와 적을 파트의 인스턴스로 옮긴다.
import type { Scene } from 'three'
import { BOSSES, CHAR_MOTHER_ATTACKS, isReadyBoss } from '../../data/bosses.ts'
import { DELVE_GATES } from '../../data/delve.ts'
import { ENEMIES } from '../../data/enemies.ts'
import { JOBS, jobHead } from '../../data/jobs.ts'
import { LOG_FLIGHT_TICKS } from '../../data/regionFoes.ts'
import type { GlowId } from '../../shared/goals.ts'
import type { RegionId } from '../../shared/ids.ts'
import { DEFAULT_JOB, type JobFieldData, type JobId } from '../../shared/jobs.ts'
import type { EntityRef, Vec2 } from '../../shared/types.ts'
import type { EnemyView, HazardView, PlayerView, RingerView, SimView } from '../../sim/view.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { ALBEDO, EMISSIVE, GLOWS, MEDIUM_BODY } from '../materials/palette.ts'
import type { Rgb } from '../post/toneMap.ts'
import { branchIn } from '../vfx/skillMarks.ts'
import { type Animator, createAnimator, SINK_TICKS } from './animator.ts'
import type { ContourPass } from './contourPass.ts'
import { createCorpses, type LastBody } from './corpses.ts'
import type { FolkBody } from './folk.ts'
import { createAct, mixPose, POSE_AT, smooth } from './motion.ts'
import { type ActorLook, createPartPool, writePart } from './partPool.ts'
import { FOE_ARMS, foeSize, isRegional, lookOf, SHAMBLER_REGIONS } from './regionLooks.ts'
import { createTongueCue } from './rigs/bellTongue.ts'
import { chainPose, swungChain, WEIGHT_SPAN } from './rigs/chainer.ts'
import { CHAIN_POSE, chainOf, ELITE_SIZE, eliteVisual } from './rigs/elites.ts'
import { dressed, gearKey } from './rigs/gear.ts'
import { createBellowsCue } from './rigs/greatBellows.ts'
import {
  nailsOf,
  PROP_POSE,
  STAKE_SINK,
  stakeVisuals,
  THROWN_POSE,
  thrownChain,
} from './rigs/skillProps.ts'
import { part } from './rigs/visual.ts'
import {
  bodyOf,
  createPose,
  createVisual,
  JOB_CLOTH,
  strikingEnd,
  type Visual,
  visualIn,
} from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE } from './skeleton.ts'
import type { SkinModel } from './skins/skinStore.ts'
import { createWardrobe } from './skins/wardrobe.ts'
import { createThrown } from './thrown.ts'

export const PLAYER_HEIGHT = 1.8
/** 맞은 몸의 붉은 번쩍임(틱). 5틱을 그대로 두고 4틱에 걸쳐 꺼진다 */
const HURT_FLASH = { hold: 5, fade: 4 }
/** 적의 몸에 가려진 자리에 비치는 윤곽. 매질과 외곽선의 찬 빛과 갈리는 등불색이다 */
const VEIL: Rgb = [1.05, 0.5, 0.16]
/** 강조선은 쓸 때 0.9를 곱한다(05의 14.1절) */
const ACCENT = EMISSIVE.accent.map((c) => c * 0.9) as unknown as Rgb
const OUTLINE = { elite: 2, readable: 1.5 } as const

/** 몸 반경(m). M0의 장면에 없는 적은 비틀쇠로 본다 */
export const enemyRadius = (id: string): number =>
  isReadyBoss(id)
    ? BOSSES[id].radius
    : id in ENEMIES
      ? ENEMIES[id as keyof typeof ENEMIES].radius
      : ENEMIES['enemy.shambler'].radius

/** 재 매질의 허리 아래도 상체와 같은 검은 쇠다. 재는 셰이더가 무릎 아래와 윗면에 얼룩으로 얹는다 */
const ASHEN_IRON = ALBEDO.shellUpper.map((c) => c * 0.6) as unknown as Rgb
const IRON_ROUGH = 0.5
/** 새 적의 팔. 칠이 앉아 제 색으로 읽힌다 */
const FOE_ROUGH = 0.85

/** 메머리의 열색. 겹고리와 같은 네 색을 겹이 바뀌는 열기에서 잇는다 */
const HEAT_STOPS = [EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow, EMISSIVE.signal]
/** 벼림빛이 열 단계마다 잿빛으로 바래는 정도와, 본디 빛에 견준 밝기 */
const GLOW_FADE = [0, 0.1, 0.25, 0.5]
const GLOW_LEVEL = [1, 0.8, 0.6, 0.85]
const LUMA: Rgb = [0.2126, 0.7152, 0.0722]
const lumaOf = (c: Readonly<Rgb>): number =>
  LUMA[0] * Math.max(c[0], 0) + LUMA[1] * Math.max(c[1], 0) + LUMA[2] * Math.max(c[2], 0)
/**
 * 벼림빛의 네 열색. 밝기의 차례는 본디 빛을 따르되 적열과 황열은 눌러, 달군 쇠가 칠한 장난감처럼 뜨지 않게 한다.
 * 식은 쪽은 색이 깊고 백열은 희게 바랜다
 */
const glowStops = (glow: GlowId): Rgb[] =>
  HEAT_STOPS.map((stop, i) => {
    const gray = lumaOf(GLOWS[glow])
    const tint = GLOWS[glow].map((c) => c + (gray - c) * GLOW_FADE[i]) as unknown as Rgb
    const size = 0.35 * lumaOf(tint) + 0.4 * Math.max(...tint)
    const k = (GLOW_LEVEL[i] * lumaOf(stop)) / size
    return tint.map((c) => c * k) as unknown as Rgb
  })
const GLOW_STOPS = new Map<GlowId, Rgb[]>()
function stopsOf(glow: GlowId | null): readonly Readonly<Rgb>[] {
  if (!glow) return HEAT_STOPS
  const stops = GLOW_STOPS.get(glow) ?? glowStops(glow)
  GLOW_STOPS.set(glow, stops)
  return stops
}
export function heatColor(
  heat: number,
  out: { set(...rgb: number[]): void },
  /** 입힌 벼림빛. 열 단계는 밝기로 그대로 읽힌다 */
  glow: GlowId | null = null,
): void {
  const stops = stopsOf(glow)
  // 네 열 단계의 가운데(12, 37, 62, 87)에서 제 색이 된다
  const at = Math.min(Math.max((heat - 12) / 25, 0), 3)
  const low = Math.min(Math.floor(at), 2)
  const t = at - low
  const mix = (c: number) => stops[low][c] + (stops[low + 1][c] - stops[low][c]) * t
  out.set(mix(0), mix(1), mix(2), heat)
}

/** 화면의 몸이 뷰의 방향을 따라 도는 시간 상수(초). sim은 한 틱에 돌아선다 */
const TURN_SECONDS = { run: 0.055, act: 0.028 }

/** 메머리의 양 끝과 매달린 자리(월드) */
export interface HammerSpots {
  low: Float32Array
  high: Float32Array
}

/** 보스의 자리(월드). 숯과 재와 점광이 여기에 맞춘다. 화면 밖이면 마지막 값이다 */
export interface BossSpots {
  x: number
  y: number
  z: number
  facing: number
  /** 두 손끝의 가운데와 가슴 앞 */
  hands: Float32Array
  chest: Float32Array
  /** `Visual.core` 파트의 월드 행렬(열 우선 16칸) */
  core: Float32Array
  /** `core`를 마지막으로 적은 때(틱). 화면 밖이거나 사라졌으면 그대로 남는다 */
  coreAt: number
  /** `Visual.tip` 파트의 월드 행렬. `core`와 함께 적는다 */
  tip: Float32Array
}

export interface Actors {
  /** 큰풀무의 주둥이와 돌풍, 종의 혀의 흔들림, 엔딩의 단계를 읽는다. 이 프레임의 `addEnemy`보다 먼저 부른다 */
  cue(
    view: Pick<SimView, 'boss' | 'hazards'> &
      Partial<Pick<SimView, 'ending' | 'time' | 'run'>> & {
        readonly jobFields?: readonly Readonly<JobFieldData>[]
      },
  ): void
  readonly boss: Readonly<BossSpots>
  readonly hammer: HammerSpots
  /** 휘두름, 스킬, 적중, 맞음을 플레이어의 몸에 알린다. 이 프레임의 `setPlayer`보다 먼저 부른다 */
  readonly player: Animator
  /** 가독성 강화. 모두에게 외곽선을 두르고 재질을 밝힌다 */
  setReadable(next: boolean): void
  begin(): void
  setPlayer(
    view: PlayerView,
    x: number,
    y: number,
    z: number,
    facing: number,
    tick: number,
    /** 이 세계의 지금(틱) */
    now: number,
    heat: number,
    baked: Float32Array,
    /** 처음 그리거나 순간 이동했다. 지난 자세를 잇지 않는다 */
    fresh: boolean,
  ): void
  addEnemy(
    view: EnemyView,
    slot: number,
    x: number,
    y: number,
    z: number,
    facing: number,
    tick: number,
    now: number,
    baked: Float32Array,
    /** 섞을 흰색 0~0.65 */
    white: number,
  ): void
  /** 예고 `hazard`에 떨어질 장작이나 그물이 (x, z)에서 손을 떠났다 */
  tossLog(hazard: EntityRef, x: number, z: number): void
  /** 날고 있는 장작. `t`는 다음 틱까지의 몫이다 */
  addLogs(hazards: readonly HazardView[], t: number): void
  /** 날고 있는 그물과 떨어져 덮인 그물, 구르는 찌끼 공 */
  addThrown(view: Pick<SimView, 'hazards' | 'projectiles' | 'time'>, t: number): void
  /** 마을 사람. 자세와 빛은 folk.ts가 정한다 */
  addFolk(body: FolkBody, y: number): void
  /** 받은 모형을 그릴 층을 만든다. 셰이더를 엮은 뒤 `wearSkins`를 불러야 몸이 입는다 */
  addSkins(models: readonly SkinModel[]): void
  wearSkins(models: readonly SkinModel[]): void
  /** 맞은 적의 상체가 때린 쪽으로 꺾인다 */
  flinch(target: EntityRef, dirX: number, dirZ: number, strength: number): void
  /**
   * 마지막으로 그린 자세 그대로 부순다. 화면 밖이었으면 false다.
   * `flash`는 겉에 섞는 흰색, `ember`는 깨진 속이 타오르는 세기 0~1이다
   */
  shatter(
    target: EntityRef,
    dirX: number,
    dirZ: number,
    at: number,
    flash: number,
    ember: number,
    /** 크게 맞았다. (toX, toZ)까지 `ticks` 동안 날아가 거기서 부서진다 */
    flung?: { toX: number; toZ: number; ticks: number } | null,
  ): boolean
  /** 날던 몸이 떨어졌다. 거기서부터 부서진다 */
  land(target: EntityRef, tick: number): void
  /** 뚜껑지기의 방패를 떼어 날린다 */
  breakShield(target: EntityRef, dirX: number, dirZ: number, at: number): void
  /** 탕도 갈고리를 던졌다. `length`는 갈고리가 닿은 거리(m)다 */
  hook(tick: number, facing: number, length: number, branch?: 0 | 1 | 2): void
  /** 금 감이 `stacks`겹 걸렸다. `until`까지 못이 박혀 보인다 */
  nail(target: EntityRef, stacks: number, until: number): void
  /** 플레이어의 몸이 붉게 번쩍인다. `strength`는 섞는 비율 0~1이다 */
  hurt(tick: number, strength: number): void
  /** 플레이어의 지금 자세를 재색 실루엣으로 남긴다 */
  ghost(tick: number): void
  finish(now: number): void
  dispose(): void
}

/** 적의 칸마다 기억하는 것 */
interface Slot {
  gen: number
  /** 마지막으로 그린 프레임의 번호. 잇달아 그린 것이 아니면 새로 시작한다 */
  frame: number
  animator: Animator
  body: LastBody
  /** 비틀쇠가 태어난 지역 */
  region: RegionId | null
  /** 등지기의 등이 깨져 장대만 남았다 */
  lampOut: boolean
  /** 지난 프레임에 숨어 있었는가와, 보던 몸이 숨은 때(틱) */
  hidden: boolean
  hidAt: number
  shield: boolean
  /** 외피판이 다시 돋기 시작한 틱 */
  regrownAt: number
  /** 박힌 못의 겹과 빠지는 틱. 이 세대의 것만 그린다 */
  nails?: { gen: number; stacks: number; until: number }
}

/** 부서지기 전에 쓰러지고 있는 몸(보스). 뷰에서는 이미 사라졌다 */
interface Fall {
  body: LastBody
  entity: number
  at: number
  dirX: number
  dirZ: number
  ember: number
}
/** 외피판이 돋는 데 걸리는 틱, 2막의 자세로 넘어가는 시간 상수(초), 쓰러지는 자세로 이어지는 틱 */
const PLATE_GROW_TICKS = 40
const SWEEP_TICKS = CHAR_MOTHER_ATTACKS['attack.skirtSweep'].strikeTicks
/** 보스의 몸은 화면에서 커서, 맞을 때마다 통째로 하얘지면 넓게 번쩍인다. 검은 몸에는 이만큼으로도 보인다 */
const BOSS_WHITE = 0.12
const RAGE_SECONDS = 0.6
const FALL_BLEND_TICKS = 10
/** 엔딩의 마지막 단계에서 굳은 왼팔이 부서지는 때 0~1. 쇠허물이 먼저 갈라진다 */
const ARM_BREAKS_AT = 0.4
/** 잔상 사이의 가장 짧은 틱과 거리(m) */
const ECHO = { ticks: 5, gap: 0.6 }
/** 룩 검사가 스킬이 놓은 물건을 가르는 번호 */
const PROP_ENTITY = 251
/** 뛰어오른 모루등이 가장 높이 뜬 높이(m) */
const LEAP_HEIGHT = 4.2
/** 그을음꾼은 천장에서 떨어진다 */
const DROP_HEIGHT = 5.6
/** 현상범은 다른 정예보다 한 뼘 더 크다 */
const BOUNTY_SIZE = 1.12
/** 등불 안의 적이 더 받는 불빛(고정 불의 칸). 배수와 함께 읽히는 유일한 표다 */
const LAMP_GLOW = 0.75
const LAMP: ReadonlySet<string> = new Set(['bearerLamp'])
/** 불돋이가 달군 몸의 금. 다치지 않았어도 이만큼 달아 천천히 오르내린다 */
const KINDLED = { low: 0.72, high: 1, ticks: 44 }
/** 드러난 틈이 숨 쉬는 틱 */
const OPEN_TICKS = 36
/** 원형이 이미 정예의 크기인 적 */
const BORN_BIG: ReadonlySet<string> = new Set(['enemy.lump', 'enemy.ironCart'])
/** 던진 장작: 손의 높이와 더 솟는 높이(m), 도는 바퀴 */
const LOG_ARC = { hand: 1.6, top: 2.4, spins: 1.6 }
const LOG: Visual = { ...createVisual('enemy.logThrower'), parts: [part('logHeld', 'hips')] }
const IRON_ARM: ReadonlySet<string> = new Set(['ironUpperArm', 'ironLowerArm', 'ironHand'])

/** 한 바퀴를 치는 3타와 둘레를 치는 강공격에서 몸이 함께 도는 각. 판정 틱에 꼭 한 바퀴가 되어 메가 앞에 온다 */
const WHIRL_LEAD = 4
export function whirlOf(
  { head, motion }: Pick<PlayerView, 'head' | 'motion'>,
  tick: number,
  { hit, strike }: { hit: number; strike: number },
  job: JobId = DEFAULT_JOB,
): number {
  const third = jobHead(job, head).light[2]
  const spins =
    (motion === 'light3' && third.kind === 'sector' && third.degrees >= 300) ||
    (motion === 'heavy' && JOBS[job].heavy.shape.kind === 'circle')
  if (!spins || hit <= 0) return 0
  const from = Math.max(hit - strike - WHIRL_LEAD, 0)
  const t = Math.min(Math.max((tick - from) / (hit - from), 0), 1)
  return t === 1 ? 0 : 2 * Math.PI * t * t * (3 - 2 * t)
}

/** 화면의 적이 `on`을 넘으면 플레이어에게서 `near` m 밖의 몸을 성긴 껍데기로 그린다. `off`까지 줄어야 되돌린다 */
const THIN = { on: 44, off: 32, near: 5 }

export function createActors(
  scene: Scene,
  shared: SharedUniforms,
  firstReadable: boolean,
  contour: ContourPass,
  /** 먼동종의 자리 */
  bell: Readonly<Vec2> | null = null,
  heightAt: (x: number, z: number) => number = () => 0,
  /** 그 자리의 지역. 골짜기가 아닌 시험장에는 없다 */
  regionAt: (x: number, z: number) => RegionId | null = () => null,
): Actors {
  let readable = firstReadable
  const pool = createPartPool(scene, shared, ACCENT, readable, contour)
  const corpses = createCorpses(scene, shared, pool.bases)
  const wardrobe = createWardrobe()
  const look: ActorLook = {
    entity: 0,
    upper: ALBEDO.playerCloth,
    upperRough: 0.9,
    lower: ALBEDO.trousers,
    lowerRough: 0.9,
    crack: 0,
    flash: 0,
    ash: 0,
    ready: false,
    baked: new Float32Array(3),
    silhouette: null,
    veil: null,
    outlinePx: 0,
    plates: 0,
    plateGrown: 1,
    size: 1,
    far: false,
  }
  /** 그린 적의 수와, 떼로 보고 먼 몸을 성기게 그리는 중인가 */
  const crowd = { drawn: 0, thin: false, x: 0, z: 0 }
  const createBody = (id: string): LastBody => ({
    visual: createVisual(id),
    pose: createPose(),
    x: 0,
    y: 0,
    z: 0,
    facing: 0,
    upper: ALBEDO.shellUpper,
    upperRough: IRON_ROUGH,
    lower: ALBEDO.shellUpper,
    lowerRough: IRON_ROUGH,
    baked: new Float32Array(3),
    plates: 0,
    size: 1,
  })
  const slots: (Slot | undefined)[] = []
  const litBaked = new Float32Array(3)
  let wornGlow: GlowId | null = null
  /** 옛 종지기의 박자 */
  let ringer: RingerView | null = null
  const bellows = createBellowsCue()
  const tongue = createTongueCue(bell)
  /** 엔딩에서 굳은 왼팔이 부서져 내렸다 */
  let isFreed = false
  /** 낀 장비를 붙인 몸. 낀 것이나 손에 든 것이 바뀔 때만 다시 만든다 */
  let run: SimView['run'] = null
  /** 굴과 거리 안에서는 자리가 아니라 굴이 난 지역과 거리를 따른다. 좌표가 골짜기와 겹친다 */
  let delveRegion: RegionId | null = null
  let job: JobId = DEFAULT_JOB
  /** 잔상을 마지막으로 남긴 틱과 자리 */
  const echo = { at: Number.NEGATIVE_INFINITY, x: 0, z: 0 }
  let worn = { base: null as Visual | null, key: '', visual: null as Visual | null }
  const wear = (base: Visual): Visual => {
    const key = gearKey(run)
    if (!run || key === '') return base
    if (worn.base !== base || worn.key !== key || !worn.visual) {
      worn = { base, key, visual: dressed(base, run, job) }
    }
    return worn.visual ?? base
  }
  const thrown = { at: Number.NEGATIVE_INFINITY, facing: 0, length: 0, branch: 0 as 0 | 1 | 2 }
  /** 말뚝을 처음 본 틱. 다시 박으면 다시 내려온다 */
  let staked = { x: Number.NaN, z: Number.NaN, at: 0 }
  const player = createAnimator(0)
  const playerBody = createBody('player')
  const hammer = { low: new Float32Array(3), high: new Float32Array(3) }
  let frame = 0
  let shownFacing = 0
  let lastNow = 0
  const boss: BossSpots = {
    ...{ x: 0, y: 0, z: 0, facing: 0 },
    hands: new Float32Array(3),
    chest: new Float32Array(3),
    core: new Float32Array(16),
    coreAt: Number.NEGATIVE_INFINITY,
    tip: new Float32Array(16),
  }
  let falling: Fall | null = null
  const fallAct = createAct('dead')
  const fallPose = createPose()
  let lastEnemyNow = 0
  const logs: ({ gen: number; x: number; y: number; z: number } | undefined)[] = []
  const logPose = createPose()
  const lobbed = createThrown(heightAt)
  const placeThrown: Parameters<typeof lobbed.add>[3] = (visual, pose, x, y, z, facing, size) => {
    look.size = size
    pool.add(visual, pose, x, y, z, facing, look)
  }
  const pain = { tick: Number.NEGATIVE_INFINITY, strength: 0 }

  const remember = (
    body: LastBody,
    animator: Animator,
    x: number,
    y: number,
    z: number,
    facing: number,
  ) => {
    body.pose.set(animator.pose)
    body.x = x
    body.y = y
    body.z = z
    body.facing = facing
    body.upper = look.upper
    body.upperRough = look.upperRough
    body.lower = look.lower
    body.lowerRough = look.lowerRough
    body.baked.set(look.baked)
    body.plates = look.plates
    body.size = look.size
  }
  /** 쓰러지는 보스를 그린다. 다 누우면 그 자세 그대로 부순다 */
  const drawFall = (now: number) => {
    if (!falling) return
    const { body, entity, at, dirX, dirZ, ember } = falling
    const { visual, x, y, z, facing } = body
    const age = Math.max(now - at, 0)
    fallAct.tick = age
    visual.pose(fallAct, fallPose)
    mixPose(body.pose, fallPose, smooth(Math.min(age / FALL_BLEND_TICKS, 1)), fallPose)
    if (age >= (visual.fallTicks ?? 0)) {
      body.pose.set(fallPose)
      corpses.shatter(body, dirX, dirZ, now, 0, ember, null)
      falling = null
      return
    }
    look.entity = entity
    look.upper = body.upper
    look.upperRough = body.upperRough
    look.lower = body.lower
    look.lowerRough = body.lowerRough
    look.crack = 1
    look.flash = 0
    look.ash = 1
    look.ready = false
    look.baked = body.baked
    look.silhouette = null
    look.veil = null
    look.outlinePx = 0
    look.plates = body.plates
    look.plateGrown = 1
    look.size = body.size
    pool.add(visual, fallPose, x, y, z, facing, look)
    writeCore(visual, x, y, z, facing, now)
  }
  /** 바로 앞 프레임에 그린 그 적 */
  const seen = ({ index, gen }: EntityRef) => {
    const slot = slots[index]
    return slot?.gen === gen && slot.frame === frame ? slot : null
  }
  /** 마지막으로 놓은 뼈대에서 보스의 두 손과 가슴을 읽는다 */
  const writeCore = (
    { parts, core, tip }: Visual,
    x: number,
    y: number,
    z: number,
    facing: number,
    now: number,
  ) => {
    const heart = core && parts.find(({ shape }) => shape === core)
    if (!heart) return
    writePart(heart, pool.bones, x, y, z, facing, boss.core)
    boss.coreAt = now
    const end = tip && parts.find(({ shape }) => shape === tip)
    if (end) writePart(end, pool.bones, x, y, z, facing, boss.tip)
  }
  const writeBoss = (x: number, y: number, z: number, facing: number) => {
    Object.assign(boss, { x, y, z, facing })
    const { bones } = pool
    const [r, l] = [BONE_INDEX.handR * BONE_STRIDE, BONE_INDEX.handL * BONE_STRIDE]
    const c = BONE_INDEX.chest * BONE_STRIDE
    const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
    // 손은 손목에서 손끝 쪽으로 0.3 m, 가슴은 앞으로 0.3 m 나간 자리다
    const at = (k: number) => [
      (bones[r + 9 + k] + bones[l + 9 + k]) / 2 - 0.15 * (bones[r + 3 + k] + bones[l + 3 + k]),
      bones[c + 9 + k] + 0.24 * bones[c + 3 + k] + 0.45 * bones[c + k],
    ]
    const [bx, by, bz] = [at(0), at(1), at(2)]
    ;[boss.hands, boss.chest].forEach((out, i) => {
      out[0] = x + bx[i] * cos - bz[i] * sin
      out[1] = y + by[i]
      out[2] = z + bx[i] * sin + bz[i] * cos
    })
  }
  /** 뼈 `bone`의 축(0이 x, 3이 y)을 따라 `along`만큼 나간 자리의 월드 좌표 */
  const writeEnd = (
    out: Float32Array,
    bone: number,
    axis: 0 | 3,
    along: number,
    x: number,
    y: number,
    z: number,
    facing: number,
  ) => {
    const o = bone * BONE_STRIDE
    const { bones } = pool
    const bx = bones[o + 9] + bones[o + axis] * along
    const bz = bones[o + 11] + bones[o + axis + 2] * along
    const cos = Math.cos(facing)
    const sin = Math.sin(facing)
    out[0] = x + bx * cos - bz * sin
    out[1] = y + bones[o + 10] + bones[o + axis + 1] * along
    out[2] = z + bx * sin + bz * cos
  }
  /** 베어 지나기와 열두 번 벼림은 지나온 자리에 잔상을 남긴다. 바닥을 채우지 않게 시간과 거리를 둔다 */
  const leaveEcho = (now: number, x: number, z: number) => {
    const { act } = player
    const isDash = act.motion === 'skill' && act.skill === 'skill.edgeDash' && act.tick <= act.hit
    const isFlurry =
      act.channel === 'skill.edgeFlurry' ||
      (act.motion === 'skill' && act.skill === 'skill.edgeFlurry')
    const gap = Math.hypot(x - echo.x, z - echo.z)
    if ((isDash || isFlurry) && now - echo.at >= ECHO.ticks && (gap >= ECHO.gap || isFlurry)) {
      echo.at = now
      echo.x = x
      echo.z = z
      corpses.ghost(playerBody, now)
    }
  }

  return {
    hammer,
    boss,
    player,
    setReadable(next) {
      readable = next
      const { body, hotTool } = pool.materials
      for (const { uniforms } of [body, hotTool]) uniforms.uReadable.value = next ? 1 : 0
    },
    cue(view) {
      bellows.cue(view)
      tongue.cue(view)
      ringer = view.boss?.ringer ?? null
      const { ending, time } = view
      run = view.run
      const delve = view.run?.delve
      delveRegion = view.run?.street
        ? 'region.sunkenStreet'
        : delve
          ? (DELVE_GATES.find(({ id }) => id === delve.gate)?.region ?? null)
          : null
      job = view.run?.job ?? DEFAULT_JOB
      const lasting = view.jobFields?.find(
        ({ alive, skill }) =>
          alive && (skill === 'skill.chainWhirl' || skill === 'skill.edgeFlurry'),
      )
      player.act.channel = lasting?.skill ?? null
      const breaks = ending?.step === 'cracking' && ending.step01 >= ARM_BREAKS_AT
      if (breaks && !isFreed && time) {
        corpses.shedParts(playerBody, IRON_ARM, time.tick)
      }
      isFreed = breaks || ending?.step === 'done'
    },
    begin() {
      frame += 1
      crowd.thin = crowd.drawn > (crowd.thin ? THIN.off : THIN.on)
      crowd.drawn = 0
      pool.begin()
    },
    setPlayer(view, x, y, z, facing, tick, now, heat, baked, fresh) {
      crowd.x = x
      crowd.z = z
      look.entity = 0
      look.upper = JOB_CLOTH[job] ?? ALBEDO.playerCloth
      look.upperRough = 0.9
      look.lower = ALBEDO.trousers
      look.lowerRough = 0.9
      look.crack = 0
      const age = now - pain.tick
      const fading = 1 - Math.max(age - HURT_FLASH.hold, 0) / HURT_FLASH.fade
      look.flash = age >= 0 ? pain.strength * Math.max(fading, 0) : 0
      look.ash = 0
      look.ready = false
      look.baked = baked
      look.silhouette = ACCENT
      look.veil = VEIL
      look.outlinePx = 0
      look.size = 1
      const glow = run?.goals?.glow ?? null
      heatColor(heat, pool.materials.heat, glow)
      if (glow !== wornGlow) {
        // 달군 메의 결은 네 열색을 자리마다 따로 읽는다
        wornGlow = glow
        const { uScale, uCrack, uSignal } = pool.materials.hotTool.uniforms
        const [black, red, yellow, white] = stopsOf(glow)
        uScale.value[0].set(...black)
        uCrack.value.set(...red)
        uScale.value[1].set(...yellow)
        uSignal.value.set(...white)
      }
      if (fresh) shownFacing = facing
      else {
        const isRunning = view.motion === 'run' || view.motion === 'idle' || view.motion === 'flask'
        const seconds = Math.max(now - lastNow, 0) / 60
        const turn = facing - shownFacing
        const near = turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))
        shownFacing +=
          near * (1 - Math.exp(-seconds / (isRunning ? TURN_SECONDS.run : TURN_SECONDS.act)))
      }
      lastNow = now
      const state = isFreed ? 'freed' : view.wedgeInHand ? 'carrying' : 'plain'
      const visual = wardrobe.player(wear(bodyOf(job, view.head, state)), job)
      playerBody.visual = visual
      player.act.head = view.head
      player.update(visual, view, tick, now, x, z, shownFacing, fresh)
      const turned = shownFacing - whirlOf(view, tick, player.act, job)
      pool.add(visual, player.pose, x, y, z, turned, look)
      const [low, high] = strikingEnd(job, view.head, view.motion)
      if (job === 'job.chain') {
        const chain = swungChain(player.pose, pool.bones, view.head)
        pool.add(chain, chainPose, x, y, z, turned, look)
        writeEnd(hammer.low, WEIGHT_SPAN.bone, 0, low, x, y, z, turned)
        writeEnd(hammer.high, WEIGHT_SPAN.bone, 0, high, x, y, z, turned)
      } else {
        writeEnd(hammer.low, BONE_INDEX.tool, 3, low, x, y, z, turned)
        writeEnd(hammer.high, BONE_INDEX.tool, 3, high, x, y, z, turned)
      }
      remember(playerBody, player, x, y, z, turned)
      leaveEcho(now, x, z)
      look.silhouette = null
      look.veil = null
      look.flash = 0
      look.entity = PROP_ENTITY
      const chain = thrownChain(thrown.length, now - thrown.at, thrown.branch)
      if (chain) pool.add(chain, THROWN_POSE, x, y, z, thrown.facing, look)
      const { stake } = view
      if (!stake) staked.x = Number.NaN
      else {
        if (stake.x !== staked.x || stake.z !== staked.z) {
          staked = { x: stake.x, z: stake.z, at: now }
        }
        const sunk = Math.min((now - staked.at) / STAKE_SINK, 1)
        const top = heightAt(stake.x, stake.z) + 0.9 * (1 - sunk * sunk)
        pool.add(
          stakeVisuals[branchIn(run, 'skill.echoStake')],
          PROP_POSE,
          stake.x,
          top,
          stake.z,
          0.4,
          look,
        )
      }
    },
    addEnemy(view, index, x, ground, z, facing, tick, now, baked, white) {
      const y =
        ground + (view.id === 'enemy.sootSweep' ? DROP_HEIGHT : LEAP_HEIGHT) * (view.aloft01 ?? 0)
      const body = MEDIUM_BODY[view.medium]
      look.entity = index + 1
      look.upper = ALBEDO.shellUpper
      const isAsh = view.medium === 'ash'
      look.upperRough = IRON_ROUGH
      look.lower = isAsh ? ASHEN_IRON : body.color
      look.lowerRough = isAsh ? IRON_ROUGH : body.rough
      look.ash = isAsh ? 1 : 0
      look.crack = 1 - view.health01
      look.flash = view.id.startsWith('boss.') ? white * BOSS_WHITE : white
      look.ready = view.executable
      look.baked = baked
      if (view.lamplit) {
        litBaked.set(baked)
        litBaked[2] += LAMP_GLOW
        look.baked = litBaked
      }
      look.veil = null
      look.silhouette = view.motion.endsWith('.windup') ? EMISSIVE.ash : null
      look.outlinePx = view.elite ? OUTLINE.elite : readable ? OUTLINE.readable : 0
      const slot = slots[index] ?? {
        gen: -1,
        frame: -1,
        animator: createAnimator(index + 1),
        body: createBody(view.id),
        shield: true,
        regrownAt: Number.NEGATIVE_INFINITY,
        region: null,
        lampOut: false,
        hidden: false,
        hidAt: Number.NEGATIVE_INFINITY,
      }
      slots[index] = slot
      const fresh = slot.gen !== view.gen || slot.frame !== frame - 1
      if (slot.gen !== view.gen) {
        // 태어난 곳의 겉모습을 죽을 때까지 지닌다
        slot.region = isRegional(view.id) ? (delveRegion ?? regionAt(x, z)) : null
        slot.body.id = view.id
        slot.lampOut = view.lamp === 'broken'
        const variant = lookOf(index, view.gen)
        const bare = eliteVisual(
          visualIn(view.id, slot.region, variant),
          ...([view.id, view.elite, view.elite2] as const),
          view.bounty !== undefined,
        )
        slot.body.visual = wardrobe.foe(bare, view.id, variant, slot.region)
      }
      if (slot.region) {
        look.upper = SHAMBLER_REGIONS[slot.region].shell
        look.upperRough = FOE_ROUGH
      } else if (view.id in FOE_ARMS) {
        look.upper = FOE_ARMS[view.id]
        look.upperRough = FOE_ROUGH
      }
      const { act } = slot.animator
      if (fresh) {
        act.encore = false
        act.rage = view.id.startsWith('boss.') && view.health01 <= 0.5 ? 1 : 0
      } else if (view.id.startsWith('boss.')) {
        const seconds = Math.max(now - lastEnemyNow, 0) / 60
        const goal = view.health01 <= 0.5 ? 1 : 0
        // 두 번 후리는 쓸기는 타격 구간이 길다. 회수가 끝날 때까지 적어 둔다
        if (view.motion === 'attack.skirtSweep.strike') act.encore = view.motionTicks > SWEEP_TICKS
        else if (view.motion.endsWith('.windup')) act.encore = false
        act.rage += (goal - act.rage) * (1 - Math.exp(-seconds / RAGE_SECONDS))
      }
      if (!fresh) {
        // 줄어든 판은 떨어져 나가고, 늘어난 판은 천천히 돋는다
        if (view.plates < slot.body.plates) {
          corpses.shedPlates(slot.body, view.plates, slot.body.plates, now)
        } else if (view.plates > slot.body.plates) slot.regrownAt = now
      }
      if (fresh) slot.regrownAt = Number.NEGATIVE_INFINITY
      if (view.id.startsWith('boss.')) lastEnemyNow = now
      look.plates = view.plates
      look.size = view.elite && !BORN_BIG.has(view.id) ? ELITE_SIZE : 1
      if (view.bounty) look.size *= BOUNTY_SIZE
      look.size *= foeSize(view.id, index, view.gen)
      look.plateGrown = smooth(
        Math.min(Math.max((now - slot.regrownAt) / PLATE_GROW_TICKS, 0.05), 1),
      )
      slot.gen = view.gen
      slot.frame = frame
      slot.shield = view.shield
      const { visual } = slot.body
      if (view.id === 'boss.greatBellows') bellows.steer(act, facing, now, fresh)
      if (view.id === 'boss.bellTongue') tongue.steer(act, x, z, facing, now, fresh)
      act.aloft = view.aloft01 ?? 0
      if (view.id === 'boss.oldRinger' && ringer) {
        act.beats = ringer.beats
        act.beat = ringer.beat
        act.beat01 = ringer.beat01
        if (ringer.beats > 0) act.lastBeat = ringer.beats - 1
      }
      slot.animator.update(visual, view, tick, now, x, z, facing, fresh)
      if (visual.crack) look.crack = Math.max(look.crack, visual.crack(slot.animator.pose))
      if (view.open) {
        // 틈이 드러난 동안에는 금이 크게 숨 쉰다. 지금 때리라는 뜻이다
        look.crack = Math.max(look.crack, 0.86 + 0.14 * Math.sin((2 * Math.PI * now) / OPEN_TICKS))
      }
      if (view.kindled) {
        const beat = 0.5 + 0.5 * Math.sin((2 * Math.PI * now) / KINDLED.ticks + index)
        look.crack = Math.max(look.crack, KINDLED.low + (KINDLED.high - KINDLED.low) * beat)
      }
      // 물밑이는 잠겨도 등이 물 위로 보인다
      const isHidden =
        view.hidden === true && !view.id.startsWith('boss.') && view.id !== 'enemy.mireLurker'
      // 보던 벽손은 가라앉는 동안 더 그린다. 처음부터 숨어 있던 것은 그리지 않는다
      if (fresh) slot.hidAt = Number.NEGATIVE_INFINITY
      else if (isHidden && !slot.hidden) slot.hidAt = now
      slot.hidden = isHidden
      // 종 안에 다 들어간 혀, 다 가라앉은 벽손, 천장에 붙은 그을음꾼은 그리지 않는다
      if (act.hoist >= 1 || (isHidden && now - slot.hidAt >= SINK_TICKS)) {
        remember(slot.body, slot.animator, x, y, z, facing)
        return
      }
      if (view.lamp === 'broken' && !slot.lampOut) {
        // 깨진 등이 장대에서 떨어진다
        slot.lampOut = true
        corpses.shedParts(slot.body, LAMP, now)
      }
      const without =
        view.id === 'enemy.lidbearer' && !view.shield
          ? 'crucibleLid'
          : slot.lampOut
            ? 'bearerLamp'
            : null
      crowd.drawn += 1
      look.far =
        crowd.thin &&
        !view.elite &&
        !view.id.startsWith('boss.') &&
        Math.hypot(x - crowd.x, z - crowd.z) > THIN.near
      pool.add(visual, slot.animator.pose, x, y, z, facing, look, without)
      look.far = false
      const isPulling = view.elite === 'elite.pulling' || view.elite2 === 'elite.pulling'
      const chain = isPulling && chainOf(visual, view.motion, view.motionTick)
      if (chain) pool.add(chain, CHAIN_POSE, x, y, z, facing, look)
      if (view.id.startsWith('boss.')) writeBoss(x, y, z, facing)
      writeCore(visual, x, y, z, facing, now)
      remember(slot.body, slot.animator, x, y, z, facing)
      const { nails } = slot
      if (nails && nails.gen === view.gen && now < nails.until) {
        look.silhouette = null
        look.outlinePx = 0
        pool.add(nailsOf(visual, nails.stacks), slot.animator.pose, x, y, z, facing, look)
      }
    },
    tossLog({ index, gen }, x, z) {
      logs[index] = { gen, x, y: heightAt(x, z), z }
    },
    addLogs(hazards, t) {
      for (let i = 0; i < hazards.length; i++) {
        const hazard = hazards[i]
        if (!hazard.alive || hazard.attack !== 'attack.logToss') continue
        const flown = 1 - (hazard.total - hazard.elapsed - t) / LOG_FLIGHT_TICKS
        if (flown <= 0) continue
        const from = logs[i]
        if (from?.gen !== hazard.gen) continue
        const share = Math.min(flown, 1)
        const facing = Math.atan2(hazard.z - from.z, hazard.x - from.x)
        const rise = LOG_ARC.hand + 4 * LOG_ARC.top * share * (1 - share) - LOG_ARC.hand * share
        const y = from.y + (heightAt(hazard.x, hazard.z) - from.y) * share
        logPose[POSE_AT.hips + 1] = rise + 0.12
        logPose[POSE_AT.hips + 4] = LOG_ARC.spins * 2 * Math.PI * share
        look.entity = 249
        look.crack = 1
        look.flash = 0
        look.ash = 0
        look.ready = false
        look.silhouette = null
        look.veil = null
        look.outlinePx = 0
        look.plates = 0
        look.size = 1.15
        const at = (a: number, b: number) => a + (b - a) * share
        pool.add(LOG, logPose, at(from.x, hazard.x), y, at(from.z, hazard.z), facing, look)
      }
    },
    addThrown(view, t) {
      look.entity = 249
      look.crack = 0
      look.flash = 0
      look.ash = 0
      look.ready = false
      look.silhouette = null
      look.veil = null
      look.outlinePx = 0
      look.plates = 0
      lobbed.add(view, t, logs, placeThrown)
    },
    addFolk({ def, folk, entity, pose, facing, baked }, y) {
      look.entity = entity
      look.crack = 0
      look.flash = 0
      look.ash = 0
      look.ready = false
      look.baked = baked
      look.silhouette = null
      look.veil = null
      look.outlinePx = 0
      look.plates = 0
      look.size = folk.size
      pool.add(wardrobe.folk(folk.visual, def.id), pose, def.x, y, def.z, facing, look)
    },
    flinch(target, dirX, dirZ, strength) {
      const slot = seen(target)
      slot?.animator.flinch(dirX, dirZ, slot.body.facing, strength)
    },
    shatter(target, dirX, dirZ, at, flash, ember, flung = null) {
      const slot = seen(target)
      if (!slot) return false
      if (slot.body.visual.fallTicks) {
        const body = { ...slot.body, pose: slot.body.pose.slice(), baked: slot.body.baked.slice() }
        falling = { body, entity: 250, at, dirX, dirZ, ember }
        return true
      }
      const { x, y, z } = slot.body
      const thrown = flung && {
        ...{ dx: flung.toX - x, dy: heightAt(flung.toX, flung.toZ) - y, dz: flung.toZ - z },
        ...{ ticks: flung.ticks, name: `${target.index}/${target.gen}` },
      }
      const without = slot.lampOut ? 'bearerLamp' : slot.shield ? null : 'crucibleLid'
      corpses.shatter(slot.body, dirX, dirZ, at, flash, ember, without, thrown)
      return true
    },
    land: ({ index, gen }, tick) => corpses.land(`${index}/${gen}`, tick),
    breakShield(target, dirX, dirZ, at) {
      const slot = seen(target)
      if (slot) corpses.breakPlate(slot.body, dirX, dirZ, at)
    },
    hook(tick, facing, length, branch = 0) {
      Object.assign(thrown, { at: tick, facing, length, branch })
    },
    nail({ index, gen }, stacks, until) {
      const slot = slots[index]
      if (slot) slot.nails = { gen, stacks, until }
    },
    hurt(tick, strength) {
      pain.tick = tick
      pain.strength = strength
    },
    addSkins(models) {
      pool.addSkins(models)
      corpses.addSkins(models)
    },
    wearSkins(models) {
      wardrobe.open(models.map(({ id, header }) => [id, header]))
    },
    ghost: (tick) => corpses.ghost(playerBody, tick),
    finish(now) {
      drawFall(now)
      pool.finish()
      corpses.update(now)
    },
    dispose() {
      pool.dispose()
      corpses.dispose()
    },
  }
}
