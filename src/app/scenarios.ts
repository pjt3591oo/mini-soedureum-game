// look과 load의 고정 뷰(06의 17.3절). 적 sim이 없는 M0에서 그림과 성능을 재는 가짜 데이터다.
// 좌표 (u, v)는 플레이어를 원점으로 한 화면 오른쪽과 위쪽(m)이다(04의 1.2절).
import { BELL_TONGUE } from '../data/bellTongue.ts'
import { ENEMIES } from '../data/enemies.ts'
import { STAGES } from '../data/stages.ts'
import { STAGE_MAPS } from '../data/world/stages/index.ts'
import { ashAt, moduleAt, type Structure } from '../data/world/structures.ts'
import { WORLD_DEF } from '../data/world/worldDef.ts'
import type {
  ParticleBurst,
  PointLightRequest,
  QuenchMoment,
  RenderWorld,
  SceneFxData,
} from '../render/types.ts'
import { CHUNK_SIZE, TICKS_PER_SEC } from '../shared/constants.ts'
import { hash, hashState } from '../shared/hash.ts'
import type { Medium } from '../shared/ids.ts'
import { STATUS_IDS } from '../shared/ids.ts'
import { createRng, nextFloat } from '../shared/rng.ts'
import { STAGE_IDS, type StageId } from '../shared/stages.ts'
import type { Vec2 } from '../shared/types.ts'
import { FOREMAN_IDS } from '../sim/save/catalog.ts'
import { createNewSave } from '../sim/save/schema.ts'
import { PlayerState, STATE_CLASSES } from '../sim/state.ts'
import type { EnemyData, FieldData, HazardData, SimViewData, TransformData } from '../sim/view.ts'
import { collidersOf, distanceToCollider } from '../sim/world/collide.ts'
import { type Collider, createSimWorld } from '../sim/world/world.ts'
import { createBattle } from './battle.ts'
import { createPondStage, type PondStageOptions } from './pondStage.ts'
import type { Stage } from './session.ts'
import type {
  BattleParams,
  EndingParams,
  PondParams,
  SceneParams,
  UrlParams,
  ValleyPlace,
  WorldParams,
} from './urlParams.ts'
import { createWorldStage } from './worldStage.ts'

/** 청크 (5, 14)의 가운데. 룩 장면의 마당이 청크 하나에 들어가 라이트맵이 한 장이면 된다 */
export const SCENE_CENTER: Readonly<Vec2> = { x: 352, z: 928 }
const YARD_SIZE = 30

/** 점등이 끝난 지 1000초가 지났다(05의 17.3절) */
const LONG_AGO = -1000 * TICKS_PER_SEC
/** 룩 장면의 멈춘 시계. 앞서 시작한 연출의 틱이 음수가 되지 않을 만큼만 크다 */
const LOOK_TICK = 600

const MEDIUMS: readonly Medium[] = ['oil', 'water', 'ash']

type UV = readonly [u: number, v: number]

function place([u, v]: UV): Vec2 {
  return {
    x: SCENE_CENTER.x + (u + v) * Math.SQRT1_2,
    z: SCENE_CENTER.z + (u - v) * Math.SQRT1_2,
  }
}

const angleTo = (from: Vec2, to: Vec2) => Math.atan2(to.z - from.z, to.x - from.x)

/** 직전 틱과 지금이 같은, 가만히 선 자리 */
function still({ x, z }: Vec2, facing: number): TransformData {
  return { x, y: 0, z, facing, px: x, py: 0, pz: z, pfacing: facing }
}

export function createScenario(
  params: SceneParams | BattleParams | WorldParams | PondParams | EndingParams,
): Stage {
  if (params.scenario === 'world') return createWorldStage(params)
  if (params.scenario === 'pond') return createPond(params)
  if (params.scenario === 'ending') return createEnding(params)
  if (!('heat' in params)) return createBattle(params)
  return params.scenario === 'look' ? createLook(params) : createLoad(params)
}

type Wedges = NonNullable<PondStageOptions['shown']>['wedges']

/**
 * 세 지역을 살피는 자리. 숲: 둘레길, 종, 야영지, 통, 제단, 터의 어귀와 안, 그을음 둑의 앞, 쐐기문의 앞.
 * 벌: 어귀, 굴뚝 종, 바가지, 제단, 관, 수렁 가, 수렁 종, 솥지기 터. 능선: 어귀, 돌층 종, 돌계단, 버팀벽, 제단, 바람 구간, 갈비, 큰풀무 터.
 * 안뜰: 쐐기문의 안, 거푸집 야영지, 서쪽 회랑, 종의 뒤, 무너진 천장 밑, 담금통, 먼동종의 앞
 */
