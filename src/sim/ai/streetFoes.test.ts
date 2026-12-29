// 가라앉은 거리의 적 다섯(02의 9.9절): 예고와 판정, 불씨, 등불과 깨진 등, 끌어당김, 날아가는 몸, 다가들며 빨라지는 보.
import { expect, test } from 'vitest'
import { type ReadyEnemyId, WAKE_TICKS } from '../../data/enemies.ts'
import { FOE_FIELDS, HAND, LAMP, SHEET, STREET_ENEMIES } from '../../data/streetFoes.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { distance } from '../../shared/math.ts'
import type { SimEvent } from '../../shared/types.ts'
import { damageEnemy, takenFactor } from '../combat/damage.ts'
import { createContext } from '../context.ts'
import { createState } from '../state.ts'
import { actPlayer } from '../systems/actPlayer.ts'
import { advanceClocks } from '../systems/advanceClocks.ts'
import { moveAll } from '../systems/moveAll.ts'
import { resolveEnemyHits } from '../systems/resolveEnemyHits.ts'
import { settleDeaths } from '../systems/settleDeaths.ts'
import { thinkEnemies } from '../systems/thinkEnemies.ts'
import { tickFieldsAndStatus } from '../systems/tickFieldsAndStatus.ts'
import { updateFlowField } from '../systems/updateFlowField.ts'
import { updateWorld } from '../systems/updateWorld.ts'
import { createSimWorld } from '../world/world.ts'
import { spawnEnemy } from './spawn.ts'

const world = createSimWorld({ def: WORLD_DEF, area: { x: 290, z: 890, size: 100 } })
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

function stage() {
  const state = createState(3, world)
  let events: SimEvent[] = []
  const ctx = createContext(state, world, (event) => events.push(event))
  const { player } = state
  player.health = 1e9
  return {
    ...{ ctx, state, player },
    foe(id: ReadyEnemyId, dx: number, dz = 0, passive = false) {
      const index = spawnEnemy(ctx, {
        ...{ id, x: player.x + dx, z: player.z + dz, medium: 'water', level: 1 },
        ...{ aware: !passive, passive },
      })
      const enemy = state.enemies.items[index]
      enemy.modeTicks = WAKE_TICKS
      return enemy
    },
    step(): SimEvent[] {
      events = []
      advanceClocks(state)
      ctx.bodies.rebuild()
      updateFlowField(ctx)
      if (state.worldTicks) thinkEnemies(ctx)
      actPlayer(ctx)
      moveAll(ctx)
      if (state.worldTicks) {
        resolveEnemyHits(ctx)
        tickFieldsAndStatus(ctx)
      }
      settleDeaths(ctx)
      updateWorld(ctx)
      return events
    },
  }
}
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Of<T> => each.type === type)
function run(it: ReturnType<typeof stage>, ticks: number): SimEvent[][] {
  return Array.from({ length: ticks }, () => [...it.step()])
}
const hit = (source: 'light' | 'heavy', amount = 0.01) =>
  ({ amount, source, step: 0, critical: false, facing: 0 }) as const

const IDS = Object.keys(STREET_ENEMIES) as (keyof typeof STREET_ENEMIES)[]

test.each(IDS)('%s: 예고를 다 보이고 플레이어를 친다', (id) => {
  const it = stage()
  it.foe(id, 5, 1)
  const ticks = run(it, 600)
  const from = ticks.findIndex((each) => of(each, 'telegraphStarted').length > 0)
  const to = ticks.findIndex((each) => of(each, 'attackStruck').length > 0)
  const [mark] = of(ticks[from] ?? [], 'telegraphStarted')
  expect(to - from).toBeGreaterThanOrEqual(mark.ticks - 1)
  expect(of(ticks.flat(), 'attackStruck').some((each) => each.hit)).toBe(true)
})

test.each(IDS)('%s: 플레이어와 똑같은 자리에 겹쳐 서도 자리가 수로 남는다', (id) => {
  const it = stage()
  const pack = [it.foe(id, 0), it.foe(id, 0), it.foe(id, 0)]
  for (const each of pack) Object.assign(each, { x: it.player.x, z: it.player.z })
  run(it, 200)
  for (const { x, z, facing } of pack) expect(Number.isFinite(x + z + facing)).toBe(true)
})

