// 완주. 사람이 낼 수 있는 명령만으로 시작 못에서 쐐기문 종까지, 숲을 지나 첫 쐐기를 박을 때까지, 정한 차례로 세 지역을 돌아 쐐기 셋을 모두 박을 때까지, 또는 안뜰을 지나 종의 혀를 꺾고 엔딩이 끝날 때까지 간다.
// 디버그 명령은 쓰지 않는다. 길은 지도를 아는 것으로 치고, 싸움은 `createBot`이, 도편수 셋과 종의 혀는 저마다의 봇이 한다. 뷰(`view.run`)와 이벤트만 읽는다.
import type { ReadyBossId } from '../../src/data/bosses.ts'
import { isExtraSlot } from '../../src/data/gearExtra.ts'
import { GOODS } from '../../src/data/goods.ts'
import { JOURNEY, type JourneyRegionId } from '../../src/data/journey.ts'
import { XP_TO_NEXT } from '../../src/data/levels.ts'
import { BELL_PLATES, BELL_YARD } from '../../src/data/world/courtyardTerrain.ts'
import { BELLOWS_ANVILS } from '../../src/data/world/ridgePlaces.ts'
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
import type { SimState } from '../../src/sim/state.ts'
import type { RunView } from '../../src/sim/view.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openWorld } from '../../src/sim/world/land.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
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
  /** 어디까지 가는가. 빼면 못골이다. `journey`는 쐐기 셋을 모두 박을 때, `ending`은 엔딩이 끝날 때까지다 */
  until?: 'pond' | 'forest' | 'journey' | 'ending' | 'echo'
  /** `until`이 `echo`일 때의 단계. 저장에 엔딩과 그 단계까지 연 것을 덧붙이고 시작해, 종의 혀를 꺾을 때까지 간다 */
  echo?: number
  /** `journey`와 `ending`에서 지역을 도는 차례. 빼면 숲, 벌, 능선이다 */
  order?: readonly JourneyRegionId[]
  /** 샛길의 잔교 종도 울린다 */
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
/** 솥지기와 큰풀무의 터는 담이 둘러 있다. 문을 지난 뒤에 바꾸고, 바꾼 뒤에는 `YARD_REACH`까지 그대로 둔다 */
const WALLED_REACH = 21
/** 먼동종 앞의 터에는 담이 없다. 들어설 때와 바꾼 뒤의 거리(m). 어귀(40 m)에서 일어나도 싸우는 손이다 */
const BELL_REACH = { enter: 41, leave: 43 }
/** 안뜰의 서쪽에서 문 앞으로 돌아올 때 지나는 야영지 옆 */
const CAMP_SIDE: Vec2 = { x: 456, z: 552 }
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

