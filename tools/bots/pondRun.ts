// 스테이지 하나의 완주. 사람이 낼 수 있는 명령만으로 저장이 선 스테이지를 깨고 출구로 나갈 때까지, 마지막 스테이지면
// 종의 혀를 꺾고 엔딩이 끝날 때까지 간다. 여섯을 잇는 것은 storyRun.ts다. 부르기 전에 `enterStage`로 그 스테이지에 들어서 있어야 한다.
// 디버그 명령은 쓰지 않는다. 길은 지도를 아는 것으로 치고, 싸움은 `createBot`이, 끝 보스는 저마다의 봇이 한다. 뷰(`view.run`)와 이벤트만 읽는다.
import type { ReadyBossId } from '../../src/data/bosses.ts'
import { isExtraSlot } from '../../src/data/gearExtra.ts'
import { GOODS } from '../../src/data/goods.ts'
import { type JourneyStep, journeyOf } from '../../src/data/journey.ts'
import { XP_TO_NEXT } from '../../src/data/levels.ts'
import { STAGES } from '../../src/data/stages.ts'
import { STREET_GATE } from '../../src/data/street.ts'
import { stageHere } from '../../src/data/world/stages/index.ts'
import { STREET_LAYOUT } from '../../src/data/world/streetLayout.ts'
import type { UsableDef } from '../../src/data/world/worldDef.ts'
import { AIM_STEPS_PER_METER, HASH_INTERVAL_TICKS } from '../../src/shared/constants.ts'
import type { UsableGoodId } from '../../src/shared/growthIds.ts'
import { hash } from '../../src/shared/hash.ts'
import type { PoiId } from '../../src/shared/ids.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { distance } from '../../src/shared/math.ts'
import type { Command, DeepReadonly, MenuCommand, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import type { SimState } from '../../src/sim/state.ts'
import { streetWorld } from '../../src/sim/street/world.ts'
import type { RunView } from '../../src/sim/view.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openWorld } from '../../src/sim/world/land.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { createBellowsBot } from './bellowsBot.ts'
import { type Bot, createBot, HANDS, type HandId } from './bot.ts'
import { createKeeperBot } from './keeperBot.ts'
import { growNext, withLearned } from './learned.ts'
import { takeStance, withStance } from './stance.ts'
import { createTongueBot } from './tongueBot.ts'
import { createYardBot } from './yardBot.ts'

export interface PondRunOptions {
  /** 이 틱에 한 번 쓰러뜨린다. 봇이 스스로 쓰러지지 않아도 되살아나는 길을 본다 */
  fallAt?: number
  world: GeneratedWorld
  seed: number
  hand?: HandId
  maxTicks?: number
  /** 이 단계의 되울림을 돈다. 저장에 엔딩과 그 단계까지 연 것을 덧붙인다. 이미 그 단계를 돌던 저장이면 잇는다 */
  echo?: number
  /** 길가의 곁종도 울린다 */
  detour?: boolean
  /** 주 진행을 끝낸 뒤 이 차례로 들를 선택 자리. 있으면 모두 들러야 끝난다 */
  visits?: readonly PoiId[]
  /** 주 진행 뒤에 의뢰판에서 의뢰를 맡아 이만큼 마친다. 사냥, 되찾기, 현상범만 맡는다 */
  quests?: number
  /** 모루 서기를 얻으면 첫 칸에 바꿔 들고 도편수의 공격을 받아친다 */
  stance?: boolean
  /** 새 회차의 직업. 빼면 고유 스킬이 없는 담금장이다. 저장을 이으면 보지 않는다 */
  job?: JobId
  /** 이을 저장. 빼면 새 회차다 */
  save?: SaveData
  /** 저장을 요청할 때마다 부른다 */
  onSave?: (save: SaveData, reason: string, tick: number) => void
}

export interface PondRunResult {
  problems: string[]
  finished: boolean
  ticks: number
  deaths: number
  replay: Replay
  intervalHashes: number[]
  finalHash: number
  save: SaveData
  /** 이벤트의 이름마다 난 수 */
  counts: Record<string, number>
  /** 차례로 이룬 것과 그때의 틱, 레벨, 낀 세 부위의 아이템 레벨의 평균, 처치 */
  steps: { name: string; tick: number; level: number; itemLevel: number; kills: number }[]
  /** 쓰러진 자리와 때. `place`는 가장 가까운 무리나 지점이다 */
  falls: { tick: number; x: number; z: number; place: string; flasks: number }[]
  /** `STUCK_TICKS`가 넘도록 새 땅을 밟지도, 죽이지도, 줍지도, 할 일을 끝내지도 못한 동안 */
  stuck: { tick: number; ticks: number; x: number; z: number; task: string }[]
  /** 끝까지 남긴 적. 무리마다의 수다 */
  passed: Record<string, number>
  xpTotal: number
}

const SIGHT = 11
/** 이만큼 가까워지지 못하면 적을 못 본 체하고 걷는다 */
const IGNORE_AFTER = 900
/** 쓰러진 뒤 되살아나기를 누르기까지 */
const REVIVE_AFTER = 90
/** 문을 달굴 때 강공격을 모으기 시작하는 열기. 모으는 동안 식어도 적열이다 */
const GATE_HEAT = 330
/** 쐐기를 달굴 때. 백열은 750부터다 */
const WEDGE_HEAT = 800
/** 터의 한가운데에서 이만큼 안이면 숯어미와 싸우는 손으로 바꾼다(m) */
const YARD_REACH = 26
/** 담이 둘러 있는 터는 문을 지난 뒤에 바꾸고, 바꾼 뒤에는 `YARD_REACH`까지 그대로 둔다 */
const WALLED_REACH = 21
/** 먼동종 앞의 터에는 담이 없다. 들어설 때와 바꾼 뒤의 거리(m). 어귀(40 m)에서 일어나도 싸우는 손이다 */
const BELL_REACH = { enter: 41, leave: 43 }
/** 굴림바퀴의 터는 담이 18.4 m에 있다. 목을 지난 뒤에 바꾼다 */
const WHEEL_REACH = { enter: 14, leave: 18 }
/** 엔딩이 입력을 기다린 뒤 누르기까지(틱) */
const ENDING_AFTER = 60
/** 쓰려는 것이 이만큼 적 때문에 잠겨 있으면, 멀리서 맴도는 적까지 찾아가 싸운다 */
const LOCKED_AFTER = 300
const HUNT_SIGHT = 18
/** 이만큼 가까운 장비를 주우러 간다(m) */
/** 되울림에서 떨어진 것 하나를 쫓는 틱 */
const CHASE_TICKS = 480
const LOOT_REACH = 9
/** 떨어진 장비 앞에 이만큼 서 있어도 줍지 못하면 벽에 바짝 붙는다 */
const CLOSE_AFTER = 120
const PRESS_AGAIN = 30
/** 막힘으로 세는 길이. 60초다(07의 2.5절) */
export const STUCK_TICKS = 3_600
/** 새 땅을 밟았는지 보는 칸(m) */
const TRAIL = 4
/** 도편수의 생명이 이만큼 줄 때마다 나아간 것으로 친다 */
const BOSS_STEP = 0.05
/** 싸움이 끝났을 때 생명의 비율이 이보다 낮으면 다음 싸움 전에 한 병 마신다 */
const CALM_DRINK = 0.5
const DRINK_AGAIN = 90
/** 가방을 들여다보는 간격. 서투를수록 드물게 연다 */
const TIDY_EVERY: Partial<Record<HandId, number>> = { casual: 600, beginner: 3_600 }

type Usable = Vec2 & { kind: UsableDef['kind'] | 'wedge'; poi: PoiId }
type Task = { name: string; done(): boolean } & (
  | { kind: 'forge'; at: Vec2; door: Vec2; heat: number }
  | { kind: 'use'; what: Usable }
  | { kind: 'yard'; at: Vec2; boss: ReadyBossId }
  | { kind: 'room'; at: Vec2 }
  | { kind: 'loot' }
)

/** 거리는 벽이 모두 충돌체라 막힌 칸이 없다 */
const NO_BLOCK = new Uint8Array(STREET_LAYOUT.size ** 2)

export function runPond(options: PondRunOptions): PondRunResult {
  const { world, seed, hand = 'standard', detour = false, job, echo } = options
  const made = options.save ?? createNewSave(hash(seed, 'run'), job)
  const isRunning = echo !== undefined && made.echo?.tier === echo && (made.echo.ticks ?? 0) > 0
  const save = echo === undefined || isRunning ? made : openTier(made, echo)
  const map0 = stageHere()
  const stage = map0.id
  if (stageSaveOf(save).now !== stage) throw new Error(`저장의 스테이지가 다르다: ${stage}`)
  const journey = journeyOf(map0)
  const last = stage === 'stage.greatFoundry'
  /** 45분. 마지막 스테이지는 엔딩까지 1시간이다 */
  const { maxTicks = last ? 216_000 : 162_000 } = options
  const { layout } = map0
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'pond', runSeed: hash(seed, 'run'), world, maxTicks: 10_000_000, save },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { view } = sim
  const { player } = view
  const { run } = view
  if (!run) throw new Error('회차가 없는 월드다')
  if (echo !== undefined && !isRunning) sim.applyPaused([{ type: 'startEcho', tier: echo }])
  /** 지금 딛는 땅. 가라앉은 거리에 내려가 있으면 거리다 */
  const ground = (): SimWorld => (run.street ? streetWorld() : world)
  const invariants = createInvariants(world)
  const eyes: { center: Vec2; near: number; sight: number } = {
    ...{ center: { x: player.x, z: player.z }, near: 0.5, sight: SIGHT },
  }
  const map = { ...eyes, clearanceAt: world.walk.clearanceAt }
  let bot = withLearned(
    createBot({ policy: 'mixed', hand: HANDS[hand], seed: hash(seed, 'bot'), map }),
  )
  let yardBot: Bot | null = null
  let turns = 0
  const out: PondRunResult = {
    ...{ problems: [], finished: false, ticks: 0, deaths: 0, replay: recorded.exportReplay() },
    ...{ intervalHashes: [], finalHash: 0, save: sim.exportSave(), counts: {}, steps: [] },
    ...{ falls: [], stuck: [], passed: {}, xpTotal: 0 },
  }

  // ── 할 일. 앞의 것부터 한다 ──
  const usable = (poi: PoiId, kind: UsableDef['kind'], within = layout) => {
    const found = within.usables?.find((each) => each.poi === poi && each.kind === kind)
    if (!found) throw new Error(`쓸 것이 없다: ${poi}`)
    return found
  }
  const use = (poi: PoiId, kind: UsableDef['kind'], done: () => boolean): Task => ({
    ...{ name: `${kind}:${poi}`, kind: 'use', what: usable(poi, kind), done },
  })
  const bell = (poi: PoiId) => use(poi, 'bell', () => run.bells.includes(poi))
  const tasks: Task[] = echo === undefined ? story() : echoTasks()
  let chased: Vec2 | null = null
  /** 쫓은 틱. 벽 너머에 떨어진 것은 오래 쫓지 않고 버린다 */
  const chases = new Map<string, number>()
  /** 가까이 떨어진 장비가 있으면 먼저 줍는다 */
  const loot = () => {
    const isNear = (reach: number) => (each: (typeof view.drops)[number]) =>
      each.alive &&
      !each.full &&
      distance(each, player) < reach &&
      (chases.get(`${each.x},${each.z}`) ?? 0) < CHASE_TICKS
    if (echo === undefined) return view.drops.find(isNear(LOOT_REACH))
    // 돌아가는 길에 있는 것은 그 거리를 넘나들며 오락가락하게 된다. 고른 것은 주울 때까지 쫓는다
    const same = (each: Vec2) => each.x === chased?.x && each.z === chased?.z
    const found =
      view.drops.find((each) => isNear(LOOT_REACH * 2)(each) && same(each)) ??
      view.drops.find(isNear(LOOT_REACH))
    chased = found ? { x: found.x, z: found.z } : null
    if (found) {
      const key = `${found.x},${found.z}`
      chases.set(key, (chases.get(key) ?? 0) + 1)
    }
    return found
  }

  // ── 길 ──
  const openGround = (state: DeepReadonly<SimState>) =>
    run.street ? ground() : openWorld(world, state.land)
  let steps: Int32Array | null = null
  let goal: Vec2 | null = null
  let clearanceAt = world.walk.clearanceAt
  let best = { steps: Number.POSITIVE_INFINITY, tick: 0 }
  let size = layout.size
  let inside = false
  const headFor = (at: Readonly<Vec2>, state: DeepReadonly<SimState>, tick: number) => {
    const live = openGround(state)
    clearanceAt = live.walk.clearanceAt
    size = live.land?.size ?? layout.size
    const blocked = run.street ? NO_BLOCK : world.blocked
    const closed = blocked.map((_, cell) =>
      live.walk.clearanceAt((cell % size) + 0.5, Math.floor(cell / size) + 0.5) === 0 ? 1 : 0,
    )
    goal = { x: at.x, z: at.z }
    // 쓰는 것은 막힌 칸에 있다. 2 m 안의 걷는 칸으로 간다
    let least = Number.POSITIVE_INFINITY
    let to = goal
    for (let dj = -3; dj <= 3; dj++) {
      for (let di = -3; di <= 3; di++) {
        const x = Math.floor(at.x) + di + 0.5
        const z = Math.floor(at.z) + dj + 0.5
        const away = distance({ x, z }, at)
        if (live.walk.clearanceAt(x, z) < 1 || away >= least) continue
        least = away
        to = { x, z }
      }
    }
    steps = flood(blocked, size, to, closed)
    best = { steps: Number.POSITIVE_INFINITY, tick }
  }
  const stepAt = ({ x, z }: Readonly<Vec2>): number => {
    let least = UNREACHED
    for (let j = Math.floor(z) - 1; j <= z + 1; j++) {
      for (let i = Math.floor(x) - 1; i <= x + 1; i++) {
        const step = steps?.[j * size + i] ?? UNREACHED
        if (step !== UNREACHED && (least === UNREACHED || step < least)) least = step
      }
    }
    return least
  }
  const lookAhead = (state: DeepReadonly<SimState>) => {
    const live = openGround(state)
    let least = Number.POSITIVE_INFINITY
    for (let dj = -6; dj <= 6; dj++) {
      for (let di = -6; di <= 6; di++) {
        const x = Math.floor(player.x) + di + 0.5
        const z = Math.floor(player.z) + dj + 0.5
        const step = steps?.[Math.floor(z) * size + Math.floor(x)] ?? UNREACHED
        if (step === UNREACHED || step >= least) continue
        if (!canGo(live, player.x, player.z, x - player.x, z - player.z, 0.35)) continue
        least = step
        map.center = { x, z }
      }
    }
  }

  // ── 손 ──
  let lightDown = false
  let heavyDown = false
  let pressedAt = -PRESS_AGAIN
  const aimAt = ({ x, z }: Readonly<Vec2>): Command => ({
    ...{ type: 'aim', x: Math.round(x * AIM_STEPS_PER_METER) },
    z: Math.round(z * AIM_STEPS_PER_METER),
  })
  const letGo = (commands: Command[]) => {
    if (lightDown) commands.push({ type: 'light', down: false })
    if (heavyDown) commands.push({ type: 'heavyCancel' })
    lightDown = false
    heavyDown = false
  }
  /** 약공격으로 열기를 올리고, `heat`를 넘기면 모아 친다 */
  const forge = (door: Readonly<Vec2>, heat: number): Command[] => {
    const commands: Command[] = [aimAt(door)]
    if (heavyDown) {
      if (player.charge01 >= 1) {
        commands.push({ type: 'heavy', phase: 'release' })
        heavyDown = false
      }
    } else if (player.heat >= heat) {
      if (lightDown) commands.push({ type: 'light', down: false })
      lightDown = false
      commands.push({ type: 'heavy', phase: 'press' })
      heavyDown = true
    } else if (!lightDown) {
      commands.push({ type: 'light', down: true })
      lightDown = true
    }
    return commands
  }
  /** 화면에서 하는 일. 방울을 고르고, 더 센 장비로 갈아 끼우고, 가득 찬 가방을 비운다 */
  const tidy = (tick: number) => {
    if (options.quests) sim.applyPaused(questMoves(run))
    const [first] = run.rackOffer
    const isAtRack = run.use?.kind === 'rack' && !run.use.locked
    if (first && isAtRack) {
      sim.applyPaused([
        { type: 'takeRattle', rack: run.use?.poi ?? 'poi.pondAltar', rattle: first },
      ])
    }
    const stance = options.stance && takeStance(view)
    if (stance) sim.applyPaused([stance])
    if (!run.safe || tick - tidiedAt < (TIDY_EVERY[hand] ?? 0)) return
    const { growth } = run
    if (!growth) return
    const better = run.bag.findIndex((item) => {
      if (!item) return false
      const now = isExtraSlot(item.slot) ? growth.worn[item.slot] : run.equipped[item.slot]
      return worthOf(item) > (now ? worthOf(now) : 0)
    })
    const grow = growNext(view)
    if (grow) sim.applyPaused([grow])
    if (better >= 0) sim.applyPaused([{ type: 'equip', index: better }])
    else tidiedAt = tick
    if (better >= 0) return
    const spare = run.bag.flatMap((item, i) =>
      item && !item.locked && item.tier !== 'named' ? [i] : [],
    )
    if (!run.bag.includes(null) && spare.length > 0) {
      sim.applyPaused([{ type: 'salvageMany', indices: spare }])
    }
    // 못물병이 떨어졌을 때 쓸 고약을 곁종에서 만든다
    const salves = growth.goods['good.salve'] ?? 0
    if (growth.atBell && salves < SALVES_READY && run.scrap >= GOODS['good.salve'].scrap) {
      sim.applyPaused([{ type: 'craftGood', good: 'good.salve', count: 1 }])
    }
  }

  // ── 실행 ──
  let tidiedAt = Number.NEGATIVE_INFINITY
  let deadFor = 0
  let drinkAt = 0
  let lockedAt = 0
  const trail = new Set<string>()
  let advancedAt = 0
  /** 나아갔다. 막혀 있었으면 그동안을 적는다 */
  const advance = (tick: number) => {
    const ticks = tick - advancedAt
    const { x, z } = player
    if (ticks >= STUCK_TICKS)
      out.stuck.push({ tick: advancedAt, ticks, x, z, task: current?.name ?? '' })
    advancedAt = tick
  }
  let current: Task | null = null
  let bossLeast = 1
  let waited = 0
  for (let tick = 0; tick < maxTicks && !out.finished; tick++) {
    const commands: Command[] = []
    const state = seen as DeepReadonly<SimState> | null
    if (view.ending) {
      // 멈춘 세계에서는 담금과 치기만 듣는다
      const { step } = view.ending
      const waits = step === 'quench' || step === 'strike'
      waited = waits ? waited + 1 : 0
      if (waits && waited > ENDING_AFTER) commands.push({ type: 'endingInput', step })
    } else if (player.motion === 'dead') {
      lightDown = false
      heavyDown = false
      if (++deadFor > REVIVE_AFTER) {
        deadFor = 0
        goal = null
        sim.applyPaused([{ type: 'revive' }])
      }
    } else if (state) {
      const task = tasks.find((each) => !each.done())
      if (inside !== Boolean(run.street)) {
        inside = Boolean(run.street)
        goal = null
        trail.clear()
      }
      if (task && task !== current) goal = null
      if (task && task !== current) {
        advance(tick)
        trail.clear()
        current = task
      }
      const fighting = player.quenchTarget !== null || foesNear(map.sight)
      const drop = run.altar || fighting ? undefined : loot()
      const at =
        drop ?? (task?.kind === 'use' ? task.what : task?.kind === 'loot' ? null : task?.at)
      if (at && (!goal || distance(goal, at) > 0.5)) headFor(at, state, tick)
      if (tick % 10 === 0) lookAhead(state)
      const left = stepAt(player)
      if (left !== UNREACHED && left < best.steps) best = { steps: left, tick }
      if (fighting && tick - best.tick < IGNORE_AFTER) best.tick += 1
      // 치울 무리의 자리에 왔는데 남은 적이 멀리서 맴돌 때도 그렇다
      const waits = task?.kind === 'room' && distance(player, task.at) < 4
      if (run.use?.locked !== 'foe' && !waits) lockedAt = tick
      const hunts = tick - lockedAt > LOCKED_AFTER
      map.sight = run.altar ? 24 : tick - best.tick > IGNORE_AFTER ? 0 : SIGHT
      if (hunts && !run.altar) map.sight = HUNT_SIGHT

      const isThere =
        !drop &&
        task?.kind === 'use' &&
        (task.what.kind === 'wedge' || run.use?.poi === task.what.poi) &&
        run.use &&
        // 마을 사람도 물목 종의 지점을 적는다. 봇은 말을 걸지 않는다
        run.use.kind !== 'npc' &&
        // 굴 입구와 출구는 가까운 종의 지점을 적는다
        run.use.kind !== 'delve' &&
        (['altar', 'rack', 'wedge', 'board', 'stageExit', 'street', 'streetExit'].includes(
          task.what.kind,
        )
          ? run.use.kind === task.what.kind
          : run.use.kind !== 'stageExit')
      const isAtGate = !drop && task?.kind === 'forge' && distance(player, task.at) < 0.7
      // 문 앞 2 m는 여유 거리가 0이다. 사람처럼 문에 바짝 붙는다
      const nearGate =
        !drop && !fighting && task?.kind === 'forge' && distance(player, task.at) < 3 ? task : null
      // 벽가의 장비도 그렇다
      const nearDrop = drop && left === 0 && tick - best.tick > CLOSE_AFTER ? drop : null
      map.clearanceAt = nearGate || nearDrop ? () => 1 : clearanceAt
      if (nearGate) map.center = nearGate.at
      if (nearDrop) map.center = { x: nearDrop.x, z: nearDrop.z }
      if (isThere || isAtGate || run.altar) {
        map.center = isAtGate || isThere ? { x: player.x, z: player.z } : map.center
      }
      if (fighting) letGo(commands)
      const yard = task?.kind === 'yard' ? task : null
      const yardReach =
        yard?.boss === 'boss.bellTongue'
          ? BELL_REACH[yardBot ? 'leave' : 'enter']
          : yard?.boss === 'boss.millWheel'
            ? WHEEL_REACH[yardBot ? 'leave' : 'enter']
            : yardBot || yard?.boss === 'boss.charMother'
              ? YARD_REACH
              : WALLED_REACH
      const inYard = yard !== null && distance(player, yard.at) < yardReach
      if (inYard !== (yardBot !== null)) changeHands(commands, inYard ? yard : null)
      commands.push(...(yardBot ?? bot)(view))
      const isHurt = player.health / player.healthMax < CALM_DRINK
      if (!fighting && !run.altar && isHurt && player.flask.charges > 0 && tick >= drinkAt) {
        drinkAt = tick + DRINK_AGAIN
        commands.push({ type: 'flask' })
      } else if (isHurt && player.health > 0 && tick >= drinkAt && canUse(run, 'good.salve')) {
        // 고약은 싸우는 동안에도 쓴다. 동작이 없어 틈이 나지 않는다
        drinkAt = tick + DRINK_AGAIN
        commands.push({ type: 'useGood', good: 'good.salve' })
      }
      // 도편수의 터에서는 가진 숫돌과 비늘기름도 쓴다
      const boon = inYard && !isHurt && BOONS.find((good) => canUse(run, good))
      if (boon && sim.view.boss) commands.push({ type: 'useGood', good: boon })
      if (!fighting && isAtGate && task?.kind === 'forge') {
        commands.push(...forge(task.door, task.heat))
      } else if (!isAtGate) letGo(commands)
      if (!fighting && isThere && task?.kind === 'use' && !run.use?.locked) {
        if (run.use?.kind !== 'rack' && tick - pressedAt >= PRESS_AGAIN) {
          pressedAt = tick
          commands.push(aimAt(task.what), { type: 'use' })
        }
      }
      if (tick % 30 === 0) tidy(tick)
    }
    if (tick === options.fallAt) commands.push({ type: 'debug', op: 'health', value: 0 })
    sim.step(commands)
    look(sim.drainEvents(), tick)
    if ((options.visits || options.quests) && tasks.every((each) => each.done()))
      out.finished = true
    const cell = `${Math.floor(player.x / TRAIL)}:${Math.floor(player.z / TRAIL)}`
    if (player.health > 0 && !trail.has(cell)) {
      trail.add(cell)
      advance(tick)
    }
    out.ticks = tick + 1
    if ((tick + 1) % HASH_INTERVAL_TICKS === 0) out.intervalHashes.push(sim.hash())
  }
  advance(out.ticks)
  world.land.spawns.forEach(({ pack, members }, index) => {
    const dead = (seen as DeepReadonly<SimState> | null)?.land?.packs[index].dead ?? 0
    const left = members.filter((_, i) => (dead & (1 << i)) === 0).length
    if (left > 0) out.passed[pack] = left
  })
  out.finalHash = sim.hash()
  out.replay = recorded.exportReplay()
  out.save = sim.exportSave()
  out.xpTotal = XP_TO_NEXT.slice(0, out.save.level - 1).reduce<number>((sum, each) => sum + each, 0)
  out.xpTotal += out.save.xp
  return out

  /** 이야기의 할 일. 권하는 차례대로 하고, 쐐기를 박고, 출구로 나간다 */
  function story(): Task[] {
    const { steps, socket, exit } = journey
    const { boss } = STAGES[stage]
    const isCleared = () => run?.stage?.cleared.includes(stage) === true
    const sides = detour ? layout.pois.filter((p) => p.kind === 'sideBell' && !p.main) : []
    const tasks = steps.flatMap((step, i) => [
      ...(i === steps.length - 1 ? sides.map(({ id }) => bell(id)) : []),
      ...taskOf(step),
    ])
    if (socket) {
      const what: Usable = { ...socket, kind: 'wedge', poi: STAGES[stage].village }
      // 받침의 남쪽에 서서 친다
      const at = { x: socket.x, z: socket.z + 1.3 }
      tasks.push(
        ...([
          { name: 'seat', kind: 'use', what, done: () => isCleared() || run?.wedge === 'seated' },
          { name: 'drive', kind: 'forge', at, door: socket, heat: WEDGE_HEAT, done: isCleared },
        ] as const),
      )
    }
    if (last) {
      const at = steps[steps.length - 1].at
      const done = () => view.ending?.step === 'done'
      tasks.push({ name: 'yard', kind: 'yard', at, boss, done })
    }
    tasks.push(...(options.visits ?? []).flatMap(visit), ...questTasks(options.quests ?? 0))
    if (exit && !options.visits && !options.quests) tasks.push(leave())
    return tasks
  }

  function leave(): Task {
    const what = layout.usables?.find(({ kind }) => kind === 'stageExit')
    if (!what) throw new Error('출구가 없다')
    return { name: 'exit', kind: 'use', what, done: () => out.finished }
  }

  function taskOf({ use: kind, poi, at }: JourneyStep): Task[] {
    if (!run) return []
    if (kind === 'coldGate') return [coldGate()]
    if (!poi) return []
    const isDone = () => run.done.includes(poi)
    const { boss } = STAGES[stage]
    if (kind === 'stair') return ringer(() => run.stage?.cleared.includes(stage) === true)
    if (kind === 'yard') return last ? [] : [{ name: 'yard', kind, at, boss, done: isDone }]
    if (kind === 'bell') return [bell(poi)]
    if (kind === 'chest') return [use(poi, kind, () => run.chests.includes(poi))]
    if (kind === 'rack') return [use(poi, kind, () => run.rackTaken)]
    return [use(poi, kind, isDone)]
  }

  function coldGate(): Task {
    const cold = layout.gates.find(({ kind }) => kind === 'coldGate')
    if (!cold) throw new Error('식은 쇠문이 없다')
    const [x, z] = [Math.cos(cold.facing), Math.sin(cold.facing)]
    const side = (layout.start.x - cold.at.x) * x + (layout.start.z - cold.at.z) * z
    const back = 1.6 * Math.sign(side)
    const at = { x: cold.at.x + back * x, z: cold.at.z + back * z }
    const done = () => run?.coldGateOpen === true
    return { name: 'gate', kind: 'forge', at, door: cold.at, heat: GATE_HEAT, done }
  }

  /** 가라앉은 거리로 내려가 옛 종지기를 꺾고 올라온다 */
  function ringer(isDone: () => boolean): Task[] {
    const within = (kind: 'bell' | 'streetExit') => {
      const found = STREET_LAYOUT.usables?.find((each) => each.kind === kind)
      if (!found) throw new Error(kind)
      return found
    }
    const yard = STREET_LAYOUT.pois.find(({ id }) => id === 'poi.ringerYard')
    if (!yard) throw new Error('종지기의 마당이 없다')
    const stair: Usable = { ...STREET_GATE, kind: 'street', poi: 'poi.streetStair' }
    const isIn = () => Boolean(run?.street)
    return [
      { name: 'stair', kind: 'use', what: stair, done: () => isDone() || isIn() },
      {
        ...{ name: 'streetBell', kind: 'use', what: within('bell') },
        done: () => isDone() || run?.street?.bell === true,
      },
      { name: 'yard', kind: 'yard', at: yard.at, boss: 'boss.oldRinger', done: isDone },
      { name: 'up', kind: 'use', what: within('streetExit'), done: () => !isIn() },
    ]
  }

  /** 되울림. 이 스테이지에 남은 상자와 제단과 보스, 끝으로 출구. 종과 담금통과 쐐기는 이야기의 것이라 들르지 않는다 */
  function echoTasks(): Task[] {
    const { boss } = STAGES[stage]
    const slain = () => run?.echo?.beaten.includes(boss) === true
    const places = journey.steps.flatMap(({ poi, use: kind, at }): Task[] => {
      if (!poi) return []
      if (kind === 'yard') return [{ name: 'yard', kind, at, boss, done: slain }]
      if (kind === 'chest') return [use(poi, kind, () => run?.chests.includes(poi) === true)]
      if (kind === 'altar') return [use(poi, kind, () => run?.echo?.sites.includes(poi) === true)]
      return []
    })
    return journey.exit ? [...places, leave()] : places
  }

  /** 선택 자리의 할 일. 굴은 칸을 차례로 치우고 시렁과 상자를 쓴다 */
  function visit(poi: PoiId): Task[] {
    const isDone = () => run?.done.includes(poi) === true
    const isUsed = (kind: UsableDef['kind']) =>
      layout.usables?.some((u) => u.poi === poi && u.kind === kind)
    if (!isUsed('rack')) return [use(poi, isUsed('plate') ? 'plate' : 'altar', isDone)]
    const rooms = world.land.spawns.flatMap((spawn, index): Task[] => {
      if (spawn.place !== poi) return []
      const all = 2 ** spawn.members.length - 1
      const done = () => isDone() || (seen?.land?.packs[index].dead ?? 0) === all
      return [{ name: spawn.pack, kind: 'room', at: { x: spawn.x, z: spawn.z }, done }]
    })
    // 저장 번호가 청크 순이라 칸의 차례로 다시 세운다
    rooms.sort((a, b) => (a.name < b.name ? -1 : 1))
    const chest = use(poi, 'chest', () => run?.chests.includes(poi) === true)
    return [...rooms, use(poi, 'rack', isDone), chest]
  }

  /** 의뢰. 맡은 것이 없으면 판으로 가고, 있으면 떨어진 물건이나 가까운 자리로 간다 */
  function questTasks(count: number): Task[] {
    if (count === 0) return []
    const over = () => (run?.quests?.finished ?? 0) >= count
    let last: Vec2 = { x: player.x, z: player.z }
    const near = (all: readonly Readonly<Vec2>[]) =>
      all.toSorted((a, b) => distance(player, a) - distance(player, b)).at(0)
    return [
      use(STAGES[stage].village, 'board', () => over() || (run?.quests?.taken ?? 0) > 0),
      {
        ...{ name: 'quest', kind: 'room', done: over },
        get at() {
          const { cells = [], items = [] } = run?.quests ?? {}
          const marks = cells.flatMap(({ stage, mark }) => (stage === 'taken' && mark ? mark : []))
          const to = near(items) ?? near(marks)
          if (to) last = { x: to.x, z: to.z }
          return last
        },
      },
    ]
  }

  /** 싸우는 손을 바꾼다. 누르고 있던 것을 놓고 새 손으로 시작한다 */
  function changeHands(commands: Command[], yard: { at: Vec2; boss: ReadyBossId } | null): void {
    letGo(commands)
    commands.push({ type: 'light', down: false }, { type: 'heavyCancel' }, { type: 'move', dir: 0 })
    turns += 1
    const theirs = { hand: HANDS[hand], seed: hash(seed, 'bot', String(turns)) }
    yardBot = yard && foremanBot(yard.boss, { ...theirs, plan: 'long', center: yard.at })
    if (yardBot && options.stance) yardBot = withStance(yardBot)
    if (yardBot) yardBot = withLearned(yardBot)
    if (!yard) bot = withLearned(createBot({ ...theirs, policy: 'mixed', map }))
  }

  function mark(name: string, tick: number): void {
    if (!run) return
    const worn = Object.values(run.equipped)
    const itemLevel = worn.reduce((sum, each) => sum + each.itemLevel, 0) / worn.length
    out.steps.push({ name, tick, level: run.level, itemLevel, kills: run.kills })
  }

  function placeOf(at: Readonly<Vec2>): string {
    const all = [
      ...world.land.spawns.map(({ pack, x, z }) => ({ name: pack as string, x, z })),
      ...layout.pois.map(({ id, at: { x, z } }) => ({ name: id as string, x, z })),
    ]
    if (run?.altar) return run.altar.poi
    return all.reduce((a, b) => (distance(a, at) <= distance(b, at) ? a : b)).name
  }

  function foesNear(sight: number): boolean {
    return view.enemies.some(
      (each) => each.alive && each.health01 > 0 && distance(each, player) <= sight,
    )
  }

  function look(events: readonly SimEvent[], tick: number): void {
    if (!seen) throw new Error('첫 틱이 없다')
    for (const each of invariants(seen, events)) {
      if (out.problems.length < 20) out.problems.push(`시드 ${seed}: ${each}`)
    }
    // 도편수의 생명을 줄이는 동안은 나아가는 것이다
    // 종의 혀의 2막에서는 종판을 채우는 것이 그렇다
    const { boss } = view
    const left = boss?.tongue && boss.phase === 1 ? 1 - boss.bellHeat01 : (boss?.health01 ?? 1)
    if (boss && left <= bossLeast - BOSS_STEP) {
      bossLeast = left
      advance(tick)
    }
    for (const each of events) {
      out.counts[each.type] = (out.counts[each.type] ?? 0) + 1
      if (each.type === 'skillUsed') out.counts[each.skill] = (out.counts[each.skill] ?? 0) + 1
      if (each.type === 'playerDied') {
        out.deaths += 1
        const { x, z } = player
        out.falls.push({ tick, x, z, place: placeOf(player), flasks: player.flask.charges })
        // 되살아나 걸어온 땅도 다시 새 땅으로 센다
        trail.clear()
      }
      if (each.type === 'enemyDied' || each.type === 'lootTaken') advance(tick)
      if (each.type === 'bossFightStarted') bossLeast = 1
      if (each.type === 'bossFightStarted' && each.boss === 'boss.bellTongue') {
        mark('bellTongue.1', tick)
      }
      if (each.type === 'bossPhase' && each.boss === 'boss.bellTongue') {
        bossLeast = 1
        mark('bellTongue.2', tick)
      }
      if (each.type === 'endingStep') {
        mark(`ending.${each.step}`, tick)
        if (last && each.step === 'done') out.finished = true
      }
      if (each.type === 'stageLeft' || each.type === 'echoCleared') out.finished = true
      if (each.type === 'stageCleared') mark('cleared', tick)
      if (each.type === 'gateOpened') mark(each.gate, tick)
      if (each.type === 'poiDone') mark(each.poi, tick)
      if (each.type === 'bossSlain') mark(each.boss, tick)
      if (each.type === 'wedgeSeated' || each.type === 'wedgeDriven') {
        mark(each.type, tick)
      }
      if (each.type === 'saveRequested') options.onSave?.(sim.exportSave(), each.reason, tick)
    }
  }
}