const VALLEY_SPOTS: Readonly<Record<ValleyPlace, readonly [x: number, z: number]>> = {
  ...{ way: [360, 510], stoke: [300, 501], kiln: [228, 409], vat: [109, 457], altar: [113, 598] },
  ...{ logs: [191, 685], ash: [275, 745], mouth: [140, 772], yard: [123, 802] },
  ...{ bank: [146, 251], wedge: [507, 619] },
  ...{ slag: [655, 512], stack: [728, 497], ladle: [818, 588], cinder: [919, 517] },
  ...{ pipe: [787, 320], mire: [872, 650], mireBell: [878, 717], keeper: [900, 232] },
  ...{ ridge: [508, 360], step: [515, 305], stairs: [532, 339], buttress: [396, 238] },
  ...{ lee: [429, 123], wind: [486, 129], rib: [560, 99], bellows: [736, 99] },
  ...{ yardGate: [508, 596], frames: [455, 556], arcade: [434, 505], bellBack: [512, 430] },
  ...{ vault: [575, 447], bellVat: [566, 563], bell: [512, 473] },
}

/** 자리가 있는 스테이지. 여기 없으면 안뜰이다 */
const PLACE_STAGES: readonly (readonly [StageId, readonly ValleyPlace[]])[] = [
  [
    'stage.charWood',
    ['way', 'stoke', 'kiln', 'vat', 'altar', 'logs', 'ash', 'mouth', 'yard', 'bank'],
  ],
  ['stage.slagFlat', ['slag', 'stack', 'ladle', 'cinder', 'pipe', 'mire', 'mireBell', 'keeper']],
  ['stage.coldRidge', ['ridge', 'step', 'stairs', 'buttress', 'lee', 'wind', 'rib', 'bellows']],
]
const stageAt = (at: ValleyPlace): StageId =>
  PLACE_STAGES.find(([, places]) => places.includes(at))?.[0] ?? 'stage.greatFoundry'

/** 앞의 것을 모두 깨고 그 스테이지에 막 들어선 저장의 칸들. 앞 땅의 쐐기는 모두 박았다 */
function arrived(now: StageId) {
  const before = STAGE_IDS.slice(0, STAGE_IDS.indexOf(now))
  const beaten = before.flatMap((id) => FOREMAN_IDS.filter((boss) => boss === STAGES[id].boss))
  return {
    stage: { now, cleared: before, away: {} },
    foremen: { beaten: beaten.sort(), wedgesDriven: beaten.length as 0 | 1 | 2 | 3 },
    ...(before.includes('stage.sunkenStreet') && { ringerDown: true as const }),
  }
}
const bellsOf = (id: StageId) => STAGE_MAPS[id].layout.districts.map(({ bell }) => bell).sort()

/** 배포판과 같은 무대에 주소로 고른 시설의 모습만 덧씌운다 */
function createPond(params: PondParams): Stage {
  const { seed, quality, restored, gate, used, at, soot, wedges } = params
  const now = at ? stageAt(at) : STAGE_IDS[params.stage - 1]
  const heat = ['cold', 'warm', 'hot', 'bright'].indexOf(gate)
  const fresh = createNewSave(seed ?? 1)
  // 이미 울린 회차를 이어 하는 것과 같다. 되살아날 종이 없어 시작 못에서 열린다
  const bells = { rung: restored ? bellsOf(now) : [], lastTouched: null }
  const stage = createPondStage(fresh.runSeed, quality, {
    ...((restored || now !== 'stage.pond') && { save: { ...fresh, ...arrived(now), bells } }),
    opened: gate === 'open',
    shown: {
      ...(heat > 0 && { gateHeat: { 'gate.cold': heat as 1 | 2 | 3 } }),
      ...(used && {
        chestsOpen: { 'poi.millCamp': true },
        rattlesLeft: { 'poi.pondAltar': 2 },
        vatsEmpty: { 'poi.oilVat': true },
      }),
      ...(wedges !== null && {
        wedges: [0, 1, 2].map((i) => (i < wedges ? 'driven' : 'socket')) as Wedges,
      }),
    },
  })
  if (soot !== null) stage.sim.applyPaused([{ type: 'debug', op: 'soot', stage: soot }])
  if (at !== null) {
    const [x, z] = VALLEY_SPOTS[at]
    stage.sim.applyPaused([
      { type: 'debug', op: 'kill' },
      { type: 'debug', op: 'teleport', x, z },
    ])
  }
  return stage
}

