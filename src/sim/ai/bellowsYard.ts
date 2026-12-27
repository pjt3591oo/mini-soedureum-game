// 큰풀무의 터를 읽는 규칙(02의 10.3절): 주둥이, 바람 그늘, 모루. 바람의 순환은 ai/greatBellows.ts가 돌린다.
import { bossAttackOf } from '../../data/bosses.ts'
import { GREAT_BELLOWS } from '../../data/greatBellows.ts'
import { HOT_GATE } from '../../data/places.ts'
import type { WorldLayout } from '../../data/world/worldDef.ts'
import type { Shape, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { HEAT_OF } from '../pond/gates.ts'
import type { SimState } from '../state.ts'
import { overlapsShape } from '../world/shapes.ts'
import type { BellowsState } from './foremanState.ts'

/** 배치에 놓인 모루의 자리 */
export const anvilsOf = (layout: WorldLayout | undefined): Vec2[] =>
  (layout?.heatables ?? []).filter(({ kind }) => kind === 'bellowsAnvil').map(({ at }) => at)

/** 큰풀무가 터에 서 있으면 그 순환이다 */
export const bellowsOf = ({ boss }: SimState): BellowsState | undefined => boss?.bellows

/** 찬바람과 돌풍이 나오는 자리 */
export function nozzleOf({ x, z, facing }: Readonly<Vec2 & { facing: number }>): Vec2 {
  const { nozzle } = GREAT_BELLOWS
  return { x: x + nozzle * Math.cos(facing), z: z + nozzle * Math.sin(facing) }
}

/** 이 적이 주름을 펴 몸통을 가린 큰풀무인가. 가린 동안은 때려도 막히고 담글 수 없다 */
export function isCovered({ state }: SimContext, index: number): boolean {
  return bellowsOf(state)?.stage === 'blow' && state.boss?.target.index === index
}

/** 부는 찬바람이 이 자리에 닿는가. 모루 뒤의 그늘은 막아 준다 */
export function blownAt({ state, world }: SimContext, { x, z }: Readonly<Vec2>): boolean {
  const { boss } = state
  const bellows = bellowsOf(state)
  const body = boss && state.enemies.get(boss.target)
  if (!body || bellows?.stage !== 'blow') return false
  const { facing } = bellows
  const from = nozzleOf(body)
  const { shape } = bossAttackOf('attack.coldBlast')
  if (!shape || !overlapsShape(shape, from.x, from.z, facing, x, z, 0)) return false
  const { lee } = GREAT_BELLOWS
  return !anvilsOf(world.land?.layout).some((at) => overlapsShape(lee, at.x, at.z, facing, x, z, 0))
}

/** 8단계. 휘두름이 닿은 모루를 달군다. 닿았으면 true다. 처치도 담금의 대상도 아니다. 꺾은 뒤의 모루는 장식이다 */
export function strikeAnvils(
  { state, world, emit }: SimContext,
  shape: Shape,
  facing: number,
  heavy: boolean,
): boolean {
  const bellows = bellowsOf(state)
  if (!bellows || !world.land) return false
  const { player } = state
  let struck = false
  anvilsOf(world.land.layout).forEach((at, index) => {
    const { anvilRadius } = GREAT_BELLOWS
    if (!overlapsShape(shape, player.x, player.z, facing, at.x, at.z, anvilRadius)) return
    struck = true
    const anvil = bellows.anvils[index]
    const heat = HEAT_OF[player.band]
    anvil.heat = Math.max(anvil.heat, heat) as 1 | 2 | 3
    anvil.left = HOT_GATE.coolTicks
    emit({ type: 'anvilStruck', index, heat, heavy, facing, ...at })
  })
  return struck
}

/** 12단계. 번진 열이 한 단씩 식는다 */
export function coolAnvils({ anvils }: BellowsState): void {
  for (const each of anvils) {
    if (each.heat === 0 || --each.left > 0) continue
    each.heat = (each.heat - 1) as 0 | 1 | 2
    each.left = each.heat > 0 ? HOT_GATE.coolTicks : 0
  }
}

/** 돌풍 하나가 판정됐다. 잇달아 맞으면 다음 돌풍까지의 틈을 늘린다. 다시 맞을 때마다 또 쉬고, 비키면 처음부터 센다 */
export function countGust(bellows: BellowsState, hit: boolean): void {
  if (!hit) {
    delete bellows.gusts
    return
  }
  const { streak, rests } = GREAT_BELLOWS.gustMercy
  const taken = (bellows.gusts?.streak ?? 0) + 1
  bellows.gusts = { streak: taken, rests: taken >= streak ? rests : 0 }
}
