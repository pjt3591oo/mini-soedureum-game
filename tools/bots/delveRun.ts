// 깊은 거푸집 한 판을 도는 봇. 입구에서 카드를 고르고, 방을 차례로 치우고, 끝 방을 깨고, 상자를 열고 나온다.
// 명령만 보낸다. 카드는 저장의 들어간 횟수를 골라 맞추므로 게임에 없는 조건은 만들지 않는다.
import { DELVE_GATES, frontOf } from '../../src/data/delve.ts'
import { LEVEL_MAX } from '../../src/data/levels.ts'
import { STAGES, stageOfRegion } from '../../src/data/stages.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type {
  DelveEnd,
  DelveGateId,
  DelveHardId,
  DelveHelpId,
  DelveResult,
} from '../../src/shared/delve.ts'
import type { DeepBossId } from '../../src/shared/ids.ts'
import type { JobId } from '../../src/shared/jobs.ts'
import { distance } from '../../src/shared/math.ts'
import type { StageId } from '../../src/shared/stages.ts'
import type { Command, DeepReadonly, Vec2 } from '../../src/shared/types.ts'
import { gateStand, PICKS } from '../../src/sim/delve/offer.ts'
import { delveWorldOf } from '../../src/sim/delve/world.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, type Replay } from '../../src/sim/replay.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { jobPart, type SaveData, withJobSkill } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import { moveSave } from '../../src/sim/stage/stage.ts'
import type { SimState } from '../../src/sim/state.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { type Bot, createBot, HANDS, type HandId } from './bot.ts'
import { courtyardSave } from './courtyardSave.ts'
import { createKeeperBot } from './keeperBot.ts'
import { withLearned } from './learned.ts'
import { stageSave } from './stageSave.ts'
import { yardSave } from './yardRun.ts'

export interface DelveRunOptions {
  /** `delveStage(gate)`의 땅 */
  world: SimWorld
  seed: number
  /** 0은 이야기다 */
  depth?: number
  job?: JobId
  hand?: HandId
  /** 이야기의 레벨 */
  level?: number
  gate?: DelveGateId
  /** 맞는 카드가 나오는 판을 찾아 든다 */
  hard?: DelveHardId
  help?: DelveHelpId
  end?: DelveEnd
  /** 바닥 없는 거푸집을 쓰러질 때까지 내려간다. `depth`는 저장이 연 되울림의 단계다 */
  endless?: boolean
  save?: SaveData
  maxTicks?: number
}

const gateOf = (id: DelveGateId = 'delve.village') => {
  const def = DELVE_GATES.find((each) => each.id === id)
  if (!def) throw new Error('없는 입구다')
  return def
}
/** 입구가 있는 스테이지. `world`는 이 땅이어야 한다 */
export const delveStage = (gate?: DelveGateId): StageId => stageOfRegion(gateOf(gate).region)

/** 그 깊이에 들 수 있는 저장. 되울림은 엔딩을 본 레벨 12의 안뜰 저장이라 단계의 장비가 없다 */
export function delveSave({
  depth = 0,
  job = 'job.quencher',
  level = 8,
  gate,
}: Partial<DelveRunOptions>): SaveData {
  const stage = delveStage(gate)
  if (depth > 0) {
    return withJobSkill({
      ...moveSave(withEnding({ ...courtyardSave(), level: LEVEL_MAX, xp: 0 }, 5), stage),
      ...jobPart(job),
      echo: { tier: depth, open: depth, beaten: [], sites: [], named: [], ticks: 0, kills: 0 },
    })
  }
  // 굴은 못골을 깨야 열린다
  const body = yardSave(1, 'head.pick', level)
  const save =
    stage === 'stage.pond'
      ? stageSave(stage, { body, cleared: true })
      : stageSave(stage, { body, did: [STAGES[stage].village] })
  return withJobSkill({ ...save, ...jobPart(job) })
}

export interface DelveRunResult {
  result: DelveResult | null
  card: { hard: string; help: string; bonus: string } | null
  /** 방마다 치운 틱. 들어간 때부터 센다 */
  rooms: number[]
  ticks: number
  /** 가장 많이 살아 있던 적 */
  most: number
  flasks: number
  /** 맞은 공격마다의 수 */
  hurt: Record<string, number>
  chests: number
  /** 바닥 없는 거푸집에서 깬 층마다: 그 층에 든 틱, 남은 생명, 고른 덕 */
  floors: { floor: number; ticks: number; health01: number; blessing: string }[]
  problems: string[]
  replay: Replay
  finalHash: number
  save: SaveData
}

const SIGHT = 15
const DEFAULT_TICKS = 72_000
const PRESS_AGAIN = 30
/** 나온 뒤 이만큼 더 본다 */
const AFTER = 60

