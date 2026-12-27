// 찌끼벌과 식은 능선의 공기(04의 9.3절). 벌에는 검은 연기가 낮게 깔리고 능선에는 먼지가 한 방향으로 흐른다.
// 못골의 낮은 안개 판(vfx/atmosphere.ts)을 그대로 쓰고 색과 무늬만 자리에 맞춰 천천히 바꾼다. 유니폼 uLand는 여기서만 쓴다.
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { landShare } from '../build/farLands.ts'
import { yardShare } from '../build/foundryFloor.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { RenderView, RenderWorld } from '../types.ts'

/** 지역을 드나들 때 공기가 바뀌는 시간 상수(초). 빛이 한꺼번에 바뀌지 않게 길게 둔다 */
const SETTLE = 2.2

export interface FarAir {
  update(view: RenderView, alpha: number): void
}

export function createFarAir(
  {
    uLand,
    uYard,
    uFoundry,
    uGreatBell,
  }: Pick<SharedUniforms, 'uLand' | 'uYard' | 'uFoundry' | 'uGreatBell'>,
  { terrain }: Pick<RenderWorld, 'terrain'>,
): FarAir {
  const { slag, ridge, foundry } = terrain ?? {}
  if (foundry) {
    uFoundry.value.set(foundry.yard.x, foundry.yard.z, foundry.yard.radius)
    uGreatBell.value.set(foundry.bell.x, foundry.bell.z)
  }
  let last = Number.NaN
  return {
    update({ player: { x, z }, time }, alpha) {
      if (!slag && !ridge && !foundry) return
      const now = (time.tick + alpha) / TICKS_PER_SEC
      // 처음이거나 시계가 되돌아갔으면 곧바로 맞춘다
      const seconds = now >= last ? now - last : Number.POSITIVE_INFINITY
      last = now
      const step = 1 - Math.exp(-seconds / SETTLE)
      const { value } = uLand
      value.x += ((slag ? landShare(slag, x, z) : 0) - value.x) * step
      value.y += ((ridge ? landShare(ridge, x, z) : 0) - value.y) * step
      uYard.value += ((foundry ? yardShare(foundry, x, z) : 0) - uYard.value) * step
    },
  }
}