/**
 * 종의 혀 2막의 끝. 그 땅의 종을 모두 울리고 쐐기 셋을 박은 회차에서 디버그 명령으로 1막을 넘기고 종판을 다 달군다.
 * 저장하지 않는 회차다. 다음 틱에 엔딩이 열려 화면이 그 사건을 처음부터 받는다
 */
function createEnding({ seed, quality }: EndingParams): Stage {
  const fresh = createNewSave(seed ?? 1)
  const rung = bellsOf('stage.greatFoundry')
  const stage = createPondStage(fresh.runSeed, quality, {
    save: {
      ...fresh,
      level: BELL_TONGUE.level,
      bells: { rung, lastTouched: null },
      ...arrived('stage.greatFoundry'),
      world: { ...fresh.world, coldGateOpen: true, found: [...rung], done: [...rung] },
    },
  })
  const { sim } = stage
  const [x, z] = VALLEY_SPOTS.bell
  sim.step([{ type: 'debug', op: 'teleport', x, z }])
  // 몸이 서고 싸움이 열리는 데 두 틱이 든다
  for (let i = 0; i < 10 && sim.view.boss?.phase !== 1; i++) {
    sim.step(sim.view.boss ? [{ type: 'debug', op: 'kill' }] : [])
  }
  // 추가 종 안으로 물러난 뒤다. 첫 파도는 아직 오지 않는다
  for (let i = 0; i < BELL_TONGUE.withdrawTicks; i++) sim.step([])
  sim.applyPaused([{ type: 'debug', op: 'bell', heat: BELL_TONGUE.plateHeat }])
  sim.drainEvents()
  return stage
}

// ── 구조물 ─────────────────────────────────────────────────

const wallBay = (at: Vec2, facing: number) => moduleAt('lancetWall', at, facing)
const pillar = (at: Vec2) => moduleAt('clusteredPillar', at, 0)
const ash = (uv: UV, size: number, turn: number): Structure => ashAt(place(uv), size, turn)

function createWorld(
  size: number,
  bell: Vec2,
  structures: Structure[],
): { world: RenderWorld; colliders: Collider[] } {
  const colliders = structures.flatMap(collidersOf)
  const x = SCENE_CENTER.x - size / 2
  const z = SCENE_CENTER.z - size / 2
  const chunks: number[] = []
  for (let cz = Math.floor(z / CHUNK_SIZE); cz * CHUNK_SIZE < z + size; cz++) {
    for (let cx = Math.floor(x / CHUNK_SIZE); cx * CHUNK_SIZE < x + size; cx++) {
      chunks.push(cz * (WORLD_DEF.size / CHUNK_SIZE) + cx)
    }
  }
  const world: RenderWorld = {
    ...createSimWorld({ def: WORLD_DEF, colliders, area: { x, z, size } }),
    ground: { x, z, size },
    districts: [{ id: 'district.scene', bell, chunks }],
    structures,
  }
  return { world, colliders }
}

// ── 뷰 ───────────────────────────────────────────────────

/** 장면이 채우고 고치는 뷰. render에는 읽기 전용인 `RenderView`로 넘어간다 */
interface SceneViewData extends SimViewData {
  fx: SceneFxData
}

function createEnemy(id: keyof typeof ENEMIES, at: TransformData, index: number): EnemyData {
  return {
    alive: true,
    gen: 0,
    id,
    ...at,
    motion: 'walk',
    // 한 무리가 발을 맞춰 걷지 않게 한다
    motionTick: (index * 17) % 60,
    motionTicks: 0,
    frozen: false,
    health01: 1,
    medium: MEDIUMS[index % MEDIUMS.length],
    elite: null,
    plates: 0,
    platesMax: 0,
    shield: id === 'enemy.lidbearer',
    statusMask: 0,
    executable: false,
  }
}

function createView(params: SceneParams, tick: number): SceneViewData {
  const player = new PlayerState(SCENE_CENTER.x, SCENE_CENTER.z)
  player.heat = params.heat
  return {
    time: { tick, worldTickAge: 0, worldTickSpan: 1 },
    player,
    enemies: [],
    moths: [],
    hazards: [],
    fields: [],
    projectiles: [],
    drops: [],
    world: {
      sootStage: params.soot,
      // 둑은 bank=1일 때 하나만 선다
      banks: {
        'bank.charWood': !params.bank,
        'bank.slagFlat': true,
        'bank.coldRidge': true,
        'bank.courtyard': true,
      },
      districts: { 'district.scene': params.restored ? LONG_AGO : null },
      gates: {},
      windZones: [],
    },
    boss: null,
    wave: null,
    fx: { strike: null, quench: null, pointLights: [], particles: [] },
  }
}

