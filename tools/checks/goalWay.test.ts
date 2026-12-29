// 할 일의 화살표만 따라 여덟 방향으로 걸어, 물과 담장에 막히지 않고 닿는지 스테이지마다 본다.
// 거리의 안에서는 화살표가 없다. 다섯째 스테이지는 내려가는 계단까지와, 올라와 출구까지를 본다.
import { expect, test } from 'vitest'
import { type Journey, journeyOf, STORY_BOSSES } from '../../src/data/journey.ts'
import { STAGES } from '../../src/data/stages.ts'
import { enterStage, STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { CAMERA_PITCH } from '../../src/shared/camera.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { MoveDir, Vec2 } from '../../src/shared/types.ts'
import { createNewSave } from '../../src/sim/save/schema.ts'
import { createSim, type Sim } from '../../src/sim/sim.ts'
import { createRoute } from '../../src/ui/goalRoute.ts'
import { goalOf, WAY_FLAT, wayTo } from '../../src/ui/goals.ts'
import { HEAL, KILL, reload } from './deepPlay.ts'
import { worldOf } from './stageSaves.ts'

interface Spot extends Vec2 {
  name: string
}
type Leg = readonly [from: Spot, to: Spot]
const spot = (name: string, { x, z }: Readonly<Vec2>): Spot => ({ name, x, z })

type State = 'shut' | 'open' | 'held' | 'cleared'
/** `shut`은 식은 쇠문을 열기 전, `held`는 보스를 꺾고 쐐기를 든 때다 */
function simOf(stage: StageId, state: State): Sim {
  const save = createNewSave(7)
  const before = STAGE_IDS.slice(0, STAGE_IDS.indexOf(stage))
  save.world.coldGateOpen = state !== 'shut'
  const isPast = (id: StageId) => before.includes(id) || (id === stage && state === 'cleared')
  const beaten = STORY_BOSSES.filter((each) => isPast(each.stage) || each.stage === stage)
  const isHeld = state === 'held'
  const down = beaten.filter((each) => isPast(each.stage) || isHeld)
  const driven = down.length - (isHeld ? 1 : 0)
  save.foremen = {
    beaten: down.map(({ boss }) => boss).sort(),
    wedgesDriven: driven as typeof save.foremen.wedgesDriven,
  }
  if (isHeld && down.length > 1) save.wedgeFrom = down[down.length - 1].boss
  const yards = down.map(({ yard }) => yard).sort()
  Object.assign(save.world, { found: yards, done: yards })
  if (isPast('stage.sunkenStreet')) save.ringerDown = true
  const cleared = STAGE_IDS.filter(isPast)
  save.stage = { now: stage, cleared, away: {} }
  return createSim({ runSeed: 7, world: worldOf(stage), save: reload(save) })
}

/** 물건을 쓰고 한 걸음 비켜선 자리. 물건은 몸을 막으므로 둘레의 빈 데 가운데 다음 할 일에 가까운 쪽을 고른다 */
function beside(stage: StageId, from: Readonly<Vec2>, to: Readonly<Vec2>): Vec2 {
  const { walk } = worldOf(stage)
  const { layout, ways = [] } = STAGE_MAPS[stage]
  const route = createRoute(layout.roads, ways, to, 1)
  for (const away of [1.8, 2.6, 3.4]) {
    const free = Array.from({ length: 8 }, (_, turn) => (turn * Math.PI) / 4)
      .map((angle) => ({
        x: from.x + away * Math.cos(angle),
        z: from.z + away * Math.sin(angle),
      }))
      .filter((at) => walk.clearanceAt(at.x, at.z) >= 1)
      .sort((a, b) => route(a).left - route(b).left)
    if (free.length > 0) return free[0]
  }
  throw new Error(`${stage}의 (${from.x}, ${from.z}) 곁에 설 데가 없다`)
}

/** 이만큼 걸어도 가장 가까웠던 데보다 가까워지지 않으면 막힌 것이다(틱) */
const STUCK = 600

/** 막힌 자리. 닿았으면 null이다 */
function follow(sim: Sim, { x, z }: Readonly<Vec2>, at: Readonly<Vec2>): Vec2 | null {
  const { player } = sim.view
  sim.step([{ type: 'debug', op: 'teleport', x, z }])
  let least = Number.POSITIVE_INFINITY
  let since = 0
  for (let tick = 0; since < STUCK; tick++) {
    const way = wayTo(at, player)
    if (way === '') return null
    const [turned, left] = way.split(':').map(Number)
    since = left < least ? 0 : since + 1
    least = Math.min(least, left)
    // 화면의 오른쪽(0°)이 D(3)이고 시계 방향으로 돈다
    // 화살표는 화면의 각도다. 눈금을 끊은 비로 되돌려 가장 가까운 걸음을 고른다
    const angle = (turned * Math.PI) / 180
    const seen = Math.sin((CAMERA_PITCH * Math.PI) / 180) / WAY_FLAT
    const turn = Math.round(Math.atan2(Math.sin(angle) / seen, Math.cos(angle)) / (Math.PI / 4))
    const dir = (((turn + 2 + 8) % 8) + 1) as MoveDir
    // 싸움은 보지 않는다. 깨어난 것을 바로 없애고 걷기만 한다
    sim.step([KILL, ...(tick % 30 === 0 ? [HEAL] : []), { type: 'move', dir }])
    sim.drainEvents()
  }
  return { x: player.x, z: player.z }
}

/** 이야기의 차례대로 걷는 구간과, 쓰러졌거나 옮겨 와 종 앞에서 다시 나서는 구간 */
function legsOf(stage: StageId, { steps, socket, exit }: Journey): [State, Leg[]][] {
  const { layout } = STAGE_MAPS[stage]
  const start = spot('시작', layout.start)
  const goals = steps.map(({ goal, at }) => spot(goal, at))
  const bells = (layout.usables ?? []).flatMap((each) =>
    each.kind === 'bell' ? [spot(each.poi, each)] : [],
  )
  const village = bells.filter(({ name }) => name === STAGES[stage].village)
  const end = goals[goals.length - 1]
  const isShut = steps[0].use === 'coldGate'
  const open: Leg[] = []
  goals.forEach((to, i) => {
    if (i > 0) open.push([goals[i - 1], to])
    if (steps[i].use === 'coldGate') return
    // 걸음의 하나인 종에서는 바로 앞에서 이미 나섰다
    const isNext = steps[i - 1]?.poi === STAGES[stage].village
    for (const from of village) {
      if (from.name !== steps[i].poi && !isNext) open.push([from, to])
    }
  })
  if (!isShut) open.push([start, goals[0]])
  // 샛길의 종까지 모든 종에서 끝 보스까지
  for (const from of bells) if (!village.includes(from)) open.push([from, end])
  const seat = socket && spot('seatWedge', socket)
  const out = exit && spot('stageExit', exit)
  const legs: [State, Leg[]][] = [
    ['shut', isShut ? [[start, goals[0]]] : []],
    ['open', open],
    ['held', seat ? [end, ...village].map((from): Leg => [from, seat]) : []],
    ['cleared', out ? [seat ?? end, ...bells].map((from): Leg => [from, out]) : []],
  ]
  return legs.filter(([, each]) => each.length > 0)
}

test.each(STAGE_IDS)('%s: 화살표만 따라 다음 할 일에 닿는다', { timeout: 60_000 }, (stage) => {
  enterStage(stage)
  const journey = journeyOf(STAGE_MAPS[stage])
  const blocked: string[] = []
  for (const [state, legs] of legsOf(stage, journey)) {
    const sim = simOf(stage, state)
    const { run } = sim.view
    if (!run) throw new Error('회차가 없다')
    // 화면이 가리키는 것이 그 구간의 목적지다
    if (state !== 'open') expect(goalOf(run)?.goal).toBe(legs[0][1].name)
    for (const [from, to] of legs) {
      const at = follow(sim, beside(stage, from, to), to)
      if (at)
        blocked.push(`${state} ${from.name} → ${to.name}: (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`)
    }
  }
  expect(blocked).toEqual([])
})
