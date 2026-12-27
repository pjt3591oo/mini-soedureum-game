// 담그러 달려드는 동안 종메 빛을 조금 숨죽인다. 달려들며 밝아지는 바닥이 담금의 빛과 따로 번쩍이지 않고,
// 뒤따르는 담금이 더 밝게 읽힌다(05의 15.1절).

/** 숨죽인 동안의 세기 */
const DEPTH = 0.8
/** 어두워지고 돌아오는 시간 상수(초) */
const SECONDS = { fall: 0.1, rise: 0.4 }

export interface Hush {
  /** 종메 빛의 세기에 곱한다. 0.8~1 */
  readonly level: number
  /** `snap`이면 기다림 없이 제 밝기로 둔다. 멈춘 룩 장면이 어두워지지 않는다 */
  update(isPlunging: boolean, seconds: number, snap: boolean): void
}

export function createHush(): Hush {
  let level = 1
  return {
    get level() {
      return level
    },
    update(isPlunging, seconds, snap) {
      if (snap) {
        level = 1
        return
      }
      const goal = isPlunging ? DEPTH : 1
      level += (goal - level) * (1 - Math.exp(-seconds / SECONDS[isPlunging ? 'fall' : 'rise']))
    },
  }
}