/** 맞는 카드가 나올 때까지 들어간 횟수를 넘겨 본다 */
function findCard(world: SimWorld, save: SaveData, options: DelveRunOptions, front: Vec2) {
  const { hard, help, end } = options
  if (options.endless || (!hard && !help && !end))
    return { entered: save.delve?.entered ?? 0, pick: 0 }
  for (let entered = 0; entered < 400; entered++) {
    const sim = createSim({ runSeed: 1, world, save: { ...save, delve: { entered, won: 0 } } })
    sim.step([{ type: 'debug', op: 'teleport', ...front }])
    const picks = sim.view.run?.delveOffer?.picks ?? []
    const pick = picks.findIndex(
      (each) => (!hard || each.hard === hard) && (!help || each.help === help),
    )
    if (pick < 0) continue
    if (!end) return { entered, pick }
    sim.applyPaused([{ type: 'enterDelve', pick, depth: options.depth ?? 0 }])
    if (sim.view.run?.delve?.end === end) return { entered, pick }
  }
  throw new Error('그런 카드가 나오는 판이 없다')
}

export function runDelve(options: DelveRunOptions): DelveRunResult {
  const { world, seed, depth = 0, hand = 'standard', maxTicks = DEFAULT_TICKS } = options
  const def = gateOf(options.gate)
  const front = frontOf(def)
  const base = { ...(options.save ?? delveSave(options)), runSeed: seed }
  const { entered, pick } = findCard(world, base, options, front)
  if (pick >= PICKS) throw new Error('없는 카드다')
  const save: SaveData = { ...base, delve: { entered, won: 0 } }
  let seen: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'delve', runSeed: seed, world, save, maxTicks: 10_000_000 },
    trace: (state) => {
      seen = state
    },
  })
  const { sim } = recorded
  const { view } = sim
  const { player, run } = view
  if (!run) throw new Error('회차가 없는 월드다')
  const invariants = createInvariants(world)
  const eyes: { center: Vec2; near: number; sight: number } = {
    ...{ center: gateStand(def.id), near: 0.5, sight: SIGHT },
  }
  let live: SimWorld = world
  const map = { ...eyes, clearanceAt: (x: number, z: number) => live.walk.clearanceAt(x, z) }
  const newBot = () => withLearned(createBot({ policy: 'mixed', hand: HANDS[hand], seed, map }))
  let bot = newBot()
  let bossBot: Bot | null = null

  const out: DelveRunResult = {
    ...{ result: null, card: null, rooms: [], ticks: 0, most: 0, flasks: 0, hurt: {}, chests: 0 },
    floors: [],
    ...{ problems: [], replay: recorded.exportReplay(), finalHash: 0, save },
  }
  const take = () => {
    const events = [...sim.drainEvents()]
    for (const event of events) {
      if (event.type === 'delveLeft') out.result = event.result
      else if (event.type === 'delveRoomCleared') out.rooms.push(run.delve?.ticks ?? 0)
      else if (event.type === 'delveChestOpened') out.chests += 1
      else if (event.type === 'flaskUsed') out.flasks += 1
      else if (event.type === 'attackStruck' && event.hit) {
        out.hurt[event.attack] = (out.hurt[event.attack] ?? 0) + 1
      }
    }
    return events
  }
  const step = (commands: Command[]) => {
    sim.step(commands)
    const events = take()
    if (seen) out.problems.push(...invariants(seen, events))
  }
  step([{ type: 'debug', op: 'teleport', ...front }])
  step([])
  out.card = run.delveOffer?.picks[pick] ?? null
  sim.applyPaused([
    options.endless ? { type: 'enterEndless' } : { type: 'enterDelve', pick, depth },
  ])
  take()
  if (!run.delve) throw new Error(`들지 못했다: ${run.delveOffer?.lock}`)

  // ── 길. 갈 곳에서 걷는 칸을 따라 번져 온 걸음 수다 ──
  let key = ''
  let steps = new Map<number, number>()
  const cellOf = (x: number, z: number) => Math.floor(z) * 1024 + Math.floor(x)
  const headFor = (at: Readonly<Vec2>) => {
    steps = new Map([[cellOf(at.x, at.z), 0]])
    const list = [cellOf(at.x, at.z)]
    for (const cell of list) {
      for (const next of [cell - 1, cell + 1, cell - 1024, cell + 1024]) {
        const [x, z] = [(next % 1024) + 0.5, Math.floor(next / 1024) + 0.5]
        if (steps.has(next) || live.walk.clearanceAt(x, z) < 1) continue
        steps.set(next, (steps.get(cell) ?? 0) + 1)
        list.push(next)
      }
    }
  }
  const lookAhead = (at: Readonly<Vec2>) => {
    let least = Number.POSITIVE_INFINITY
    map.center = at
    for (let dj = -6; dj <= 6; dj++) {
      for (let di = -6; di <= 6; di++) {
        const x = Math.floor(player.x) + di + 0.5
        const z = Math.floor(player.z) + dj + 0.5
        const away = steps.get(cellOf(x, z))
        if (away === undefined || away >= least) continue
        if (!canGo(live, player.x, player.z, x - player.x, z - player.z, 0.35)) continue
        least = away
        map.center = { x, z }
      }
    }
    if (distance(player, at) < 1.5) map.center = at
  }

  /** 다음에 갈 곳. 떨어진 장비, 싸우는 방의 적, 상자, 나가는 자리 */
  const nextPlace = (): Vec2 => {
    const delve = run.delve
    if (!delve) return player
    const drop = view.drops.find((each) => each.alive && !each.full && distance(each, player) < 9)
    if (drop) return drop
    if (delve.won) {
      const chest = delve.chests.find(({ open }) => !open)
      if (chest) return { x: chest.x, z: chest.z + 1.4 }
      return delve.exits[delve.exits.length - 1]
    }
    const room = delve.map.rooms[delve.rooms.findIndex((each) => each !== 'done')]
    const foes = view.enemies.filter(({ alive }) => alive)
    const near = foes.reduce<Vec2 | null>(
      (best, each) => (!best || distance(each, player) < distance(best, player) ? each : best),
      null,
    )
    return near ?? room
  }

  /** 벽 너머의 적은 보지 않는다. 곧장 갈 수 있는 가장 가까운 적의 조금 뒤까지만 본다 */
  const sightNow = (): number => {
    let least = Number.POSITIVE_INFINITY
    for (const each of view.enemies) {
      const away = distance(each, player)
      if (!each.alive || away >= Math.min(least, SIGHT)) continue
      if (canGo(live, player.x, player.z, each.x - player.x, each.z - player.z, 0.35)) least = away
    }
    return least < SIGHT ? Math.max(least + 2, 5) : 0
  }

  let pressedAt = 0
  let wonFor = 0
  let left = -1
  for (let tick = 0; tick < maxTicks && left !== 0; tick++) {
    if (out.result && left < 0) left = AFTER
    if (left > 0) left -= 1
    const { delve } = run
    const now = (seen as DeepReadonly<SimState> | null)?.run?.delve
    if (player.motion === 'dead') {
      if (delve) out.ticks = delve.endless?.ticks ?? delve.ticks
      step([])
      if (tick % 150 === 149) sim.applyPaused([{ type: 'revive' }])
      continue
    }
    if (!delve || !now) {
      step([])
      continue
    }
    live = delveWorldOf(now as never)
    out.ticks = delve.endless?.ticks ?? delve.ticks
    out.most = Math.max(out.most, view.enemies.filter(({ alive }) => alive).length)
    const at = nextPlace()
    const fresh = `${Math.floor(at.x)}:${Math.floor(at.z)}:${Object.values(delve.doors).join()}`
    if (tick % 10 === 0 && fresh !== key) {
      key = fresh
      headFor(at)
    }
    if (tick % 10 === 0) {
      lookAhead(at)
      map.sight = sightNow()
    }
    const foe = view.boss && delve.end !== 'elites' ? delve.end : null
    // 싸우는 손이 바뀌면 누르고 있던 것을 놓는다
    const swapped = !foe !== !bossBot
    if (!foe && bossBot) bot = newBot()
    if (!foe) bossBot = null
    else bossBot ??= bossHand(delve.end as DeepBossId, delve.map.rooms[delve.rooms.length - 1])
    if (delve.endless?.offer && delve.chests.every(({ open }) => open)) {
      const lying = view.drops.some(
        (each) => each.alive && !each.full && distance(each, player) < 9,
      )
      wonFor += 1
      if (!lying || wonFor > 600) {
        const index = pickCard(delve.endless.offer)
        const { floor, offer } = delve.endless
        const health01 = player.health / player.healthMax
        out.floors.push({ floor, ticks: delve.ticks, health01, blessing: offer[index].id })
        wonFor = 0
        key = ''
        sim.applyPaused([{ type: 'takeBlessing', index }])
        take()
        continue
      }
    }
    const commands = (bossBot ?? bot)(view)
    if (swapped) commands.unshift({ type: 'light', down: false }, { type: 'heavyCancel' })
    if (delve.won && run.use && tick - pressedAt >= PRESS_AGAIN) {
      const { kind } = run.use
      const opened = delve.chests.every(({ open }) => open)
      if (kind === 'delveChest' || (kind === 'delveExit' && opened)) {
        pressedAt = tick
        const x = Math.round(at.x * AIM_STEPS_PER_METER)
        commands.push({ type: 'aim', x, z: Math.round((at.z - 1.4) * AIM_STEPS_PER_METER) })
        commands.push({ type: 'use' })
      }
    }
    step(commands)
  }
  out.replay = recorded.exportReplay()
  out.finalHash = sim.hash()
  out.save = sim.exportSave()
  return out

  function bossHand(boss: DeepBossId, { x, z }: Vec2): Bot {
    return withLearned(
      createKeeperBot({ hand: HANDS[hand], plan: 'often', seed, center: { x, z }, boss }),
    )
  }
}

/** 버티는 덕을 먼저, 그다음은 싸움을 바꾸는 덕을 고른다 */
const LIKES = [
  ...['blessing.lastCoal', 'blessing.thickHide', 'blessing.warmBlood', 'blessing.corpseBlast'],
  ...['blessing.orbitShards', 'blessing.heavyHand', 'blessing.groundSplit'],
]
function pickCard(offer: readonly { id: string }[]): number {
  const worth = offer.map(({ id }) => LIKES.indexOf(id)).map((at) => (at < 0 ? LIKES.length : at))
  return worth.indexOf(Math.min(...worth))
}