/** `advance`는 한 틱 진행한다. 고정 장면은 명령을 받지 않고 사건도 내지 않는다 */
function createStage(
  world: RenderWorld,
  view: SceneViewData,
  params: SceneParams,
  advance: () => void,
): Stage {
  return {
    world,
    settings: {
      quality: params.quality,
      gamma: 1,
      readable: params.readable,
      cameraDistance: params.cam,
      shake: 1,
      cursorLead: false,
      hitFlash: 1,
      slowmoLook: true,
      dynamicResolution: false,
      fixedBuffer: params.scenario === 'load' ? [1920, 1080] : null,
    },
    sim: {
      view,
      step: advance,
      applyPaused() {},
      drainEvents: () => [],
      hash: () => hashState(view, STATE_CLASSES),
    },
    recording: null,
  }
}

// ── 룩 장면 ────────────────────────────────────────────────

const SHAMBLER_A: UV = [1.6, 1.1]
const LIDBEARER: UV = [3.4, -1.9]
/** 비틀쇠 A~F의 자리 */
const SHAMBLERS: readonly UV[] = [
  SHAMBLER_A,
  [-1.9, 1.6],
  [0.2, 3.6],
  [-4.4, 1.4],
  [5.4, 3.4],
  [-4.2, 8.8],
]
/** V13에서 뚜껑지기는 벽에 가려진 자리로 옮긴다(04의 16.1절) */
const LIDBEARER_BEHIND_WALL: UV = [-0.4, 1.9]
const SIDE_BELL: UV = [-8.8, 7.6]

const RING_RADIUS = 1.5
const FILL_RADIUS = { min: 2.5, max: 10 }
const FILL_SPACING = 1.2
/** 04의 1.1절. 히트스톱 3틱이 끝난 바로 다음이고 핵이 아직 가장 밝다 */
const STRIKE_AGE = 4
/** 타격 핵의 높이(m). 04의 1.3절 */
const STRIKE_HEIGHT = 1
/**
 * 타격점 점광(05의 10.1절). 적중 4틱 뒤에 게임이 켜는 빛과 같다(render/frame/hits.ts, 테스트가 견준다).
 * [확정·2026-12-25 사용자 승인으로 조정] 세기를 낮추지 않고 룩 장면에서도 켠다. 게임에서 나오는 화면을 잰다.
 */
const STRIKE_LIGHT = { source: 'strike', color: 'bell', radius: 4, intensity: 1.4 } as const

/** 뚜껑지기, 비틀쇠 A~F, 채움 비틀쇠의 순서로 `foes`만큼. 예고의 주인이 늘 먼저다 */
function lookSpots({ foes, layout }: SceneParams, colliders: readonly Collider[]): Vec2[] {
  if (layout === 'ring') {
    return Array.from({ length: foes }, (_, i) => {
      const angle = (i / foes) * 2 * Math.PI - Math.PI / 4
      return place([RING_RADIUS * Math.cos(angle), RING_RADIUS * Math.sin(angle)])
    })
  }
  const lidbearer = layout === 'behindWall' ? LIDBEARER_BEHIND_WALL : LIDBEARER
  const spots = [lidbearer, ...SHAMBLERS].slice(0, foes).map(place)

  const rng = createRng(hash('look.foes'))
  for (let tries = 0; spots.length < foes; tries++) {
    if (tries > 10_000) throw new Error(`적 ${foes}체를 놓을 자리가 모자란다`)
    const angle = nextFloat(rng) * 2 * Math.PI
    const { min, max } = FILL_RADIUS
    // 넓이에 고르게 흩어지도록 반경의 제곱을 고른다
    const radius = Math.sqrt(min ** 2 + nextFloat(rng) * (max ** 2 - min ** 2))
    const at = {
      x: SCENE_CENTER.x + radius * Math.cos(angle),
      z: SCENE_CENTER.z + radius * Math.sin(angle),
    }
    const free =
      spots.every((each) => Math.hypot(each.x - at.x, each.z - at.z) >= FILL_SPACING) &&
      colliders.every((each) => distanceToCollider(at, each) >= ENEMIES['enemy.shambler'].radius)
    if (free) spots.push(at)
  }
  return spots
}

/** 화면 가로 방향. 앞면이 카메라를 본다 */
const FACE_CAMERA = Math.PI / 4

/**
 * 마당 둘레의 폐허. 곁종 하나가 틀에서 떨어져 깨졌고, 종을 걸던 사슬이 벽에 남았다.
 * 모두 플레이어에게서 6 m 밖이라 전투의 자리와 표식을 건드리지 않는다
 */
