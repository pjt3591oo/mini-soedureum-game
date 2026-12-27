// 달구는 문(02의 식은 쇠문, 01의 5.1절). 때리면 열이 번지고, 적열 이상에서 강공격을 하면 열린다.
import { HOT_GATE } from '../../data/places.ts'
import { bandAtLeast } from '../../data/player.ts'
import type { HeatBand } from '../../shared/ids.ts'
import type { Shape } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { setGate } from '../world/doors.ts'
import { overlapsShape, shapeReach } from '../world/shapes.ts'
import type { Collider } from '../world/world.ts'
import { requestSave } from './rewards.ts'

export const HEAT_OF: Readonly<Record<HeatBand, 1 | 2 | 3>> = {
  black: 1,
  red: 2,
  yellow: 3,
  white: 3,
}
/** 문을 재는 점의 간격(m) */
const STEP = 0.5

/** 도형이 문짝에 닿는가. 문짝을 따라 놓은 원들로 본다 */
function touches(door: Readonly<Collider>, shape: Shape, x: number, z: number, facing: number) {
  const count = Math.ceil((2 * door.halfX) / STEP)
  for (let i = 0; i <= count; i++) {
    const along = -door.halfX + (2 * door.halfX * i) / count
    const at = {
      x: door.x + along * Math.cos(door.facing),
      z: door.z + along * Math.sin(door.facing),
    }
    if (overlapsShape(shape, x, z, facing, at.x, at.z, door.halfZ)) return true
  }
  return false
}

const near: number[] = []

/**
 * 8단계. 휘두름이 닿은 달구는 문을 때린다. 닿았으면 true다. 열리는지는 이 타격의 열기를 더하기 전의 열색으로 정한다.
 * 문은 처치가 아니고 담글 수도 없다
 */
export function strikeGate(ctx: SimContext, shape: Shape, facing: number, heavy: boolean): boolean {
  const { player, run } = ctx.state
  if (!run) return false
  let struck = false
  // 불줄기는 이보다 멀리 닿는다
  ctx.world.queryColliders(player.x, player.z, Math.max(shapeReach(shape), 6), near)
  for (const index of near) {
    const door = ctx.world.colliders[index]
    const gate = door.gate
    if (gate === null || !Object.hasOwn(run.gateHeat, gate)) continue
    if (!touches(door, shape, player.x, player.z, facing)) continue
    struck = true
    const at = run.gateHeat[gate]
    const heat = HEAT_OF[player.band]
    at.heat = Math.max(at.heat, heat) as 1 | 2 | 3
    at.left = HOT_GATE.coolTicks
    const { x, z } = door
    ctx.emit({ type: 'gateStruck', gate, heat, heavy, facing, x, z })
    if (!heavy || !bandAtLeast(player.band, 'red')) continue
    setGate(ctx, gate, true)
    ctx.emit({ type: 'gateOpened', gate, x, z })
    requestSave(ctx, run, 'gate')
  }
  return struck
}

/** 14단계. 번진 열이 한 단씩 식는다 */
export function coolGates({ state: { run } }: SimContext): void {
  if (!run) return
  for (const each of Object.values(run.gateHeat)) {
    if (each.heat === 0 || --each.left > 0) continue
    each.heat = (each.heat - 1) as 0 | 1 | 2
    each.left = each.heat > 0 ? HOT_GATE.coolTicks : 0
  }
}
