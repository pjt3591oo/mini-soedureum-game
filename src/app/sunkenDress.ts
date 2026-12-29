// 가라앉은 거리의 윗동네에서 늘 켜진 불(04의 9.6절). 거리 등, 불 켜진 창, 옛 가게의 화덕이다. 모두 구운 빛이다.
import type { Structure } from '../data/world/structures.ts'
import type { WorldLayout } from '../data/world/worldDef.ts'
import type { FixedLight } from '../render/build/bake.ts'
import type { PlacedStructure } from '../sim/world/place.ts'

export const isSunken = ({ regions }: WorldLayout): boolean =>
  regions.some(({ id }) => id === 'region.sunkenStreet')

/** 바닥에서 잰 높이, 닿는 반경, 제 몸에 가리지 않게 앞으로 내놓은 거리(m) */
const GLOWS: Partial<
  Record<Structure['kind'], { state?: string; height: number; radius: number; front: number }>
> = {
  streetLamp: { state: 'lit', height: 3, radius: 7, front: 0 },
  houseFront: { state: 'lit', height: 2.2, radius: 5, front: 1.4 },
  shopFront: { height: 2.4, radius: 6, front: 1.7 },
}

export const sunkenGlows = (
  layout: WorldLayout,
  structures: readonly PlacedStructure[],
): FixedLight[] =>
  isSunken(layout)
    ? structures.flatMap(({ kind, state, x, y, z, facing }) => {
        const glow = GLOWS[kind]
        if (!glow || (glow.state && glow.state !== state)) return []
        const { height, radius, front } = glow
        return [
          {
            ...{ x: x - front * Math.sin(facing), z: z + front * Math.cos(facing) },
            ...{ y: y + height, radius },
          },
        ]
      })
    : []
