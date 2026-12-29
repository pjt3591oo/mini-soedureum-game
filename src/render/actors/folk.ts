// 마을 사람의 돌아보기와 시계. 자리는 스테이지의 지도(`village.folk`), 모습과 일감은 rigs/folk.ts가 정한다.
import { stageHere } from '../../data/world/stages/index.ts'
import type { FolkSpot } from '../../data/world/stages/stageMap.ts'
import type { Vec2 } from '../../shared/types.ts'
import { FOLK, FOLK_ENTITY, type Folk } from './rigs/folk.ts'
import { POSE_AT, POSE_SIZE, type Pose } from './skeleton.ts'

/** 이 안에 들면 일을 멈추고 돌아본다(m). 조금 더 멀어져야 다시 일한다 */
const NOTICE = { near: 4, far: 4.8 }
/** 돌아서는 시간 상수(초) */
const TURN_SECONDS = 0.32
const TAU = 2 * Math.PI

export interface FolkBody {
  readonly def: FolkSpot
  readonly folk: Folk
  readonly entity: number
  readonly pose: Pose
  /** 달빛, 등, 고정 불을 읽는 자리. 곁의 가게가 지는 그늘을 비킨다 */
  readonly lightAt: Vec2
  readonly baked: Float32Array
  facing: number
  attend: number
  notices: boolean
}

/** 지금 스테이지에 사는 사람만 */
export function createFolkBodies(): FolkBody[] {
  return stageHere().village.folk.map((def, i) => {
    const folk = FOLK[def.id]
    return {
      ...{ def, folk, entity: FOLK_ENTITY + i, pose: new Float32Array(POSE_SIZE) },
      lightAt: { x: def.x - 0.55, z: def.z - 0.55 },
      baked: new Float32Array(3),
      ...{ facing: folk.workFacing ?? def.facing, attend: 0, notices: false },
    }
  })
}

const nearest = (angle: number) => angle - TAU * Math.round(angle / TAU)

/** `clock`은 세계가 흐른 초다. 멈춘 동안에는 사람도 멈춘다 */
export function moveFolk(
  body: FolkBody,
  player: Readonly<Vec2> | null,
  clock: number,
  seconds: number,
): void {
  const { def, folk, pose } = body
  const [dx, dz] = player ? [player.x - def.x, player.z - def.z] : [99, 0]
  const away = Math.hypot(dx, dz)
  body.notices = away < (body.notices ? NOTICE.far : NOTICE.near)
  const rate = 1 - Math.exp(-seconds / TURN_SECONDS)
  body.attend += ((body.notices ? 1 : 0) - body.attend) * rate
  const toPlayer = Math.atan2(dz, dx)
  const goal = body.notices ? toPlayer : (folk.workFacing ?? def.facing)
  body.facing += nearest(goal - body.facing) * rate
  folk.move(clock, body.attend, pose)
  // 몸이 다 돌기 전에 고개가 먼저 돈다. 시선은 내 눈높이로 내려온다
  const left = nearest(toPlayer - body.facing)
  pose[POSE_AT.head] += body.attend * Math.min(Math.max(0.6 * left, -0.8), 0.8)
}