function ruins(wall: Vec2): Structure[] {
  return [
    // 앞면이 남쪽을 본다. 북서쪽 달빛이 구멍을 비스듬히 지나 화면 오른쪽으로 든다
    moduleAt('lancetDoorway', place([-11, 3.6]), 0),
    moduleAt('sideBellFrame', place(SIDE_BELL), FACE_CAMERA),
    moduleAt('fallenBell', place([8, -4.4]), FACE_CAMERA - 0.5),
    moduleAt('gableRubble', place([-7, -5.4]), FACE_CAMERA + 0.35),
    moduleAt('hangingChain', { x: wall.x - 0.44, z: wall.z }, Math.PI / 2),
    ash([-6.6, 1.4], 1.1, 0.4),
    ash([3.2, 6], 1, 2.1),
    ash([7, 3.6], 1.3, 1.2),
    ash([4.6, 6], 1.2, 0.9),
    ash([-10.2, 2.2], 1.3, 2.6),
    ash([-5.6, -6.4], 1.2, 0.2),
    ash([-8.6, 6.6], 1, 1.7),
    ash([10.8, 0.6], 1.6, 0.6),
  ]
}

function createLook(params: SceneParams): Stage {
  // 두 칸짜리 벽의 끝은 (8.9, 3.3)과 (3.3, 8.9)다. 남북으로 서고 앞면이 서쪽을 본다
  const wall = place([6.1, 6.1])
  const structures = [
    wallBay({ x: wall.x, z: wall.z - 2 }, Math.PI / 2),
    wallBay({ x: wall.x, z: wall.z + 2 }, Math.PI / 2),
    pillar(place([-7.2, 2.4])),
    pillar(place([2.2, 6.3])),
    ...ruins(wall),
  ]
  // 화면 가로 방향은 월드의 45°다
  if (params.layout === 'behindWall') structures.push(wallBay(place([0, -1.5]), Math.PI / 4))
  const { world, colliders } = createWorld(YARD_SIZE, place(SIDE_BELL), structures)

  const view = createView(params, LOOK_TICK)
  view.enemies = lookSpots(params, colliders).map((at, i) => {
    const id = i === 0 ? 'enemy.lidbearer' : 'enemy.shambler'
    // 비틀쇠 A(i = 1)가 기름, B가 물이 되도록 센다
    return createEnemy(id, still(at, angleTo(at, SCENE_CENTER)), i === 0 ? 2 : i - 1)
  })
  const [lidbearer, target] = view.enemies
  if (lidbearer) view.hazards = [raiseLid(lidbearer)]
  if (target) strike(view, target)
  if (params.moment === 'quench' && target) quench(view, params.heat, target)

  // 배치, 포즈, 시계를 고정한다. step은 같은 순간을 다시 그리게 할 뿐이다
  const shown = params.bank ? { ...world, banks: [lookBank()] } : world
  return createStage(shown, view, params, () => {})
}

/** 경계가 플레이어에게서 화면 위쪽으로 8 m 떨어진 둑(05의 17.3절) */
function lookBank() {
  const radius = 20
  const { x, z } = place([0, 8 + radius])
  const polygon = Array.from({ length: 8 }, (_, i) => ({
    x: x + radius * Math.cos((i * Math.PI) / 4),
    z: z + radius * Math.sin((i * Math.PI) / 4),
  }))
  return { id: 'bank.charWood', polygon }
}

/** 내려찍기 예고가 60% 찼다. 부채꼴은 룩의 판정용 도형이고 실제 공격은 원이다(04의 1.3절) */
function raiseLid(enemy: EnemyData): HazardData {
  enemy.motion = 'attack.lidSlam.windup'
  enemy.motionTick = 36
  enemy.motionTicks = 60
  return {
    alive: true,
    gen: 0,
    attack: 'attack.lidSlam',
    shape: { kind: 'sector', radius: 3, degrees: 90 },
    x: enemy.x,
    z: enemy.z,
    facing: enemy.facing,
    ground: true,
    elapsed: 36,
    total: 60,
  }
}

/**
 * 약공격이 맞은 지 4틱 뒤. 히트스톱이 지나 회수를 막 시작했다. 핵은 대상의 몸에서 플레이어를 보는 쪽에 있다.
 * 타격점 점광도 켠다. bellRatio는 이 점광이 닿지 않는 지면에서 잰다(05의 17.2절).
 */
