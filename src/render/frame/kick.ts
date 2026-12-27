// 화면 밀림(04의 13.3절, 05의 15.1절). 떨지 않고 때린 쪽으로 한 번 밀렸다가 돌아온다. 단위는 m와 틱이다.

/**
 * 가장 멀리 밀리는 틱. 여기까지 고르게 나아간다. 한 틱에 크게 밀면 종빛 고리와 바닥의 줄눈이
 * 한꺼번에 자리를 옮겨, 밝아진 것이 없는데도 화면이 번쩍인다
 */
const RISE_TICKS = 8
/** 돌아오는 빠르기 */
const FALL_TICKS = 4
/** 이만큼 지나면 끝난 것으로 본다 */
const LIFE_TICKS = 34
const MAX = 6
/** 여럿이 겹쳐도 이보다 멀리 밀리지 않는다 */
const LIMIT = 0.4

export interface Kick {
  add(tick: number, dirX: number, dirZ: number, distance: number): void
  /** 지금 밀린 양을 `out`(x, z)에 쓴다 */
  offset(now: number, out: { x: number; z: number }): void
}

/** 설정의 화면 흔들림 0~1이다. 함수를 주면 밀 때마다 읽어 바꾼 설정이 바로 듣는다 */
export function createKick(given: number | (() => number)): Kick {
  const kicks = Array.from({ length: MAX }, () => ({ tick: -1e9, x: 0, z: 0 }))
  let next = 0
  return {
    add(tick, dirX, dirZ, distance) {
      const kick = kicks[next]
      const strength = typeof given === 'number' ? given : given()
      next = (next + 1) % MAX
      kick.tick = tick
      kick.x = dirX * distance * strength
      kick.z = dirZ * distance * strength
    },
    offset(now, out) {
      out.x = 0
      out.z = 0
      for (const { tick, x, z } of kicks) {
        const age = now - tick
        if (age <= 0 || age > LIFE_TICKS) continue
        const back = (age - RISE_TICKS) / FALL_TICKS
        const share = back < 0 ? age / RISE_TICKS : (1 + back) * Math.exp(-back)
        out.x += x * share
        out.z += z * share
      }
      const far = Math.hypot(out.x, out.z)
      if (far > LIMIT) {
        out.x *= LIMIT / far
        out.z *= LIMIT / far
      }
    },
  }
}