export function runPond(options: PondRunOptions): PondRunResult {
  const { world, seed, hand = 'standard', detour = false, until = 'pond', job } = options
  const made = options.save ?? (job && createNewSave(hash(seed, 'run'), job))
  const { echo: tier = 1 } = options
  const save = until === 'echo' && made ? openTier(made, tier) : made
  const {
    maxTicks = { pond: 108_000, forest: 360_000, journey: 648_000, ending: 756_000, echo: 324_000 }[
      until
    ],
  } = options
  const order: readonly JourneyRegionId[] =
    until === 'pond'
      ? []
      : until === 'forest'
        ? ['region.charWood']
        : (options.order ?? JOURNEY.map(({ region }) => region))
  const { layout } = world.land
  const { size } = layout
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
  if (until === 'echo') sim.applyPaused([{ type: 'startEcho', tier }])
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
  const usable = (poi: PoiId, kind: UsableDef['kind']) => {
    const found = layout.usables?.find((each) => each.poi === poi && each.kind === kind)
    if (!found) throw new Error(`쓸 것이 없다: ${poi}`)
    return found
  }
  const use = (poi: PoiId, kind: UsableDef['kind'], done: () => boolean): Task => ({
    ...{ name: `${kind}:${poi}`, kind: 'use', what: usable(poi, kind), done },
  })
  const cold = layout.gates.find(({ kind }) => kind === 'coldGate')
  if (!cold) throw new Error('식은 쇠문이 없다')
  const back = Math.sign(
    (layout.start.x - cold.at.x) * Math.cos(cold.facing) +
      (layout.start.z - cold.at.z) * Math.sin(cold.facing),
  )
  const front = {
    x: cold.at.x + back * 1.6 * Math.cos(cold.facing),
    z: cold.at.z + back * 1.6 * Math.sin(cold.facing),
  }
  const bell = (poi: PoiId) => use(poi, 'bell', () => run.bells.includes(poi))
  const story = (): Task[] => [
    {
      ...{ name: 'gate', kind: 'forge', at: front, door: cold.at, heat: GATE_HEAT },
      done: () => run.coldGateOpen,
    },
    bell('poi.sluiceBell'),
    use('poi.oilVat', 'vat', () => run.done.includes('poi.oilVat')),
    use('poi.millCamp', 'chest', () => run.chests.includes('poi.millCamp')),
    ...(detour ? [bell('poi.jettyBell')] : []),
    use('poi.pondAltar', 'altar', () => run.done.includes('poi.pondAltar')),
    use('poi.pondAltar', 'rack', () => run.rackTaken),
    bell('poi.gateBell'),
    ...regionTasks(),
    ...(until === 'ending' ? courtyardTasks() : []),
    ...(options.visits ?? []).flatMap(visit),
    ...questTasks(options.quests ?? 0),
  ]
  const tasks: Task[] = until === 'echo' ? echoTasks() : story()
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
    if (until !== 'echo') return view.drops.find(isNear(LOOT_REACH))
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
  let steps: Int32Array | null = null
  let goal: Vec2 | null = null
  let clearanceAt = world.walk.clearanceAt
  let best = { steps: Number.POSITIVE_INFINITY, tick: 0 }
  const headFor = (at: Readonly<Vec2>, state: DeepReadonly<SimState>, tick: number) => {
    const live = openWorld(world, state.land)
    clearanceAt = live.walk.clearanceAt
    const closed = world.blocked.map((_, cell) =>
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
    steps = flood(world.blocked, size, to, closed)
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
    const live = openWorld(world, state.land)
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
        run.use?.poi === task.what.poi &&
        // 마을 사람도 물목 종의 지점을 적는다. 봇은 말을 걸지 않는다
        run.use.kind !== 'npc' &&
        // 굴 입구는 가까운 종의 지점을 적는다
        run.use.kind !== 'delve' &&
        (['altar', 'rack', 'wedge', 'board'].includes(task.what.kind)
          ? run.use.kind === task.what.kind
          : true)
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

  /** 지역마다의 주 진행(02의 4.2~4.4절). 쐐기를 얻으면 쐐기문으로 되돌아와 다음 받침에 박는다 */
  function regionTasks(): Task[] {
    if (!run) throw new Error('회차가 없는 월드다')
    const sockets = layout.heatables.filter(({ kind }) => kind === 'wedge').map(({ at }) => at)
    const isDone = (poi: PoiId) => run.done.includes(poi)
    let index = run.wedgesDriven as number
    return order.flatMap((region): Task[] => {
      const found = JOURNEY.find((each) => each.region === region)
      if (!found) throw new Error(`없는 지역이다: ${region}`)
      const { steps, boss } = found
      const yard = steps[steps.length - 1]
      const isDriven = () => isDone(yard.poi) && run.wedgeFrom !== boss
      const socket = sockets[Math.min(index, 2)]
      if (!isDriven()) index += 1
      const what: Usable = { ...socket, kind: 'wedge', poi: 'poi.gateBell' }
      // 받침의 남쪽에 서서 친다
      const at = { x: socket.x, z: socket.z + 1.3 }
      return [
        ...steps.map(({ poi, use: kind, at: place }): Task => {
          if (kind === 'yard')
            return { name: 'yard', kind, at: place, boss, done: () => isDone(poi) }
          if (kind === 'bell') return bell(poi)
          if (kind === 'chest') return use(poi, kind, () => run.chests.includes(poi))
          return use(poi, kind, () => isDone(poi))
        }),
        { name: 'seat', kind: 'use', what, done: () => isDriven() || run.wedge === 'seated' },
        { name: 'drive', kind: 'forge', at, door: socket, heat: WEDGE_HEAT, done: isDriven },
      ]
    })
  }

  /** 되울림. 지역마다 이번 단계에 남은 상자와 제단과 도편수, 끝으로 종의 혀. 종과 담금통과 쐐기는 이야기의 것이라 들르지 않는다 */
  function echoTasks(): Task[] {
    const slain = (boss: ReadyBossId) => run?.echo?.beaten.includes(boss) === true
    const places = order.flatMap((region): Task[] => {
      const { steps = [], boss } = JOURNEY.find((each) => each.region === region) ?? {}
      return steps.flatMap(({ poi, use: kind, at }): Task[] => {
        if (kind === 'yard' && boss)
          return [{ name: 'yard', kind, at, boss, done: () => slain(boss) }]
        if (kind === 'chest') return [use(poi, kind, () => run?.chests.includes(poi) === true)]
        if (kind === 'altar') return [use(poi, kind, () => run?.echo?.sites.includes(poi) === true)]
        return []
      })
    })
    const boss = 'boss.bellTongue'
    return [...places, { name: 'yard', kind: 'yard', at: BELL_YARD, boss, done: () => slain(boss) }]
  }

  /**
   * 안뜰(02의 4.5절). 03의 5.3절처럼 길 위의 무리 열과 야영지를 치우고, 담금통에서 병을 채운 뒤 종의 혀에게 간다.
   * 종의 터를 가로지르지 않게 서쪽을 먼저 돌고 문 앞을 지나 동쪽으로 간다
   */
  function courtyardTasks(): Task[] {
    const done = () => view.ending?.step === 'done'
    // 치운 무리가 되살아나도 되돌아가지 않는다
    const once = (name: string, at: Vec2, isDone: () => boolean): Task => {
      let past = false
      return { name, kind: 'room', at, done: () => (past ||= isDone()) }
    }
    const pack = (name: string): Task => {
      const index = world.land.spawns.findIndex((each) => each.pack === name)
      const spawn = world.land.spawns[index]
      if (!spawn) throw new Error(`없는 무리다: ${name}`)
      const all = 2 ** spawn.members.length - 1
      return once(name, spawn, () => (seen?.land?.packs[index].dead ?? 0) === all)
    }
    const door = pack('pack.yardGate')
    if (door.kind !== 'room') throw new Error('무리가 아니다')
    return [
      door,
      pack('pack.yardHunt'),
      use('poi.frameCamp', 'chest', () => run?.chests.includes('poi.frameCamp') === true),
      ...['pack.yardWestWall', 'pack.yardWestMarch', 'pack.yardWestFrames'].map(pack),
      ...[CAMP_SIDE, door.at].map((at) => once('back', at, () => distance(player, at) < 8)),
      ...['pack.yardSouthEast', 'pack.beforeBellVat', 'pack.yardEastMarch'].map(pack),
      ...['pack.yardEastWall', 'pack.yardEastFrames'].map(pack),
      use('poi.bellVat', 'vat', () => run?.done.includes('poi.bellVat') === true),
      { name: 'yard', kind: 'yard', at: BELL_YARD, boss: 'boss.bellTongue', done },
    ]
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
      use('poi.sluiceBell', 'board', () => over() || (run?.quests?.taken ?? 0) > 0),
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
        if (until === 'ending' && each.step === 'done') out.finished = true
      }
      const isLast = !options.visits && !options.quests
      if (each.type === LAST_EVENT[until] && isLast) out.finished = true
      if (each.type === 'gateOpened') mark(each.gate, tick)
      if (each.type === 'poiDone') mark(each.poi, tick)
      if (until === 'echo' && each.type === 'bossSlain') mark(each.boss, tick)
      if (each.type === 'wedgeSeated' || each.type === 'wedgeDriven') {
        mark(each.index === 0 ? each.type : `${each.type}${each.index + 1}`, tick)
      }
      if (each.type === 'saveRequested') options.onSave?.(sim.exportSave(), each.reason, tick)
    }
  }
}

const LAST_EVENT = {
  ...{ pond: 'pondFinished', forest: 'forestFinished', journey: 'allWedgesDriven', ending: null },
  echo: 'echoCleared',
} as const satisfies Record<string, SimEvent['type'] | null>

/** 엔딩을 보고 그 단계까지 연 저장. 이미 되울림이 있으면 연 단계만 넓힌다 */
function openTier(save: SaveData, tier: number): SaveData {
  const fresh = { tier: 1, beaten: [], sites: [], named: [], ticks: 0, kills: 0 }
  const open = Math.max(save.echo?.open ?? 1, tier)
  return { ...withEnding(save, 0), echo: { ...fresh, ...save.echo, open } }
}

function foremanBot(boss: ReadyBossId, options: Parameters<typeof createYardBot>[0]): Bot {
  if (boss === 'boss.cauldronKeeper') return createKeeperBot(options)
  if (boss === 'boss.greatBellows') return createBellowsBot({ ...options, anvils: BELLOWS_ANVILS })
  if (boss === 'boss.bellTongue') return createTongueBot({ ...options, plates: BELL_PLATES })
  return createYardBot(options)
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