function strike(view: SceneViewData, target: EnemyData): void {
  const { player, time } = view
  player.facing = angleTo(player, target)
  player.pfacing = player.facing
  player.motion = 'light1'
  player.motionTick = 13
  player.motionTicks = 24

  const radius = ENEMIES['enemy.shambler'].radius
  const at = {
    x: target.x - radius * Math.cos(player.facing),
    y: STRIKE_HEIGHT,
    z: target.z - radius * Math.sin(player.facing),
  }
  view.fx.strike = { tick: time.tick - STRIKE_AGE, ...at }
  view.fx.pointLights = [{ id: 0, ...at, ...STRIKE_LIGHT }]

  target.motion = 'stagger'
  target.motionTick = STRIKE_AGE
  target.motionTicks = 14
  target.health01 = 0.5
  target.statusMask = 1 << STATUS_IDS.indexOf('status.stagger')
}

/** 꽂은 지 9틱 뒤(05의 17.3절). 열기를 다 써서 빛은 6 m이고 히트스톱 중이다 */
function quench(view: SceneViewData, heat: number, target: EnemyData): void {
  const { player, time } = view
  // 꽂는 순간의 열기로 반경을 구한 뒤 비운다
  const radius = player.quenchRadius
  player.heat = 0
  player.motion = 'quench'
  player.motionTick = 25
  player.motionTicks = 45
  player.frozen = true
  target.frozen = true

  const { x, z } = target
  const moment: QuenchMoment = { tick: time.tick - 9, x, y: 0, z, heat, radius }
  view.fx = {
    strike: null,
    quench: moment,
    pointLights: [{ id: 0, source: 'quench', x, y: 1, z, color: 'white', radius, intensity: 1.4 }],
    particles: [
      { id: 0, kind: 'steam', bornTick: moment.tick, lifeTicks: 60, x, y: 0, z, radius, count: 60 },
    ],
  }
}

// ── 부하 장면(05의 19.2절) ────────────────────────────────────

const LOAD_SIZE = 3 * CHUNK_SIZE
const FILLER_COUNT = 1200

/** 플레이어는 이 원을 천천히 돈다 */
const PLAYER_PATH = { radius: 1.5, speed: 1.2 }

/** 적이 도는 원. 이웃한 원은 서로 반대로 돈다 */
const LOAD_RINGS = [
  { radius: 3, count: 5 },
  { radius: 4.5, count: 6 },
  { radius: 6, count: 8 },
  { radius: 7.5, count: 10 },
  { radius: 9, count: 11 },
] as const
const ENEMY_SPEED = 2.4

/** 걷기 → 준비 → 타격 → 회수를 되풀이한다 */
const ATTACKS = {
  'enemy.shambler': { attack: 'attack.shamblerSlam', windup: 54, recover: 40 },
  'enemy.lidbearer': { attack: 'attack.lidSlam', windup: 60, recover: 54 },
} as const
const WALK_TICKS = 90
const STRIKE_TICKS = 5

const FIELD_COUNT = 32
const FURROW_COUNT = 15
const FIELD_TICKS = { fireFurrow: 180, firePool: 240, ashCloud: 240, wetPatch: 240 }

const BURST_COUNT = 30
/** 묶음마다 다시 뿌리는 간격과 수명. 입자는 수명의 절반 넘게 사므로 다음 묶음이 덮을 때까지 모두 살아 있다 */
const BURST_EVERY = 60
const BURST_LIFE = 120
/**
 * 묶음 열씩의 입자 수. 불똥 1,000 + 증기 850 + 녹 조각 1,000에 떠다니는 재 150을 더해 3,000이다.
 * 풀의 크기와 같아 한 바퀴를 돌 때 꼭 60틱이 걸린다. 증기는 담금의 폭발 반경 6 m로 넓혀 실제로 보이게 한다
 */
const BURSTS = [
  { kind: 'spark', count: 100, radius: 2 },
  { kind: 'steam', count: 85, radius: 6 },
  { kind: 'rustChip', count: 100, radius: 2 },
] as const

const mod = (value: number, by: number) => ((value % by) + by) % by

