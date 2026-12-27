// 되울림 말뚝의 점광(02의 11절). 말뚝의 몸은 actors가, 울리는 둘레는 skillMarks.ts가 그린다.
import { STAKE } from '../../data/learnedSkills.ts'
import type { PointLightRequest, RenderView } from '../types.ts'

/** 켜지고 꺼지는 데 걸리는 틱 */
const FADE_TICKS = 24
/** 빛의 높이(m)와 E0의 배수. 달구지 않은 말뚝은 어둡고 좁다 */
const LIGHT = { y: 0.8, plain: 0.6, plainRadius: 3, heated: 1.2 } as const
const LIGHT_ID = 910_001

export interface StakeFx {
  update(view: RenderView, alpha: number): void
  lights(out: PointLightRequest[]): void
}

export function createStakeFx(heightAt: (x: number, z: number) => number): StakeFx {
  /** 마지막으로 선 말뚝. 꺼지는 동안에도 켠다 */
  let at: { x: number; z: number; heated: boolean } | null = null
  let share = 0
  let last: number | null = null
  return {
    update({ player: { stake }, time }, alpha) {
      const now = time.tick + alpha
      const step = last === null ? 0 : Math.max(now - last, 0) / FADE_TICKS
      last = now
      if (stake) {
        const { x, z, heated } = stake
        // 다른 자리에 다시 박았으면 처음부터 켠다
        if (at && (at.x !== x || at.z !== z)) share = 0
        at = { x, z, heated }
      }
      share = Math.min(Math.max(share + (stake ? step : -step), 0), 1)
      if (share === 0 && !stake) at = null
    },
    lights(out) {
      if (!at || share === 0) return
      const { x, z, heated } = at
      const radius = heated ? STAKE.light : LIGHT.plainRadius
      const intensity = (heated ? LIGHT.heated : LIGHT.plain) * share
      const y = heightAt(x, z) + LIGHT.y
      out.push({ id: LIGHT_ID, source: 'echoStake', x, y, z, color: 'red', radius, intensity })
    },
  }
}