test('도가니쥐: 달린 자리에 불씨가 남고 상한을 넘지 않는다', () => {
  const it = stage()
  for (let i = 0; i < 12; i++) it.foe('enemy.crucibleRat', 9 + (i % 4) * 0.7, i * 0.6 - 3)
  let most = 0
  for (let i = 0; i < 90; i++) {
    it.step()
    const embers = it.state.foeFields?.items.filter(({ alive }) => alive) ?? []
    most = Math.max(most, embers.length)
  }
  expect(most).toBeGreaterThan(8)
  expect(most).toBeLessThanOrEqual(FOE_FIELDS.ratEmber.most)
})

test('등지기: 등불 안의 적은 덜 다치고, 강공격에 등이 깨지면 쏟아진 불에 함께 탄다', () => {
  const it = stage()
  const bearer = it.foe('enemy.lampBearer', 12, 0, true)
  const near = it.foe('enemy.shambler', 13.4, 0, true)
  const far = it.foe('enemy.shambler', 12 + LAMP.radius + 1, 0, true)
  it.step()
  expect([near.lamplit, far.lamplit, bearer.lamplit]).toEqual([true, undefined, undefined])
  expect(takenFactor(it.player, near) / takenFactor(it.player, far)).toBeCloseTo(LAMP.taken)
  const index = it.state.enemies.items.indexOf(bearer)
  damageEnemy(it.ctx, index, hit('light'))
  expect(bearer.lamp).toBe('lit')
  damageEnemy(it.ctx, index, hit('heavy'))
  expect(bearer.lamp).toBe('broken')
  const { health } = near
  run(it, 60)
  expect(near.lamplit).toBeUndefined()
  expect(near.health).toBeLessThan(health)
  expect(far.health).toBe(far.healthMax)
})

test('벽손: 움켜쥐면 앞까지 끌려오고 내리침이 이어진다', () => {
  const it = stage()
  const hand = it.foe('enemy.wallHand', 5.5)
  const { x, z } = hand
  const marks: string[] = []
  let pulled = Number.POSITIVE_INFINITY
  for (let i = 0; i < 300; i++) {
    marks.push(...of(it.step(), 'telegraphStarted').map(({ attack }) => attack))
    if (marks.includes('attack.handSlam')) pulled = Math.min(pulled, distance(hand, it.player))
  }
  expect(marks.slice(0, 2)).toEqual(['attack.handGrab', 'attack.handSlam'])
  expect(pulled).toBeLessThan(HAND.pullTo + 0.6)
  expect(hand).toMatchObject({ x, z })
})

test('쥐는 크게 맞아 죽으면 날아가고, 박힌 손은 날지 않는다', () => {
  const it = stage()
  for (const id of ['enemy.crucibleRat', 'enemy.wallHand'] as const) {
    const enemy = it.foe(id, 6, 0, true)
    enemy.minor = true
    damageEnemy(it.ctx, it.state.enemies.items.indexOf(enemy), hit('heavy', 1e9))
    const died = of(it.step(), 'enemyDied')
    expect(died).toHaveLength(1)
    expect(died[0].flung).toBe(id === 'enemy.crucibleRat' ? true : undefined)
  }
})

test('그을음보: 멀리서는 느리고 가까우면 빨라져, 제 둘레를 감싼다', () => {
  const it = stage()
  const sheet = it.foe('enemy.sootSheet', 9)
  const { speed } = STREET_ENEMIES['enemy.sootSheet']
  let [slow, fast] = [0, 0]
  for (let i = 0; i < 600; i++) {
    const { x, z } = sheet
    const isNear = distance(sheet, it.player) - sheet.radius <= SHEET.within
    const [struck] = of(it.step(), 'attackStruck')
    const pace = distance(sheet, { x, z }) * 60
    if (isNear) fast = Math.max(fast, pace)
    else slow = Math.max(slow, pace)
    if (!struck) continue
    expect(slow).toBeLessThan(speed * 1.05)
    expect(fast).toBeGreaterThan(speed * SHEET.speed * 0.9)
    expect(struck.hit).toBe(true)
    expect(distance(sheet, struck)).toBeLessThan(0.05)
    return
  }
  throw new Error('감싸지 않았다')
})
