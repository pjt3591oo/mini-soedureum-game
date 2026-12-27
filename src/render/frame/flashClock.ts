// 섬광 시계(05의 15.1절). 넓게 밝아지는 순간은 모두 이 시계 하나에서 몫을 받는다: 적중, 방패와 문,
// 스킬의 바람, 담금. 몫이 없으면 저마다의 어두운 판으로 나온다. 단위는 틱이다.

/** 최대 밝기 사이의 가장 짧은 간격. 뾰족메와 쌍메는 한 대 걸러, 넓적메는 때릴 때마다 켜진다 */
const PEAK_GAP = 28
/**
 * 마지막 적중 뒤 이만큼 지나면 꺼지기 시작한다. 휘두름의 사이보다 길다. 싸우는 동안 꺼졌다 켜지기를
 * 되풀이하면 때마다 섬광이 된다
 */
const QUIET_TICKS = 45
const WINDOW = 60
/** 규칙은 셋까지다. 하나는 피격, 끓음, 밀림처럼 시계를 거치지 않는 변화의 몫으로 남긴다 */
const MAX_PEAKS = 2
/** 최대 밝기를 지키는 시간. 그 뒤에는 80%로 남는다 */
const PEAK_TICKS = 5
const HOLD = 0.8
const FADE_TICKS = 45

export interface FlashClock {
  /** 적중을 알린다. 최대 밝기가 허락되면 true */
  hit(tick: number): boolean
  /** 적중이 아닌 넓은 빛(스킬의 바람)이 한 번을 청한다. 남은 몫이 있으면 쓰고 true */
  claim(tick: number): boolean
  /** 미룰 수 없는 빛(담금)이 묻지 않고 한 번을 쓴다. 뒤따르는 빛이 그만큼 덜 켜진다 */
  spend(tick: number): void
  /** 0~1. 설정의 타격 섬광 세기를 곱하기 전이다 */
  level(tick: number): number
}

export function createFlashClock(): FlashClock {
  const peaks: number[] = []
  let lastPeak = Number.NEGATIVE_INFINITY
  let lastFlash = Number.NEGATIVE_INFINITY
  let lastHit = Number.NEGATIVE_INFINITY
  const spend = (tick: number) => {
    lastFlash = tick
    peaks.push(tick)
  }
  const claim = (tick: number) => {
    while (peaks.length > 0 && peaks[0] <= tick - WINDOW) peaks.shift()
    if (tick - lastFlash < PEAK_GAP || peaks.length >= MAX_PEAKS) return false
    spend(tick)
    return true
  }
  return {
    claim,
    spend,
    hit(tick) {
      // 꺼지기 시작한 빛은 허락받은 적중만 다시 켠다. 아니면 거절한 적중이 빛을 되살린다
      if (tick - lastHit < QUIET_TICKS) lastHit = tick
      if (!claim(tick)) return false
      lastPeak = tick
      lastHit = tick
      return true
    },
    level(tick) {
      const quiet = tick - lastHit
      if (quiet >= QUIET_TICKS) {
        return HOLD * Math.max(0, 1 - (quiet - QUIET_TICKS) / FADE_TICKS)
      }
      return tick - lastPeak < PEAK_TICKS ? 1 : HOLD
    },
  }
}