/** 엔딩을 보고 그 단계까지 연 저장. 이미 되울림이 있으면 연 단계만 넓힌다 */
function openTier(save: SaveData, tier: number): SaveData {
  const fresh = { tier: 1, beaten: [], sites: [], named: [], ticks: 0, kills: 0 }
  const open = Math.max(save.echo?.open ?? 1, tier)
  return { ...withEnding(save, 0), echo: { ...fresh, ...save.echo, open } }
}

function foremanBot(boss: ReadyBossId, options: Parameters<typeof createYardBot>[0]): Bot {
  if (boss === 'boss.cauldronKeeper') return createKeeperBot(options)
  const hot = (kind: string) =>
    stageHere()
      .layout.heatables.filter((each) => each.kind === kind)
      .map(({ at }) => at)
  if (boss === 'boss.greatBellows')
    return createBellowsBot({ ...options, anvils: hot('bellowsAnvil') })
  if (boss === 'boss.bellTongue') return createTongueBot({ ...options, plates: hot('bellPlate') })
  if (boss === 'boss.charMother') return createYardBot(options)
  return createKeeperBot({ ...options, boss })
}

/** 다 한 의뢰는 그 자리에서 받고, 판 앞에서는 걸어서 할 수 있는 것을 맡는다 */
function questMoves({ quests }: RunView): MenuCommand[] {
  if (!quests) return []
  const ready = quests.cells.find(({ stage }) => stage === 'ready')
  if (ready) return [{ type: 'claimQuest', no: ready.no, reward: 'scrap' }]
  const free = quests.limit - quests.taken
  const next = quests.cells.filter(({ stage, kind }) => stage === 'offer' && WALKED.includes(kind))
  if (!quests.atBoard || free <= 0) return []
  return next.slice(0, 1).map(({ no }) => ({ type: 'takeQuest', no }))
}
const WALKED: readonly string[] = ['hunt', 'gather', 'bounty']

/** 지니고 다닐 고약의 수 */
const SALVES_READY = 2
const BOONS = ['good.whetstone', 'good.scaleOil'] as const
const canUse = ({ growth }: RunView, good: UsableGoodId): boolean =>
  !!growth && (growth.goods[good] ?? 0) > 0 && growth.goodCooldown01 === 0

/** 장비의 어림값. 아이템 레벨이 먼저고 같으면 접사의 수다 */
const worthOf = ({ itemLevel, affixes }: { itemLevel: number; affixes: readonly unknown[] }) =>
  itemLevel * 10 + affixes.length
