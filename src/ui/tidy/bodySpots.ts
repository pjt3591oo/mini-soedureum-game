// 장비 화면의 셈(04의 14.4절). 걸칠 자리 여덟을 몸의 둘레에 놓고, 몸의 부위가 창의 어디에 보이는지 찾는다.
import type { GearSlotId } from '../../shared/growthIds.ts'
import { DEFAULT_JOB, type JobId } from '../../shared/jobs.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { CameraNow } from '../cameraNow.ts'
import { spotOf } from '../hudDetail.tsx'
import type { Direction } from '../nearFocus.ts'
import type { FrameSize } from './frameSize.ts'

/** 머리에서 발로 내려가는 차례. 보이는 순서에만 쓴다. 저장하는 차례는 GEAR_SLOT_IDS다 */
export const HEAD_TO_FOOT = [
  ...(['slot.hood', 'slot.nameTag', 'slot.apron', 'slot.head'] as const),
  ...(['slot.tongGloves', 'slot.belt', 'slot.seal', 'slot.boots'] as const),
] satisfies readonly GearSlotId[]

/** 옆 판과 위아래 줄의 크기(px). whole.css의 on-gear와 같다 */
const EDGE = { left: 372, right: 396, top: 58, bottom: 42 }
/** 뒤의 장면을 당기는 배율과, 카메라를 가장 가까이 둔 거리(m) */
const PULL = { times: 2.6, near: 20 }
/** 몸의 가운데 높이(m)와, 그것이 놓일 자리(판 높이의 비율) */
const MIDDLE = { up: 0.95, at: 0.475 }

export interface Point {
  readonly x: number
  readonly y: number
}
interface Body extends Readonly<Vec2> {
  readonly facing: number
}

/** 몸에서 본 부위의 자리(m). 오른쪽, 앞, 위. 무기는 오른손에 쥔다 */
const PARTS: Readonly<Record<GearSlotId, readonly [number, number, number]>> = {
  'slot.hood': [0, 0, 1.75],
  'slot.nameTag': [0.05, 0.1, 1.48],
  'slot.apron': [-0.1, 0.12, 1.2],
  'slot.head': [0.62, 0.25, 1.3],
  'slot.tongGloves': [-0.5, 0.12, 0.92],
  'slot.belt': [-0.1, 0.05, 0.92],
  'slot.seal': [0.45, 0.2, 1.05],
  'slot.boots': [0, 0, 0.12],
}

/** 판의 가운데에서 옆으로 비킨 거리(px)와, 판 위에서의 높이(비율). 가운데 줄이 가장 넓게 벌어진다 */
const PLACES: Readonly<Record<GearSlotId, readonly [number, number]>> = {
  'slot.hood': [0, 0.012],
  'slot.apron': [-172, 0.13],
  'slot.nameTag': [172, 0.13],
  'slot.tongGloves': [-184, 0.4],
  'slot.head': [184, 0.4],
  'slot.belt': [-164, 0.67],
  'slot.seal': [164, 0.67],
  'slot.boots': [0, 0.79],
}

/** 몸이 돌아서면 좌우를 바꾸는 자리. 줄이 몸을 가로지르지 않게 한다 */
const HANDED: readonly GearSlotId[] = ['slot.head', 'slot.tongGloves', 'slot.belt', 'slot.seal']

/** 직업마다 무기를 드는 자리와 머리의 높이가 다르다. 적지 않은 것은 담금장이와 같다 */
const STANCES: Partial<Record<JobId, Partial<typeof PARTS>>> = {
  'job.bellows': { 'slot.head': [0.36, 0.5, 0.85] },
  'job.chain': { 'slot.head': [0.5, 0.4, 1] },
  'job.edge': { 'slot.head': [0.5, 0.35, 0.85], 'slot.hood': [0, 0.1, 1.52] },
}

export interface BodyView {
  /** 무기를 쥔 손이 창의 왼쪽에 있다. 등을 돌리고 섰으면 오른쪽이다 */
  readonly flipped: boolean
  readonly width: number
  readonly height: number
  /** 걸칠 자리의 위 가운데(판 안의 px) */
  readonly place: Readonly<Record<GearSlotId, Point>>
  /** 몸의 부위(판 안의 px) */
  readonly part: Readonly<Record<GearSlotId, Point>>
  /** 뒤의 장면을 몸에 맞춰 당기는 transform. 창에 대한 비율이라 화면의 배율과 무관하다 */
  readonly pull: string
}

const all = <Value>(of: (slot: GearSlotId) => Value) =>
  Object.fromEntries(HEAD_TO_FOOT.map((slot) => [slot, of(slot)])) as Record<GearSlotId, Value>

export function bodyView(
  body: Body,
  camera: CameraNow,
  frame: FrameSize,
  job: JobId = DEFAULT_JOB,
): BodyView {
  const parts = { ...PARTS, ...STANCES[job] }
  const [cos, sin] = [Math.cos(body.facing), Math.sin(body.facing)]
  const aspect = frame.width / frame.height
  /** 창에서의 자리(비율) */
  const seen = ([right, front, up]: readonly [number, number, number]): Point => {
    const x = body.x - camera.x + cos * front - sin * right
    const z = body.z - camera.z + sin * front + cos * right
    const at = spotOf(x, z, up, camera.distance, aspect)
    return { x: at.x / 100, y: at.y / 100 }
  }
  const width = frame.width - EDGE.left - EDGE.right
  const height = frame.height - EDGE.top - EDGE.bottom
  const middle = seen([0, 0, MIDDLE.up])
  const times = (PULL.times * camera.distance) / PULL.near
  const to = {
    x: (EDGE.left + width / 2) / frame.width,
    y: (EDGE.top + height * MIDDLE.at) / frame.height,
  }
  const shift = { x: to.x - times * middle.x, y: to.y - times * middle.y }
  const flipped = seen(parts['slot.head']).x < middle.x
  return {
    flipped,
    width,
    height,
    place: all((slot) => {
      const [aside, down] = PLACES[slot]
      return {
        x: width / 2 + (flipped && HANDED.includes(slot) ? -aside : aside),
        y: height * down,
      }
    }),
    part: all((slot) => {
      const { x, y } = seen(parts[slot])
      return {
        x: (times * x + shift.x) * frame.width - EDGE.left,
        y: (times * y + shift.y) * frame.height - EDGE.top,
      }
    }),
    pull: `translate(${(shift.x * 100).toFixed(2)}%, ${(shift.y * 100).toFixed(2)}%) scale(${times})`,
  }
}

/** 놓인 높이가 겹쳐 가까운 칸을 고르는 셈이 건너뛰는 길. 나머지는 nearFocus.ts가 정한다 */
const WAYS: Partial<Record<GearSlotId, Partial<Record<Direction, GearSlotId>>>> = {
  'slot.hood': { down: 'slot.apron', left: 'slot.apron', right: 'slot.nameTag' },
  'slot.apron': { up: 'slot.hood' },
  'slot.nameTag': { up: 'slot.hood' },
  'slot.belt': { down: 'slot.boots' },
  'slot.seal': { down: 'slot.boots' },
  'slot.boots': { up: 'slot.belt' },
}
export const nextWorn = (from: GearSlotId, direction: Direction): GearSlotId | undefined =>
  WAYS[from]?.[direction]
