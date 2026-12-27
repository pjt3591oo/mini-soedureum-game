// 담금 고리의 자리와 밝기. 표적이 바뀌면 고리가 건너뛰는 대신 앞의 것이 사라지고 새것이 떠오른다.
import type { EnemyView } from '../../sim/view.ts'

/**
 * 둘레를 다 긋기까지, 그리고 거두기까지(초). 한 틱에 옮기면 새 자리의 선 전체가 그 틱에 밝아져,
 * 곁에서 난 타격의 빛에 넓이를 보탠다(01의 17.6절 섬광 규칙). 앞 표적의 고리는 오래 남으면 헷갈리므로 빨리 거둔다
 */
const DRAW_SECONDS = 0.4
const FADE_SECONDS = 0.15
/** 담금이 쓴 고리가 사라지는 시간(초). 폭발의 불빛 고리가 그 자리를 넘겨받는다 */
const SPENT_SECONDS = 0.05
/** 때릴 때마다 뛰는 폭발 반경을 따라가는 시간 상수(초). 종메 빛의 반경과 같다 */
const RADIUS_SECONDS = 0.12

export interface QuenchRing {
  x: number
  z: number
  radius: number
  /** 둘레를 그은 정도 0~1 */
  level: number
}
interface Kept extends QuenchRing {
  index: number
  gen: number
  /** 이미 담갔다 */
  isSpent: boolean
}
interface Target {
  readonly index: number
  readonly gen: number
}
type Body = Pick<EnemyView, 'alive' | 'gen' | 'px' | 'pz' | 'x' | 'z'>

export interface QuenchRings {
  /** 그릴 고리들. 지금 표적의 것이 맨 앞이다. `snap`이면 기다림 없이 다 밝힌다 */
  update(
    target: Target | null,
    enemies: readonly Body[],
    radius: number,
    t: number,
    seconds: number,
    snap: boolean,
  ): readonly QuenchRing[]
  /** 담갔다. 떠 있는 고리를 모두 곧바로 거둔다. 다시 겨누면 새로 떠오른다 */
  spend(): void
}

export function createQuenchRings(): QuenchRings {
  let rings: Kept[] = []
  return {
    update(target, enemies, radius, t, seconds, snap) {
      const isTarget = (each: Target) => each.index === target?.index && each.gen === target.gen
      if (snap) rings = []
      const body = target && enemies[target.index]
      const isAlive = body?.alive === true && body.gen === target?.gen
      if (target && isAlive && !rings.some(isTarget)) {
        const { index, gen } = target
        rings.unshift({
          index,
          gen,
          x: body.x,
          z: body.z,
          radius,
          level: snap ? 1 : 0,
          isSpent: false,
        })
      }
      const rate = 1 - Math.exp(-seconds / RADIUS_SECONDS)
      for (const ring of rings) {
        const isOn = isAlive && isTarget(ring) && !ring.isSpent
        const fade = ring.isSpent ? SPENT_SECONDS : FADE_SECONDS
        const step = isOn ? seconds / DRAW_SECONDS : -seconds / fade
        ring.level = Math.min(Math.max(ring.level + step, 0), 1)
        const { [ring.index]: enemy } = enemies
        // 쓰러진 적의 고리는 그 자리에서 사라진다
        if (enemy?.alive && enemy.gen === ring.gen) {
          ring.x = enemy.px + (enemy.x - enemy.px) * t
          ring.z = enemy.pz + (enemy.z - enemy.pz) * t
        }
        if (isOn) ring.radius += (radius - ring.radius) * rate
      }
      rings = rings.filter((ring) => ring.level > 0 || (isAlive && isTarget(ring) && !ring.isSpent))
      rings.sort((a, b) => Number(isTarget(b)) - Number(isTarget(a)))
      return rings
    },
    spend() {
      for (const ring of rings) ring.isSpent = true
    },
  }
}
