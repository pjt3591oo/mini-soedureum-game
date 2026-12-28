// 발에 눌린 풀(05의 12.6절). 적이 선 자리의 풀을 눕혀 다리와 몸이 묻히지 않게 한다. 떠난 자리는 천천히 일어선다.
// 월드를 32 m 간격으로 접어 한 장에 적는다. 화면은 그보다 좁아 접힌 자리가 함께 보이지 않는다.

/** 한 변의 칸 수와, 한 장이 덮는 폭(m). 셰이더의 짝은 flora.vert의 `trampled`다 */
export const TREAD_SIZE = 64
export const TREAD_SPAN = 32
const CELL = TREAD_SPAN / TREAD_SIZE
/** 몸의 가장자리에서 다 눕는 폭과, 거기서 더 나가 서 있는 데까지의 폭(m) */
const FLAT = 0.45
const EASE = 0.7
/** 다 누운 풀이 일어서는 데 걸리는 시간과, 눕는 데 걸리는 시간(초) */
const RISE = 1.4
const FALL = 0.15

export interface Tread {
  /** 칸마다 0(섬)~255(누움). 텍스처가 이것을 그대로 읽는다 */
  readonly data: Uint8Array<ArrayBuffer>
  /** 이번 프레임에 선 몸. `finish` 앞에 부른다 */
  add(x: number, z: number, radius: number): void
  /** 지난 프레임에서 이번 몸들 쪽으로 옮긴다. `isFirst`면 기다리지 않는다 */
  finish(seconds: number, isFirst: boolean): void
}

export function createTread(): Tread {
  const data = new Uint8Array(TREAD_SIZE * TREAD_SIZE)
  const wanted = new Float32Array(data.length)
  const now = new Float32Array(data.length)
  return {
    data,
    add(x, z, radius) {
      const reach = radius + FLAT + EASE
      for (let j = Math.floor((z - reach) / CELL); j * CELL < z + reach; j++) {
        for (let i = Math.floor((x - reach) / CELL); i * CELL < x + reach; i++) {
          const away = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z)
          const press = Math.min((reach - away) / EASE, 1)
          if (press <= 0) continue
          // 크기가 2의 거듭제곱이라 음수도 바르게 접힌다
          const cell = (j & (TREAD_SIZE - 1)) * TREAD_SIZE + (i & (TREAD_SIZE - 1))
          wanted[cell] = Math.max(wanted[cell], press)
        }
      }
    },
    finish(seconds, isFirst) {
      const [down, up] = isFirst ? [1, 1] : [seconds / FALL, seconds / RISE]
      for (let cell = 0; cell < now.length; cell++) {
        const step = wanted[cell] - now[cell]
        now[cell] += Math.min(Math.max(step, -up), down)
        data[cell] = Math.round(255 * now[cell])
      }
      wanted.fill(0)
    },
  }
}
