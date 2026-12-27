// 천천히 부푸는 빛 둘: 끓는 솥귀의 헛김 폭발(01의 끓음)과 도편수가 2막으로 넘어가는 순간.
// 둘 다 0.3초보다 천천히 켜지고 꺼져 섬광으로 세지 않는다. 섬광 시계도 쓰지 않는다.
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { PointLightRequest, RenderSettings } from '../types.ts'
import type { Particles } from '../vfx/particles.ts'

/** 켜지고 꺼지는 시간(초), 빛의 세기와 반경(m)과 높이(m) */
const SWELL = {
  fizzleBurst: { rise: 0.35, fall: 0.9, intensity: 0.75, radius: 5.5, up: 0.9 },
  bossPhase: { rise: 0.5, fall: 1.6, intensity: 2.2, radius: 8, up: 2.8 },
} as const
/** 장판의 불씨와 같은 칸을 쓰므로 번호가 겹치지 않게 한다 */
const FIRST_LIGHT_ID = -1

export interface Swells {
  start(event: SimEvent, ground: number): void
  lights(now: number, out: PointLightRequest[]): void
}

/** 켜진 뒤 `age`초의 밝기 0~1. 양 끝이 매끄럽다 */
export function swellAt(age: number, rise: number, fall: number): number {
  const t = age < rise ? age / rise : 1 - (age - rise) / fall
  if (t <= 0) return 0
  return t * t * (3 - 2 * t)
}

export function createSwells(particles: Particles, settings: Readonly<RenderSettings>): Swells {
  /** 갈래마다 따로 켠다. 하나가 켜진 동안 다른 하나가 나도 앞의 빛이 끊기거나 자리를 옮기지 않는다 */
  const swells = (['fizzleBurst', 'bossPhase'] as const).map((type, i) => {
    const light: PointLightRequest = {
      id: FIRST_LIGHT_ID - i,
      source: 'ember',
      x: 0,
      y: 0,
      z: 0,
      color: 'red',
      radius: SWELL[type].radius,
      intensity: 0,
    }
    return { type, shape: SWELL[type], light, born: Number.NEGATIVE_INFINITY }
  })
  return {
    start(event, ground) {
      if (event.type !== 'fizzleBurst' && event.type !== 'bossPhase') return
      const { tick, x, z } = event
      for (const swell of swells) {
        if (swell.type !== event.type) continue
        swell.born = tick
        Object.assign(swell.light, { x, y: ground + swell.shape.up, z })
      }
      // 땅을 훑고 나가는 쇳불 줄기. 헛김은 닿은 자리(반경)에서 멎는다
      const reach = event.type === 'fizzleBurst' ? event.radius : 5
      particles.gust({ tick, x, y: ground + 0.45, z }, 0, 360, reach)
    },
    lights(now, out) {
      for (const { shape, light, born } of swells) {
        const level = swellAt((now - born) / TICKS_PER_SEC, shape.rise, shape.fall)
        light.intensity = shape.intensity * level * settings.hitFlash
        if (light.intensity > 0.01) out.push(light)
      }
    },
  }
}
