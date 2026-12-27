import { expect, test } from 'vitest'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import type { SimEvent } from '../../shared/types.ts'
import { createContext } from '../context.ts'
import { createSim } from '../sim.ts'
import { createState } from '../state.ts'
import { createSimWorld } from '../world/world.ts'
import { hitPlayer } from './hurt.ts'
import { startMotion } from './motion.ts'

const world = createSimWorld({ def: WORLD_DEF, area: { x: 300, z: 910, size: 70 } })
const blow = { damage: 13, level: 1, facing: 0, ground: false }

function hurtBy(assist: boolean) {
  const events: SimEvent[] = []
  const ctx = createContext(createState(1, world), world, (event) => events.push(event))
  if (assist) ctx.state.player.assist = true
  hitPlayer(ctx, blow)
  return ctx.state.player.healthMax - ctx.state.player.health
}

test('보조를 켜면 받는 피해가 30% 줄고 완벽 회피의 창이 15틱이 된다', () => {
  expect(hurtBy(true)).toBeCloseTo(hurtBy(false) * 0.7, 9)
  for (const [tick, assist, perfect] of [
    [10, false, 0],
    [10, true, 1],
    [15, true, 1],
  ] as const) {
    const events: SimEvent[] = []
    const ctx = createContext(createState(1, world), world, (event) => events.push(event))
    const { player } = ctx.state
    if (assist) player.assist = true
    startMotion(player, 'roll', 20)
    player.motionTick = tick
    hitPlayer(ctx, blow)
    expect(events.filter(({ type }) => type === 'perfectDodge')).toHaveLength(perfect)
  }
})

test('껐다 켜도 끈 회차의 해시는 켠 적 없는 회차와 같다', () => {
  const [plain, toggled] = [createSim({ runSeed: 1, world }), createSim({ runSeed: 1, world })]
  toggled.applyPaused([{ type: 'setAssist', on: true }])
  expect(toggled.hash()).not.toBe(plain.hash())
  toggled.applyPaused([{ type: 'setAssist', on: false }])
  expect(toggled.hash()).toBe(plain.hash())
})
