// 할 일과 그리로 가는 쪽(01의 17.3절). 할 일은 스테이지마다 한 줄로 이어진다(`data/journey.ts`).
import { type JourneyNow, journeyOf, STORY_BOSSES, type Task, taskOf } from '../data/journey.ts'
import { STAGES } from '../data/stages.ts'
import { perStage, stageHere } from '../data/world/stages/index.ts'
import type { EchoData } from '../shared/echo.ts'
import type { DeepReadonly, Vec2 } from '../shared/types.ts'
import { CAMERA } from './bridge.ts'
import { createRoute } from './goalRoute.ts'
import type { KeyTail } from './pondStrings.ko.ts'

export type GoalId = KeyTail<'goal'>

/** 뷰의 `run`이 모두 가진 칸이다 */
export interface PondProgress extends JourneyNow {
  /** 엔딩을 본 회차에만 있다 */
  echo?: DeepReadonly<Pick<EchoData, 'tier' | 'most' | 'beaten' | 'tongueOpen' | 'cleared'>> | null
}

export interface Goal {
  /** 글이 다 있는지는 시험이 본다 */
  goal: GoalId
  /** 다른 스테이지로 가야 하거나 어디서든 하는 일이면 null이다 */
  at: Readonly<Vec2> | null
}
const named = (task: Task | null): Goal | null => task && { goal: task.goal as GoalId, at: task.at }

/** 되울림에서는 도편수 셋을 아무 차례로나 꺾고, 그 뒤에 종의 혀다. 스테이지의 다른 일은 권하지 않는다 */
function echoGoalOf({
  tier,
  most,
  beaten,
  tongueOpen,
  cleared,
}: NonNullable<PondProgress['echo']>): Goal {
  if (cleared) return { goal: tier === most ? 'echoLast' : 'echoNext', at: null }
  const { boss } = STAGES[stageHere().id]
  const isDue = tongueOpen
    ? boss === 'boss.bellTongue'
    : STORY_BOSSES.some((each) => each.boss === boss) && !beaten.includes(boss)
  const last = journeyOf(stageHere()).steps.at(-1)
  if (isDue && last) return { goal: last.goal as GoalId, at: last.at }
  return { goal: tongueOpen ? 'echoTongue' : 'echoAway', at: null }
}

/** 지금 선 스테이지에서 할 일 */
export function goalOf(now: PondProgress): Goal | null {
  if (now.echo && now.echo.tier > 0) return echoGoalOf(now.echo)
  const task = taskOf(journeyOf(stageHere()), now)
  // 엔딩을 보았으면 종의 혀를 다시 권하지 않고 되울림을 알린다
  if (task || !now.echo) return named(task)
  return { goal: 'echoFirst', at: null }
}

/** 이 안이면 화면에 보이므로 가리키지 않는다(m) */
const GOAL_SEEN = 8

/** 이만큼 앞의 길을 가리킨다(m). 짧으면 굽이마다 흔들리고, 길면 물을 가로지른다 */
const GOAL_AHEAD = 12

const ROUTES = perStage(() => new Map<string, ReturnType<typeof createRoute>>())
function routeTo(at: Readonly<Vec2>) {
  const key = `${at.x}:${at.z}`
  const { layout, ways = [] } = stageHere()
  const route = ROUTES().get(key) ?? createRoute(layout.roads, ways, at, GOAL_AHEAD)
  ROUTES().set(key, route)
  return route
}

/**
 * 화살표의 눈금을 끊는 비. 길(roads, GOAL_PATHS)을 이 눈금으로 걸어 보며 맞췄다(tools/checks/goalWay.test.ts).
 * 카메라의 각을 따라 바꾸면 비스듬한 길에서 벽과 물에 걸린다
 */
export const WAY_FLAT = 0.788
const WAY_STEP = Math.PI / 12

/** 그 자리로 걷는 쪽. 화면의 각도(스물네 눈금, 오른쪽이 0이고 시계 방향)와 걸을 거리(5 m 단위)다 */
export function wayTo(at: Readonly<Vec2>, player: Readonly<Vec2>): string {
  if (Math.hypot(at.x - player.x, at.z - player.z) < GOAL_SEEN) return ''
  const { toward, left } = routeTo(at)(player)
  const [dx, dz] = [toward.x - player.x, toward.z - player.z]
  const step = Math.round(Math.atan2((dz - dx) * WAY_FLAT, dx + dz) / WAY_STEP) * WAY_STEP
  // 위아래는 내려다보는 각만큼 눌려 보인다
  const seen = Math.sin(CAMERA.pitch) / WAY_FLAT
  const angle = Math.atan2(Math.sin(step) * seen, Math.cos(step))
  return `${Math.round((angle * 180) / Math.PI)}:${Math.round(left / 5) * 5}`
}
