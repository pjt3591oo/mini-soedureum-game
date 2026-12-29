// 굴림바퀴와 모루등이 서는 터를 그 보스의 자리로 꾸민다(04의 9.5절): 땅의 자국과 부서진 조각.
// 여기서 더하는 것은 모두 그림이다. 막는 자리와 규칙은 바꾸지 않고, 보스가 없는 때에도 보인다.
import type { Structure } from '../data/world/structures.ts'
import type { WorldLayout } from '../data/world/worldDef.ts'
import { ANVIL_SHARD, WHEEL_SHARD } from '../data/world/yardShards.ts'
import type { PondKind } from '../render/build/pondMesh.ts'
import type { DeepYardMark } from '../render/build/terrainMap.ts'
import type { PlacedStructure } from '../sim/world/place.ts'

/** 자국이 닿는 반경(m). 터의 빈 땅보다 조금 넓다 */
const REACH = 18
/** 막힌 땅에 놓는 큰 조각의 배율 */
const LARGE = 2.3
/** 이미 선 것과 띄우는 거리(m) */
const APART = 1.6

type Spot = readonly [dx: number, dz: number, facing: number, state: string, isLarge?: true]
interface Dress {
  readonly mark: DeepYardMark['mark']
  readonly kind: PondKind
  readonly size: readonly [number, number, number]
  readonly spots: readonly Spot[]
}

/** 자리는 deepYard.glsl의 자국에 맞췄다. 모루가 떨어진 자리의 테와 바퀴 자국의 가에 조각이 있다 */
const DRESS: Partial<Record<string, Dress>> = {
  'boss.anvilBack': {
    ...{ mark: 'crush', kind: 'anvilShard', size: ANVIL_SHARD },
    spots: [
      ...([
        [3.9, -2.6, 0.5, 'horn'],
        [-3.4, -3.6, 2.2, 'slab'],
        [-4.4, 2.0, 4.1, 'heel'],
        [2.4, 4.7, 5.6, 'slab'],
        [-9.6, 6.9, 1.1, 'horn'],
        [-5.2, 7.2, 3.0, 'slab'],
        [8.8, 4.0, 2.7, 'heel'],
        [5.8, 8.0, 0.2, 'horn'],
      ] as const),
      ...([
        [6.6, -9.6, 3.7, 'slab'],
        [1.2, -10.6, 5.1, 'heel'],
        [-8.6, -6.9, 0.8, 'horn'],
        [0.9, 12.6, 1.9, 'heel'],
        [-13.4, 0.8, 4.6, 'slab'],
        [12.6, -1.6, 1.4, 'slab'],
      ] as const),
      ...([
        [-17.8, -7.0, 0.6, 'heel', true],
        [-11.4, -14.6, 2.0, 'horn', true],
        [15.8, -11.6, 5.3, 'slab', true],
      ] as const),
    ],
  },
  'boss.millWheel': {
    ...{ mark: 'rut', kind: 'wheelShard', size: WHEEL_SHARD },
    spots: [
      ...([
        [-7.9, 9.3, 0.4, 'rim'],
        [-10.2, 5.6, 2.1, 'spoke'],
        [-5.0, 7.7, 5.0, 'spoke'],
        [7.9, -6.6, 3.4, 'rim'],
        [4.4, -3.2, 1.2, 'spoke'],
        [9.0, -2.6, 0.3, 'hub'],
        [-0.6, -9.4, 2.6, 'spoke'],
      ] as const),
      ...([
        [3.3, 8.9, 4.4, 'rim'],
        [12.4, 6.4, 0.9, 'spoke'],
        [-3.8, 0.9, 5.7, 'spoke'],
        [-12.8, -4.0, 1.6, 'rim'],
        [-2.2, 13.2, 3.1, 'hub'],
        [10.6, 1.6, 2.4, 'spoke'],
      ] as const),
      ...([
        [18.4, 10.2, 5.2, 'rim', true],
        [-1.4, 19.8, 0.5, 'spoke', true],
      ] as const),
    ],
  },
}

const dressOf = (boss: string | undefined) => (boss === undefined ? undefined : DRESS[boss])

/** 이야기의 터와 되울림에서만 서는 터 */
const yardsOf = ({ pois, deepYards = [] }: WorldLayout) => [...pois, ...deepYards]

/** 땅의 셰이더에 넘길 자국 */
export const yardMarks = (layout: WorldLayout): DeepYardMark[] =>
  yardsOf(layout).flatMap(({ at, boss }) => {
    const dress = dressOf(boss)
    return dress ? [{ x: at.x, z: at.z, mark: dress.mark, radius: REACH }] : []
  })

/** 터에 흩어진 조각. 배치의 종류가 아니라 render만 아는 모델이라 이름만 구조물에 맞춰 넘긴다 */
export function yardShards(
  layout: WorldLayout,
  heightAt: (x: number, z: number) => number,
  placed: readonly Pick<Structure, 'x' | 'z'>[],
): PlacedStructure[] {
  return yardsOf(layout).flatMap(({ at, boss }) => {
    const dress = dressOf(boss)
    if (!dress) return []
    return dress.spots.flatMap(([dx, dz, facing, state, isLarge]) => {
      const [x, z] = [at.x + dx, at.z + dz]
      if (placed.some((each) => Math.hypot(each.x - x, each.z - z) < APART)) return []
      const [width, height, depth] = dress.size.map((each) => each * (isLarge ? LARGE : 1))
      const kind = dress.kind as Structure['kind']
      return [{ kind, x, z, facing, width, height, depth, state, y: heightAt(x, z) }]
    })
  })
}
