// 의뢰와 부탁의 할 일을 실제 월드에서 끝까지 하는 손. 싸움만 시험용 명령으로 줄이고, 갈 곳은 뷰의 표시를 따라간다.
import { DELVE_GATES, frontOf } from '../../src/data/delve.ts'
import { QUEST_BOARD } from '../../src/data/quests.ts'
import { STAGES } from '../../src/data/stages.ts'
import { STREET_GATE } from '../../src/data/street.ts'
import { POND_FOLK } from '../../src/data/world/villageFolk.ts'
import type { DelveGateId } from '../../src/shared/delve.ts'
import type { NpcId, RegionId } from '../../src/shared/ids.ts'
import type { FavorKind, QuestItemId, QuestMark } from '../../src/shared/quests.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import { STREET_REGION } from '../../src/shared/street.ts'
import type { DeepReadonly, Vec2 } from '../../src/shared/types.ts'
import { countLiving } from '../../src/sim/ai/wake.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { stageSaveOf } from '../../src/sim/save/stageCodec.ts'
import { moveSave } from '../../src/sim/stage/stage.ts'
import { openWorld, probeBank } from '../../src/sim/world/land.ts'
import { isPit } from '../../src/sim/world/pits.ts'
import { flood, stepsTo, UNREACHED } from '../../src/sim/world/reach.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { goTo, HEAL, KILL, type Play, reload } from './deepPlay.ts'

/** 의뢰판의 앞 */
export const FRONT = { x: QUEST_BOARD.x - 1.2, z: QUEST_BOARD.z + 1.2 }
export const besideNpc = (npc: NpcId): Vec2 => {
  const { x, z } = POND_FOLK.find(({ id }) => id === npc) ?? QUEST_BOARD
  return { x: x - 0.9, z: z + 0.9 }
}

/** 앞의 스테이지를 모두 깨고 그 스테이지의 마을에 선 저장 */
export function saveAt(save: SaveData, to: StageId): SaveData {
  const cleared = STAGE_IDS.slice(
    0,
    Math.max(STAGE_IDS.indexOf(to), save.stage?.cleared.length ?? 0),
  )
  const { now, away } = stageSaveOf(save)
  return reload(moveSave({ ...save, stage: { now, cleared, away } }, to))
}

/** 지금의 문과 둑으로 의뢰판에서 걸어 닿는가 */
export function reachNow(
  world: SimWorld,
  played: Play,
  from: Readonly<Vec2> = FRONT,
): (at: Readonly<Vec2>) => boolean {
  const { land } = world
  const { land: now } = played.state()
  if (!land || !now) throw new Error('땅이 없다')
  const { size } = land.layout
  const live = openWorld(world, now)
  const bank = { depth: 0, inX: 0, inZ: 0 }
  const closed = land.blocked.map((_, cell) => {
    const [x, z] = [(cell % size) + 0.5, Math.floor(cell / size) + 0.5]
    if (live.walk.clearanceAt(x, z) === 0) return 1
    return live.land && probeBank(live.land, x, z, bank) > 0 ? 1 : 0
  })
  const steps = flood(land.blocked, size, from, closed)
  return (at) => stepsTo(steps, size, at) !== UNREACHED
}

interface Job {
  kind: FavorKind
  region: RegionId | null
  item?: QuestItemId
  gate?: DelveGateId
  depth?: number
}
interface Progress {
  stage: string
  mark: DeepReadonly<QuestMark> | null
}

/** 그 지역의 산 무리 하나. 정예가 있는 무리부터 본다 */
function packIn(world: SimWorld, played: Play, region: RegionId): Vec2 | null {
  const { land } = world
  const { land: now } = played.state()
  if (!land || !now) return null
  const bank = { depth: 0, inX: 0, inZ: 0 }
  const alive = land.spawns.filter(
    (spawn, i) =>
      land.layout.regions[spawn.region]?.id === region &&
      !isPit(spawn.place) &&
      countLiving(now, spawn, i) > 0 &&
      probeBank(openWorld(world, now).land ?? land, spawn.x, spawn.z, bank) === 0,
  )
  return alive.find(({ members }) => members.some(({ elite }) => elite)) ?? alive[0] ?? null
}

