import { expect, test } from 'vitest'
import type { SimEvent } from '../shared/types.ts'
import { createArenaWorld } from '../sim/arena/world.ts'
import { createSim } from '../sim/sim.ts'
import type { PlayerData, SimViewData } from '../sim/view.ts'
import { createBridge, edgeMark, screenEdge } from './bridge.ts'

/** 전투 방의 첫 뷰에서 플레이어의 값만 바꾼다 */
function publish(player: Partial<PlayerData>, events: Partial<SimEvent>[] = [], rest: object = {}) {
  const { view } = createSim({ runSeed: 1, world: createArenaWorld() })
  const bridge = createBridge({ hints: false })
  const base = Object.create(view.player, Object.getOwnPropertyDescriptors(player))
  bridge.publish({ ...view, ...rest, player: base } as SimViewData, events as SimEvent[], 16 / 9)
  return bridge.hud
}

test('화면에 보이는 해상도로 양자화한다', () => {
  const hud = publish({
    health: 40.2,
    heat: 637,
    boil: { state: 'running', left01: 0.5 },
    tempers: [{ kind: 'keen', stage: 2, left01: 0.51 }],
    roll: { charges: 1, max: 2, next01: 0.52 },
    skills: [{ id: 'skill.ringIron', cooldownLeft: 100, cooldownTicks: 360 }],
  })
  expect(hud.health.value).toBe(41)
  expect(hud.heat.value).toBe(63.5)
  expect(hud.boilLeft.value).toBe(3)
  expect(hud.tempers.value).toBe('keen:2:11')
  expect(hud.rollNext.value).toBe(0.5)
  expect(hud.skills[0].left.value).toBe(1.7)
  expect(hud.skills[1].id.value).toBeNull()
})

test.each([
  [{}, false, 'quench'],
  [{}, true, 'execute'],
  [{ boil: { state: 'running', left01: 1 } }, true, 'perfect'],
  [{ quenchTarget: null }, true, 'none'],
  [{ motion: 'quench' }, true, 'none'],
] as const)('F 안내: %j, 처형 %s → %s', (player, executable, kind) => {
  const target = { quenchTarget: { index: 0, gen: 0 } }
  const hud = publish({ ...target, ...player }, [], { enemies: [{ executable }] })
  expect(hud.prompt.value).toBe(kind)
})

test('처치를 세고, 되살아나면 처음부터 센다', () => {
  const died = { type: 'enemyDied' } as const
  expect(publish({}, [died, died]).kills.value).toBe(2)
  expect(publish({}, [died, { type: 'revived' }, died]).kills.value).toBe(1)
})

test('맞은 쪽이 화면의 어느 가장자리인지 알린다. 카메라의 위는 (+x, -z)다', () => {
  // 0은 +x를 보는 방향이다. 화면에서는 오른쪽 위다
  expect(screenEdge(0)).toEqual({ x: 100, y: 0 })
  expect(screenEdge(Math.PI / 4)).toEqual({ x: 100, y: 50 })
  // 공격이 화면 오른쪽에서 왼쪽으로 왔으면 오른쪽 가장자리다
  const hud = publish({}, [{ type: 'playerHurt', facing: Math.PI / 4 - Math.PI }])
  expect(hud.hurt.value).toBe(1)
  expect(hud.hurtFrom.x.value).toBe(100)
})

test('화면 밖의 적만 가장자리에서 가리킨다. 카메라의 위는 (+x, -z)다', () => {
  const wide = 16 / 9
  expect(edgeMark(0, 0, wide)).toBeNull()
  expect(edgeMark(5, 5, wide)).toBeNull()
  // 화면 오른쪽 멀리, 화면 아래 멀리, 카메라보다 뒤
  expect(edgeMark(14, 14, wide)).toEqual({ x: 98, y: 50, angle: 0 })
  expect(edgeMark(-9, 9, wide)).toEqual({ x: 50, y: 96, angle: 90 })
  expect(edgeMark(-40, 40, wide)).toEqual({ x: 50, y: 96, angle: 90 })
  // 세로로 긴 화면에서는 옆이 먼저 끝난다
  expect(edgeMark(5, 5, 9 / 16)?.x).toBe(98)
})

test('가까운 셋까지만 가리키고 죽은 적은 뺀다', () => {
  const { view } = createSim({ runSeed: 1, world: createArenaWorld() })
  const { x, z } = view.player
  const at = (far: number, alive = true) => ({ alive, x: x + far, z: z + far })
  const enemies = [at(30), at(15, false), at(14), at(1), at(-14), at(20)]
  const marks = publish({}, [], { enemies }).offscreen.value.split(',')
  expect(marks).toEqual(['98:50:0', '3:50:180', '98:50:0'])
})

test('월드에서는 20 m 안의 적만 가리킨다', () => {
  const { view } = createSim({ runSeed: 1, world: createArenaWorld() })
  const { x, z } = view.player
  const enemies = [14, 20].map((far) => ({ alive: true, x: x + far, z: z + far }))
  const run = { altar: null }
  expect(publish({}, [], { enemies, run }).offscreen.value).toBe('98:50:0')
})