function createLoad(params: SceneParams): Stage {
  const { world } = createWorld(LOAD_SIZE, { ...SCENE_CENTER }, loadStructures())
  const view = createView(params, 0)
  const spots = LOAD_RINGS.flatMap(({ radius, count }, ring) =>
    Array.from({ length: count }, (_, i) => ({
      radius,
      phase: (i / count) * 2 * Math.PI,
      turn: ring % 2 === 0 ? 1 : -1,
    })),
  ).slice(0, params.foes)

  view.enemies = spots.map((_, i) =>
    createEnemy(i % 4 === 3 ? 'enemy.lidbearer' : 'enemy.shambler', still(SCENE_CENTER, 0), i),
  )
  view.fields = Array.from({ length: FIELD_COUNT }, (_, i) => createField(i))
  const lights = loadLights()
  const particles = Array.from({ length: BURST_COUNT }, (_, i) => createBurst(i))
  view.fx = { strike: null, quench: null, pointLights: lights, particles }

  const { player, time } = view
  player.motion = 'run'

  const pose = () => {
    const { tick } = time
    walkCircle(player, PLAYER_PATH.radius, 0, 1, PLAYER_PATH.speed, tick)
    player.motionTick = tick
    view.enemies.forEach((enemy, i) => {
      const { radius, phase, turn } = spots[i]
      walkCircle(enemy, radius, phase, turn, ENEMY_SPEED, tick)
      poseAttack(enemy, tick + i * 23)
    })
    view.fields.forEach((field, i) => {
      const total = FIELD_TICKS[field.kind as keyof typeof FIELD_TICKS]
      field.left01 = 1 - ((tick + i * 7) % total) / total
    })
    // 첫 칸은 때린 자리다. 플레이어의 앞을 따라다닌다
    lights[0].x = player.x + 1.5 * Math.cos(player.facing)
    lights[0].z = player.z + 1.5 * Math.sin(player.facing)
    particles.forEach((burst, i) => {
      renewBurst(burst, i, tick)
    })
  }
  pose()
  // 첫 틱에는 이어 올 앞자리가 없다
  for (const each of [player, ...view.enemies]) {
    each.px = each.x
    each.pz = each.z
    each.pfacing = each.facing
  }

  return createStage(world, view, params, () => {
    time.tick += 1
    pose()
  })
}

/** 청크 아홉 장에 고르게 흩은 낮은 소품과, 전투 자리의 기둥 넷 */
function loadStructures(): Structure[] {
  const rng = createRng(hash('load.props'))
  const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)
  const structures = [
    pillar(place([-7.2, 2.4])),
    pillar(place([2.2, 6.3])),
    pillar(place([-3, 10.5])),
    pillar(place([9, 4])),
  ]
  while (structures.length < FILLER_COUNT) {
    const at = {
      x: SCENE_CENTER.x + between(-LOAD_SIZE / 2 + 1, LOAD_SIZE / 2 - 1),
      z: SCENE_CENTER.z + between(-LOAD_SIZE / 2 + 1, LOAD_SIZE / 2 - 1),
    }
    // 플레이어가 도는 자리는 비운다
    if (Math.hypot(at.x - SCENE_CENTER.x, at.z - SCENE_CENTER.z) < 3) continue
    structures.push({
      kind: 'filler',
      ...at,
      facing: between(0, Math.PI),
      width: between(0.6, 1.4),
      height: between(0.5, 1.2),
      depth: between(0.6, 1.4),
    })
  }
  return structures
}

/** 장면 가운데를 도는 원 위의 자리. 직전 값도 함께 옮긴다 */
function walkCircle(
  body: TransformData,
  radius: number,
  phase: number,
  turn: number,
  speed: number,
  tick: number,
): void {
  const angle = phase + (turn * speed * tick) / TICKS_PER_SEC / radius
  body.px = body.x
  body.pz = body.z
  body.pfacing = body.facing
  body.x = SCENE_CENTER.x + radius * Math.cos(angle)
  body.z = SCENE_CENTER.z + radius * Math.sin(angle)
  body.facing = mod(angle + (turn * Math.PI) / 2 + Math.PI, 2 * Math.PI) - Math.PI
}

function poseAttack(enemy: EnemyData, clock: number): void {
  const { attack, windup, recover } = ATTACKS[enemy.id as keyof typeof ATTACKS]
  let left = mod(clock, WALK_TICKS + windup + STRIKE_TICKS + recover)
  if (left < WALK_TICKS) {
    enemy.motion = 'walk'
    enemy.motionTick = left
    enemy.motionTicks = 0
    return
  }
  left -= WALK_TICKS
  if (left < windup) {
    enemy.motion = `${attack}.windup`
    enemy.motionTicks = windup
  } else if (left < windup + STRIKE_TICKS) {
    left -= windup
    enemy.motion = `${attack}.strike`
    enemy.motionTicks = STRIKE_TICKS
  } else {
    left -= windup + STRIKE_TICKS
    enemy.motion = `${attack}.recover`
    enemy.motionTicks = recover
  }
  enemy.motionTick = left
}