const TURNS = 160

/** 다 할 때까지 한다. 밟은 표시를 준다. 갈 곳이 없으면 던진다 */
export function workOn(world: SimWorld, played: Play, job: Job, look: () => Progress): Vec2[] {
  const { step, run } = played
  const seen: Vec2[] = []
  const go = (at: Readonly<Vec2>) => {
    seen.push({ x: at.x, z: at.z })
    step([goTo(at), HEAL], 6)
  }
  const kill = () => {
    step([HEAL, KILL], 3)
    step([HEAL, KILL], 3)
  }
  if (job.kind === 'delve') {
    if (look().stage === 'ready') return seen
    clearDelve(played, job)
    return seen
  }
  for (let turn = 0; turn < TURNS; turn++) {
    const { stage, mark } = look()
    if (stage === 'ready') return seen
    if (job.kind === 'event') {
      startEvent(world, played)
      continue
    }
    // 땅 위에 없는 적은 계단 아래의 거리에만 있다
    if (job.region === STREET_REGION && !mark && !run.street) {
      go(STREET_GATE)
      kill()
      step([{ type: 'enterStreet' }, HEAL], 62)
      if (!run.street) throw new Error('거리에 들지 못했다')
      continue
    }
    const at = job.kind === 'bring' && job.region ? packIn(world, played, job.region) : mark
    if (!at) throw new Error(`갈 곳이 없다: ${job.kind} ${job.region}`)
    go(at)
    if (job.kind === 'visit') continue
    kill()
    // 그을음꾼은 벽에 붙어 숨었다가 가까이 가야 내려온다
    const hidden = played.state().enemies.items.filter((each) => each.alive && each.hidden)
    for (const { x, z } of hidden.map((each) => ({ x: each.x, z: each.z }))) {
      step([goTo({ x, z }), HEAL], 30)
      kill()
    }
    // 떨어진 물건은 걸어가 줍는다
    for (let i = 0; i < 24; i++) {
      const [next] = run.quests?.items ?? []
      if (!next) break
      step([goTo(next), HEAL], 24)
    }
    step([HEAL], 62)
  }
  throw new Error(`끝나지 않는다: ${job.kind} ${job.region}`)
}

/** 들판에서 약탈 수레를 막아 이긴다 */
function startEvent(world: SimWorld, played: Play): void {
  const { step, state } = played
  const at = packIn(world, played, STAGES[state().run?.stage.now ?? 'stage.pond'].region)
  if (!at) throw new Error('무리가 없다')
  step([goTo(at), HEAL], 6)
  step([HEAL, KILL], 6)
  step([{ type: 'debug', op: 'fieldEvent', event: 'event.siege' }], 2)
  if (!state().run?.fieldEvent) throw new Error('사건이 서지 않는다')
  for (let i = 0; i < 400 && state().run?.fieldEvent; i++) step([HEAL, KILL], 20)
  step([HEAL], 62)
}

/** 입구로 들어가 방을 모두 치우고 나온다 */
function clearDelve({ step, menu, run }: Play, { gate, depth = run.echo ? 1 : 0 }: Job): void {
  const door = DELVE_GATES.find(({ id }) => !gate || id === gate)
  if (!door) throw new Error('굴이 없다')
  step([goTo(frontOf(door)), HEAL], 2)
  menu({ type: 'enterDelve', pick: 0, depth })
  step()
  const { rooms = [] } = run.delve?.map ?? {}
  if (rooms.length === 0) throw new Error('굴에 들지 못했다')
  rooms.forEach(({ x, z }, room) => {
    step([goTo({ x, z: z + 1 })], 2)
    for (let i = 0; i < 60 && run.delve?.rooms[room] !== 'done'; i++) step([HEAL, KILL], 12)
  })
  if (!run.delve?.won) throw new Error('굴을 이기지 못했다')
  step([HEAL], 2)
  menu({ type: 'leaveDelve' })
  step([HEAL], 62)
}
