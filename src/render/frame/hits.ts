// 적중이 남기는 빛(05의 15.1절): 타격점 광원과 적의 백색 섬광. 둘은 섬광 시계 하나를 함께 쓴다.
// 시각의 단위는 틱이고 보간한 값을 받는다.
import type { PointLightRequest } from '../types.ts'
import { createFlashClock } from './flashClock.ts'

const LIGHT = { radius: 4, height: 1, intensity: 1.4 }
/** 새 적중으로 미끄러지는 시간. 빨리 옮기면 옮긴 자리가 번쩍인다 */
const SLIDE_TICKS = 14
/** 흰색을 섞는 비율과 가장 센 동안(60 ms) */
const WHITE = { peak: 0.45, hold: 0.06, peakTicks: 3.6 }
/** 시계가 유지하는 밝기. 여기서부터의 비율로 흰색이 꺼진다 */
const HELD_LEVEL = 0.8

export interface Hits {
  /**
   * 적중 하나. `slot`은 맞은 적의 칸이고, 없으면 −1이다.
   * 섬광 시계가 이 틱에 최대 밝기를 허락했으면 true다. 타격 핵도 그때만 켠다
   */
  land(tick: number, x: number, z: number, slot: number, gen: number): boolean
  /** 이 틱에 최대 밝기가 켜졌는가 */
  isBright(tick: number): boolean
  /** 스킬의 바람이 섬광 한 번을 청한다. 같은 틱의 적중이 이미 켰으면 함께 켜진다 */
  claim(tick: number): boolean
  /** 담금은 언제나 한 번을 쓴다. 남은 몫이 있었으면 true다 */
  quench(tick: number): boolean
  /** 몸색에 섞을 흰색 0~0.45 */
  white(slot: number, gen: number, now: number): number
  /** 타격점의 땅 위 1 m에 뜨는 광원. 꺼졌으면 null이다. 같은 객체를 고쳐 돌려준다 */
  light(now: number, heightAt: (x: number, z: number) => number): PointLightRequest | null
}

/** 설정의 타격 섬광 세기 0~1이다. 함수를 주면 그릴 때마다 읽어 바꾼 설정이 바로 듣는다 */
export function createHits(given: number | (() => number)): Hits {
  const strengthOf = typeof given === 'number' ? () => given : given
  const clock = createFlashClock()
  /** 한 틱에 여럿을 맞히면 모두 한 번의 섬광이다 */
  let lastPeak = Number.NEGATIVE_INFINITY
  const marked = new Map<number, { gen: number; peak: number }>()
  const from = { x: 0, z: 0 }
  const to = { x: 0, z: 0, tick: 0 }
  const { radius } = LIGHT
  const lamp: PointLightRequest = {
    id: 0,
    source: 'strike',
    x: 0,
    y: 0,
    z: 0,
    color: 'bell',
    radius,
    intensity: 0,
  }
  const slide = (now: number) => Math.min(Math.max((now - to.tick) / SLIDE_TICKS, 0), 1)
  const claim = (tick: number) => {
    if (lastPeak !== tick && clock.claim(tick)) lastPeak = tick
    return lastPeak === tick
  }
  return {
    isBright: (tick) => lastPeak === tick,
    claim,
    quench(tick) {
      const hasRoom = claim(tick)
      if (!hasRoom) clock.spend(tick)
      return hasRoom
    },
    land(tick, x, z, slot, gen) {
      const wasDark = clock.level(tick) === 0
      // 다 꺼진 뒤의 적중이 예전에 맞은 적까지 다시 밝히지 않게 한다
      if (wasDark) marked.clear()
      const t = slide(tick)
      from.x = wasDark ? x : from.x + (to.x - from.x) * t
      from.z = wasDark ? z : from.z + (to.z - from.z) * t
      to.x = x
      to.z = z
      to.tick = tick
      const isPeak = clock.hit(tick)
      if (isPeak) lastPeak = tick
      const isBright = lastPeak === tick
      if (slot < 0) return isBright
      const before = marked.get(slot)
      const old = before?.gen === gen ? before.peak : Number.NEGATIVE_INFINITY
      marked.set(slot, { gen, peak: isPeak ? tick : old })
      return isBright
    },
    white(slot, gen, now) {
      const mark = marked.get(slot)
      if (mark?.gen !== gen) return 0
      const share = now - mark.peak < WHITE.peakTicks ? WHITE.peak : WHITE.hold
      return share * Math.min(clock.level(now) / HELD_LEVEL, 1) * strengthOf()
    },
    light(now, heightAt) {
      lamp.intensity = LIGHT.intensity * clock.level(now) * strengthOf()
      if (lamp.intensity === 0) return null
      const t = slide(now)
      lamp.x = from.x + (to.x - from.x) * t
      lamp.z = from.z + (to.z - from.z) * t
      lamp.y = heightAt(lamp.x, lamp.z) + LIGHT.height
      return lamp
    },
  }
}