/** 불고랑 15줄(05의 10.4절의 최대)과 나머지 세 종류. 길이와 반경은 부하를 재려고 정한 값이다 */
function createField(i: number): FieldData {
  const angle = i * 2.4
  const radius = 2 + (i / FIELD_COUNT) * 9
  const at = {
    x: SCENE_CENTER.x + radius * Math.cos(angle),
    z: SCENE_CENTER.z + radius * Math.sin(angle),
  }
  const furrow = i < FURROW_COUNT
  return {
    alive: true,
    gen: 0,
    kind: furrow ? 'fireFurrow' : (['firePool', 'ashCloud', 'wetPatch'] as const)[i % 3],
    owner: 'player',
    ...at,
    facing: mod(angle, 2 * Math.PI),
    shape: furrow ? { kind: 'lane', length: 3.5, width: 0.8 } : { kind: 'circle', radius: 2 },
    left01: 1,
  }
}

/** 높음 프리셋의 칸 배정 그대로 1 + 1 + 1 + 2 + 7 = 12(05의 10.1절) */
function loadLights(): PointLightRequest[] {
  const light = (
    id: number,
    source: PointLightRequest['source'],
    uv: UV,
    color: PointLightRequest['color'],
    radius: number,
    intensity: number,
  ): PointLightRequest => ({ id, source, ...place(uv), y: 1, color, radius, intensity })
  return [
    light(0, 'strike', [0, 0], 'bell', 4, 1.4),
    light(1, 'echoStake', [-4, -3], 'red', 6, 1.4),
    light(2, 'quench', [4, 1], 'white', 6, 1.4),
    light(3, 'boss', [-2, 8], 'red', 5, 1),
    light(4, 'boss', [3, 8], 'red', 5, 1.4),
    ...Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * 2 * Math.PI
      return light(5 + i, 'ember', [9 * Math.cos(angle), 9 * Math.sin(angle)], 'red', 5, 0.6)
    }),
  ]
}

/** 셋에 하나는 가산, 둘은 알파 입자다(05의 13.5절) */
function createBurst(i: number): ParticleBurst {
  const angle = i * 2.4
  const { kind, count, radius } = BURSTS[i % BURSTS.length]
  const away = 2 + (i / BURST_COUNT) * 7
  return {
    id: i,
    kind,
    bornTick: 0,
    lifeTicks: BURST_LIFE,
    x: SCENE_CENTER.x + away * Math.cos(angle),
    y: 0.5,
    z: SCENE_CENTER.z + away * Math.sin(angle),
    radius,
    count,
  }
}

/** 묶음마다 1초에 한 번 다시 뿌린다. 떠다니는 재를 더해 언제나 3,000개가 살아 있다 */
function renewBurst(burst: ParticleBurst, i: number, tick: number): void {
  const age = mod(tick - i * (BURST_EVERY / BURST_COUNT), BURST_EVERY)
  const bornTick = tick - age
  if (burst.bornTick === bornTick && tick > 0) return
  burst.bornTick = bornTick
  // 틱 0에 이미 살아 있던 묶음이 0~29, 그 뒤로 하나씩 늘어난다
  burst.id = i + BURST_COUNT * Math.ceil(bornTick / BURST_EVERY)
}

// ── 변형 ───────────────────────────────────────────────────

const LOOK_BASE = {
  heat: 0,
  soot: 3,
  restored: false,
  foes: 7,
  cam: 28,
  moment: null,
  layout: null,
  readable: false,
  bank: false,
  quality: 'medium',
  paused: true,
  ui: false,
} satisfies Partial<SceneParams>

/** 04의 16.2절 */
const VARIANTS: Record<string, Partial<SceneParams>> = {
  V1: {},
  V2: { heat: 370 },
  V3: { heat: 620 },
  V4: { heat: 1000 },
  V5: { heat: 1000, moment: 'quench' },
  V6: { heat: 1000, foes: 24 },
  V7: { foes: 8, layout: 'ring' },
  V8: { soot: 0, restored: true },
  V9: { readable: true },
  V10: { quality: 'low' },
  V11: { cam: 24 },
  V12: { cam: 32 },
  V13: { layout: 'behindWall' },
  V14: { bank: true },
  V15: { restored: true },
}

/** 매개변수가 표의 변형과 모두 같으면 그 이름, 아니면 'custom' */
export function variantOf(params: UrlParams): string {
  if (params.scenario !== 'look') return 'custom'
  const same = (change: Partial<SceneParams>) =>
    Object.entries({ ...LOOK_BASE, ...change }).every(
      ([name, value]) => params[name as keyof SceneParams] === value,
    )
  return Object.keys(VARIANTS).find((id) => same(VARIANTS[id])) ?? 'custom'
}
