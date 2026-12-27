// 엔딩에서 담금장이를 먼동종 앞에 세운다(01의 15.2절, 04의 15.1절). sim은 멈춰 있어 몸이 마지막 자리와 자세로 굳는다.
// 그림에서만 종 앞으로 걸어가 금에 메를 꽂고, 식은 망치로 친다. 틱 번호만 보고 정하므로 프레임 수를 타지 않는다.
import type { Vec2 } from '../../shared/types.ts'
import type { PlayerView } from '../../sim/view.ts'
import type { RenderView } from '../types.ts'

/** 종의 가운데에서 본 설 자리. 앞의 들린 입술과 금의 바로 앞이다 */
const SPOT = { x: 0.9, z: 6.1 }
/** 종판 사이로 돌아드는 길목. 종의 뒤에 있었으면 옆을 돈다 */
const TURN_IN = { front: { x: 3.6, z: 12 }, side: { x: 9, z: 5 } }
/** 걸음의 빠르기(m/s)와 가장 짧고 긴 시간(틱) */
const WALK = { speed: 9, least: 24, most: 210 }
/** 걷는 도중에 담금을 누르면 이만큼에 걸쳐 마저 간다(틱) */
const HURRY = 60
/** 치기: 메를 치켜드는 틱과, 내려친 자세를 두는 틱 */
const STRIKE = { raise: 18, hold: 60 }

type Pose = Pick<PlayerView, 'motion' | 'motionTick' | 'motionTicks'>
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)

export interface EndingStage {
  /** 엔딩이 아니면 받은 뷰를 그대로 돌려준다 */
  stand(view: RenderView): RenderView
}

/** 꺾인 길 위의 자리. `t`는 온 길이의 몫 0~1이다 */
export function alongPath(path: readonly Vec2[], t: number): Vec2 & { facing: number } {
  const legs = path.slice(1).map((to, i) => Math.hypot(to.x - path[i].x, to.z - path[i].z))
  let left = clamp01(t) * legs.reduce((sum, leg) => sum + leg, 0)
  let i = 0
  while (i < legs.length - 1 && left > legs[i]) {
    left -= legs[i]
    i += 1
  }
  const [from, to] = [path[i], path[i + 1]]
  const part = legs[i] > 0 ? Math.min(left / legs[i], 1) : 1
  return {
    x: from.x + (to.x - from.x) * part,
    z: from.z + (to.z - from.z) * part,
    facing: Math.atan2(to.z - from.z, to.x - from.x),
  }
}

export function createEndingStage(): EndingStage {
  let path: Vec2[] | null = null
  let startedAt = 0
  let ticks = 1
  /** 담금을 누른 틱과 그때까지 온 몫 */
  let pressed: { at: number; from: number } | null = null
  let step = ''
  let stepAt = 0
  let shown: RenderView | null = null
  let source: RenderView | null = null

  const begin = (player: PlayerView, bell: Readonly<Vec2>, tick: number, isLate: boolean) => {
    const spot = { x: bell.x + SPOT.x, z: bell.z + SPOT.z }
    const start = { x: player.x, z: player.z }
    const [offX, offZ] = [start.x - bell.x, start.z - bell.z]
    const { front, side } = TURN_IN
    const away = Math.hypot(start.x - spot.x, start.z - spot.z)
    const turn =
      offZ < SPOT.z - 1
        ? [{ x: bell.x + (offX < 0 ? -side.x : side.x), z: bell.z + side.z }]
        : away > 9
          ? [{ x: bell.x + front.x, z: bell.z + front.z }]
          : []
    path = [start, ...turn, spot]
    let long = 0
    for (let i = 1; i < path.length; i++) {
      long += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z)
    }
    ticks = Math.min(Math.max((60 * long) / WALK.speed, WALK.least), WALK.most)
    // 엔딩의 뒤쪽부터 보기 시작했으면 이미 와 있다
    startedAt = isLate ? tick - ticks : tick
    pressed = null
  }

  const progress = (tick: number): number => {
    const own = smooth(clamp01((tick - startedAt) / ticks))
    if (!pressed) return own
    const { at, from } = pressed
    return Math.max(own, from + (1 - from) * smooth(clamp01((tick - at) / HURRY)))
  }

  const poseAt = (tick: number, isThere: boolean): Pose => {
    const since = tick - stepAt
    if (!isThere) return { motion: 'run', motionTick: tick - startedAt, motionTicks: 0 }
    if (step === 'striking') {
      const { raise, hold } = STRIKE
      if (since < raise) return { motion: 'charge', motionTick: since, motionTicks: raise }
      if (since < raise + hold) {
        return { motion: 'heavy', motionTick: since - raise, motionTicks: hold }
      }
    }
    // 메를 금에 꽂은 채 버틴다
    if (step === 'quenching') {
      const arrived = Math.max(pressed && pressed.from < 1 ? HURRY : 0, 0)
      const motionTick = Math.min(Math.max(since - arrived, 0), 14)
      return { motion: 'quench', motionTick, motionTicks: 30 }
    }
    return { motion: 'idle', motionTick: tick, motionTicks: 0 }
  }

  return {
    stand(view) {
      const { ending, player, time } = view
      if (!ending) {
        path = null
        shown = null
        step = ''
        return view
      }
      const { tick } = time
      if (!path) begin(player, ending.bell, tick, ending.step !== 'quench')
      if (ending.step !== step) {
        step = ending.step
        stepAt = tick
        if (step === 'quenching') pressed = { at: tick, from: progress(tick) }
      }
      const route = path ?? []
      const now = progress(tick)
      const spot = alongPath(route, now)
      const before = alongPath(route, progress(tick - 1))
      const isThere = now >= 0.999
      // 다 오면 종을 본다
      const facing = isThere ? Math.atan2(-SPOT.z, -SPOT.x) : spot.facing
      if (!shown || source !== view) {
        source = view
        shown = Object.create(view, { player: { value: Object.create(player) } }) as RenderView
      }
      const { x, z } = spot
      const own = {
        ...{ x, z, px: before.x, pz: before.z, facing, pfacing: facing },
        ...poseAt(tick, isThere),
      }
      for (const [key, value] of Object.entries(own)) {
        Object.defineProperty(shown.player, key, { value, configurable: true })
      }
      return shown
    },
  }
}
