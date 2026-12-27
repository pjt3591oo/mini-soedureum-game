// 가라앉은 거리의 규칙(02의 19절): 지도의 이어짐, 드나듦, 두 땅의 무리, 상자와 종과 비문, 쓰러짐, 되울림, 저장, 옛 저장.
import { describe, expect, test } from 'vitest'
import { tierLevels } from '../../src/data/echo.ts'
import { ENEMIES } from '../../src/data/enemies.ts'
import { LEVEL_MAX } from '../../src/data/levels.ts'
import { PACK } from '../../src/data/packs.ts'
import {
  STREET_BELL,
  STREET_GATE,
  STREET_OPENS_AT,
  STREET_PLATE,
  STREET_YARD,
} from '../../src/data/street.ts'
import { STREET_LAYOUT } from '../../src/data/world/streetLayout.ts'
import { STREET_MAP } from '../../src/data/world/streetMap.ts'
import type { EnemyId, PoiId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import { STREET_REGION } from '../../src/shared/street.ts'
import type { Command, Vec2 } from '../../src/shared/types.ts'
import type { SimContext } from '../../src/sim/context.ts'
import { enrich } from '../../src/sim/pond/rewards.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { STREET_CHESTS, STREET_ELITES } from '../../src/sim/save/streetCodec.ts'
import { createState } from '../../src/sim/state.ts'
import { streetLand, streetWorld } from '../../src/sim/street/world.ts'
import { placeBody } from '../../src/sim/world/collide.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, KILL, play, reload, storySave } from './deepPlay.ts'
import { createPondWorld } from './pondWorld.ts'

const world = createPondWorld()
const F: Command = { type: 'use' }

/** 도편수 둘을 꺾고 쐐기 둘을 박은 이야기 */
function openSave(): SaveData {
  const save = storySave()
  save.level = 10
  save.foremen = { beaten: ['boss.cauldronKeeper', 'boss.charMother'], wedgesDriven: 2 }
  save.world.found = [...save.world.found, 'poi.charMotherYard', 'poi.keeperYard'].sort() as PoiId[]
  save.world.done = [...save.world.done, 'poi.charMotherYard', 'poi.keeperYard'].sort() as PoiId[]
  return reload(save)
}
const enter = (save = openSave()) => {
  const game = play(world, save)
  game.step([goTo(STREET_GATE)], 2)
  game.step([{ type: 'enterStreet' }])
  expect(game.run.street).toBeTruthy()
  return game
}
type Game = ReturnType<typeof enter>
const runOf = (game: Game) => {
  const { run } = game.state()
  if (!run) throw new Error('회차가 없다')
  return run
}
const landOf = (game: Game) => {
  const { street } = runOf(game)
  if (!street) throw new Error('거리에 든 적이 없다')
  return street.land
}
const elitePack = () => streetLand().spawns.findIndex(({ members }) => members.some((m) => m.elite))
const savedOf = (game: Game) => {
  const save = game.sim.exportSave()
  if (!save) throw new Error('저장이 없다')
  return reload(save)
}
const countAwake = (game: Game) => game.state().enemies.items.filter(({ alive }) => alive).length
const kinds = (list: readonly { type: string }[]) => list.map(({ type }) => type)
const at = (id: string): Vec2 =>
  [STREET_MAP.bell, STREET_MAP.plate, STREET_MAP.exit, ...STREET_MAP.chests].find(
    (each) => each.id === id,
  ) ?? STREET_MAP.start
/** 곁의 적을 치우고 다가가 F를 쓴다 */
const use = (game: Game, id: string) => {
  const spot = at(id)
  game.step([HEAL, goTo({ x: spot.x, z: spot.z + 1.4 })], 3)
  game.step([KILL], 3)
  game.step([KILL], 200)
  return game.step([F], 2)
}

describe('지도', () => {
  const base = streetWorld()
  /** 여유 거리가 `room` 이상인 칸만 밟아 어귀에서 닿는 칸 */
  const reach = (room: number) => {
    const key = (x: number, z: number) => z * 1024 + x
    const { start } = STREET_MAP
    const seen = new Set([key(Math.floor(start.x), Math.floor(start.z))])
    for (const cell of seen) {
      const [x, z] = [cell % 1024, Math.floor(cell / 1024)]
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (base.walk.clearanceAt(x + i + 0.5, z + j + 0.5) >= room) seen.add(key(x + i, z + j))
      }
    }
    return (spot: Vec2, within = 0) => {
      for (let j = -within; j <= within; j++)
        for (let i = -within; i <= within; i++)
          if (seen.has(key(Math.floor(spot.x) + i, Math.floor(spot.z) + j))) return true
      return false
    }
  }

  test('큰 적도 모든 바닥에 닿고 바닥 밖으로 새지 않는다', () => {
    const large = reach(2)
    const small = reach(1)
    const { floors, chests, bell, plate, exit, yard } = STREET_MAP
    expect(floors.filter((each) => !large(each, 2)).map(({ id }) => id)).toEqual([])
    expect([...chests, bell, plate, exit, yard].filter((each) => !small(each, 2))).toEqual([])
    const onFloor = (x: number, z: number) =>
      floors.some((f) => Math.abs(x - f.x) <= f.halfX && Math.abs(z - f.z) <= f.halfZ)
    const leaks: string[] = []
    for (let z = 400; z < 624; z++)
      for (let x = 380; x < 644; x++)
        if (small({ x, z }) && !onFloor(x + 0.5, z + 0.5)) leaks.push(`${x},${z}`)
    expect(leaks).toEqual([])
  })

  test('무리는 모두 설 자리에 서고, 상자 여덟과 정예 여섯과 비문 하나가 있다', () => {
    const small = reach(1)
    const { spawns } = streetLand()
    /** 벽이 밀어내는 거리. 벽손은 벽에 붙어 선다 */
    const pushed = ({ enemy, x, z }: Vec2 & { enemy: EnemyId }) => {
      const body = { x, z }
      placeBody(base, body, ENEMIES[enemy].radius)
      return distance(body, { x, z })
    }
    const lost = spawns.flatMap(({ pack, members }) =>
      members
        .filter((each) => !small(each, 1) || pushed(each) > 0.1)
        .map(({ enemy }) => `${pack} ${enemy}`),
    )
    expect(lost).toEqual([])
    expect(new Set(spawns.map(({ id }) => id)).size).toBe(spawns.length)
    expect(spawns.map(({ id }) => id).sort((a, b) => a - b)).toEqual([...STREET_ELITES])
    expect(spawns.every(({ members }) => members.length >= 8 && members.length <= 28)).toBe(true)
    expect(spawns.filter(({ members }) => members.some(({ elite }) => elite))).toHaveLength(6)
    expect(STREET_CHESTS).toBe(8)
    const { bell, start, yard } = STREET_MAP
    for (const { members, pack } of spawns)
      for (const each of members) {
        expect(distance(each, bell), pack).toBeGreaterThan(12)
        expect(distance(each, start), pack).toBeGreaterThan(15)
        expect(distance(each, yard), pack).toBeGreaterThan(yard.radius + 4)
      }
    // 떨어진 종에 몸이 겹치지 않게 종 밑의 받침이 막는다
    for (const at of yard.bells) {
      const body = { x: at.x + 0.1, z: at.z + 0.3 }
      placeBody(base, body, 0.4)
      expect(distance(body, at)).toBeGreaterThan(1.3)
    }
    // 싸울 마당에는 매단 종 말고 선 것이 없다
    const inYard = STREET_MAP.props.filter(
      (each) => each.kind !== 'hangingBell' && distance(each, yard) < yard.radius,
    )
    expect(inYard).toEqual([])
    expect(STREET_LAYOUT.pois.map(({ id }) => id)).toContain(STREET_YARD)
  })
})

describe('드나듦', () => {
  test('도편수 둘을 꺾어야 열리고 F로 드나든다', () => {
    const shut = play(world, storySave())
    shut.step([goTo(STREET_GATE)], 2)
    expect(shut.run.streetLog?.open).toBe(false)
    expect(shut.run.use).toBe(null)
    expect(kinds(shut.step([{ type: 'enterStreet' }]))).toContain('commandRejected')

    const game = play(world, openSave())
    expect(STREET_OPENS_AT).toBe(2)
    game.step([goTo(STREET_GATE)], 200)
    expect(game.run.use?.kind).toBe('street')
    const came = game.step([F], 2)
    expect(came).toContainEqual(expect.objectContaining({ type: 'streetEntered', first: true }))
    expect(game.run.street?.map).toBe(STREET_MAP)
    expect(distance(game.player, STREET_MAP.start)).toBeLessThan(1)
    expect(game.player.y).toBe(0)
    game.step([goTo(STREET_MAP.exit)], 200)
    expect(game.run.use?.kind).toBe('streetExit')
    expect(kinds(game.step([F], 2))).toContain('streetLeft')
    expect(game.run.street).toBe(null)
    expect(distance(game.player, STREET_GATE)).toBeLessThan(1)
    expect(game.broken).toEqual([])
  })

  test('있는 동안 골짜기의 무리와 사건과 자취가 쉬고, 돌아오면 그대로다', () => {
    const game = play(world, openSave())
    // 골짜기의 무리 하나를 깨워 몇을 쓰러뜨린다
    const land = game.state().land
    if (!land || !world.land) throw new Error('땅이 없다')
    const near = world.land.spawns.findIndex(
      ({ x, z }: Vec2) => distance({ x, z }, STREET_GATE) < 60,
    )
    const spot = world.land.spawns[near]
    game.step([goTo({ x: spot.x, z: spot.z + 3 })], 4)
    game.step([KILL], 3)
    const died = land.packs.map(({ diedAt }) => diedAt)
    expect(Math.max(...died)).toBeGreaterThan(0)
    const [trail, found] = [[...runOf(game).trail], [...runOf(game).found]]
    game.step([HEAL, { type: 'debug', op: 'street' }])
    expect(land.owners.every(({ pack }) => pack < 0)).toBe(true)
    expect(land.packs.some(({ awake }) => awake)).toBe(false)
    const events = [
      ...game.step([HEAL, goTo(STREET_MAP.bell)], 300),
      ...game.step([{ type: 'debug', op: 'fieldEvent', event: 'event.surge' }], 2),
    ]
    expect(kinds(events)).toContain('commandRejected')
    expect(kinds(events)).not.toContain('fieldEventStarted')
    expect(countAwake(game)).toBeGreaterThan(20)
    expect(land.packs.map(({ diedAt }) => diedAt)).toEqual(died)
    expect(land.packs.some(({ awake }) => awake)).toBe(false)
    expect(game.state().run?.trail).toEqual(trail)
    expect(game.state().run?.found).toEqual(found)
    game.step([HEAL, { type: 'leaveStreet' }])
    const street = game.state().run?.street
    expect(street?.land.owners.every(({ pack }) => pack < 0)).toBe(true)
    expect(street?.land.packs.some(({ awake }) => awake)).toBe(false)
    game.step([HEAL], 30)
    expect(game.broken).toEqual([])
  })

  test('거리의 무리도 때가 되면 다시 차고, 정예는 다시 서지 않는다', () => {
    const game = enter()
    const spawns = streetLand().spawns
    const index = elitePack()
    const spot = spawns[index]
    const living = () => (landOf(game).packs[index].dead === 0 ? 'full' : 'thin')
    game.step([HEAL, goTo(spot)], 3)
    game.step([KILL], 5)
    expect(living()).toBe('thin')
    expect(game.run.streetLog?.elites).toBeGreaterThan(0)
    game.step([HEAL, { type: 'leaveStreet' }], 2)
    game.state().tick += PACK.respawnTicks
    game.step([goTo(STREET_GATE)], 2)
    game.step([{ type: 'debug', op: 'street' }], 5)
    expect(living()).toBe('full')
    game.step([HEAL, goTo(spot)], 3)
    const elites = game
      .state()
      .enemies.items.filter((each) => each.alive && each.elite && distance(each, spot) < 14)
    expect(elites).toEqual([])
    expect(game.broken).toEqual([])
  })
})

describe('안에서 하는 일', () => {
  test('상자, 종, 비문은 거리의 기록에만 남고 되살아나고 옮겨 다니는 자리가 된다', () => {
    const game = enter()
    const run = () => runOf(game)
    const before = { rung: [...(game.state().land?.rung ?? [])], done: [...run().done] }
    expect(kinds(use(game, 'poi.streetChest4'))).toContain('chestOpened')
    expect(kinds(use(game, STREET_PLATE))).toContain('plateRead')
    // 종을 울리기 전에 쓰러지면 계단 앞이다
    game.step([{ type: 'debug', op: 'health', value: 0 }], 2)
    game.menu({ type: 'revive' })
    expect(distance(game.player, STREET_MAP.start)).toBeLessThan(1)
    expect(kinds(use(game, STREET_BELL))).toContain('bellRung')
    expect(game.run.street).toMatchObject({ bell: true, read: true })
    expect(game.run.street?.chests.filter(Boolean)).toHaveLength(1)
    expect(game.state().land?.rung).toEqual(before.rung)
    expect(run().done).toEqual(before.done)
    expect(run().chests).toEqual([])
    expect(run().lastTouched).toBe('poi.sluiceBell')
    game.step([HEAL, goTo(STREET_MAP.start), KILL], 5)
    game.step([{ type: 'debug', op: 'health', value: 0 }], 2)
    game.menu({ type: 'revive' })
    game.step()
    expect(game.run.street).toBeTruthy()
    expect(distance(game.player, STREET_MAP.bell)).toBeLessThan(3)

    // 종 곁은 골짜기의 곁종과 같은 자리이고, 지도로 골짜기와 오간다
    game.step([KILL], 200)
    game.menu({ type: 'travel', bell: 'poi.sluiceBell' } as never)
    game.step()
    expect(game.run.street).toBe(null)
    expect(kinds(game.events)).toContain('streetLeft')
    game.step([KILL], 200)
    game.menu({ type: 'travel', bell: STREET_BELL } as never)
    game.step()
    expect(game.run.street).toBeTruthy()
    expect(distance(game.player, STREET_MAP.bell)).toBeLessThan(3)
    expect(game.broken).toEqual([])
  })

  test('마당에 들면 옛 종지기가 서고, 싸우다 쓰러지면 마당의 어귀에서 일어난다', () => {
    const game = enter()
    const { yard } = STREET_MAP
    game.step([HEAL, goTo({ x: yard.x, z: yard.z + 17 })], 3)
    expect(game.run.street?.ringer).toBe('wait')
    game.step([HEAL, goTo({ x: yard.x, z: yard.z + 9 })], 3)
    expect(game.run.street?.ringer).toBe('fight')
    expect(kinds(game.step([{ type: 'leaveStreet' }]))).toContain('commandRejected')
    game.step([{ type: 'debug', op: 'health', value: 0 }], 2)
    game.menu({ type: 'revive' })
    game.step()
    expect(game.run.street).toBeTruthy()
    expect(game.run.street?.ringer).not.toBe('fight')
    expect(distance(game.player, yard)).toBeGreaterThan(yard.radius)
    game.step([HEAL, goTo({ x: yard.x, z: yard.z + 9 })], 3)
    const fell = game.step([KILL], 3)
    expect(kinds(fell)).toContain('bossSlain')
    expect(game.run.street?.ringer).toBe('down')
    expect(game.state().land?.beaten).toHaveLength(2)
    game.step([HEAL], 60)
    expect(game.run.street?.ringer).toBe('down')
    // 골짜기의 기록에 거리의 이름이 섞이지 않아 저장이 고칠 것 없이 열린다
    expect(savedOf(game)).toMatchObject({ ringerDown: true, foremen: { wedgesDriven: 2 } })
    expect(game.broken).toEqual([])
  })
})

describe('되울림', () => {
  const echoSave = () => reload(withEnding({ ...courtyardSave(), level: LEVEL_MAX, xp: 0 }, 5))
  test('거리 안에서 새로 시작해도 선 자리 그대로 상자와 정예와 무리가 돌아온다', () => {
    const game = enter(echoSave())
    const spot = streetLand().spawns[elitePack()]
    use(game, 'poi.streetChest4')
    game.step([HEAL, goTo(spot)], 3)
    game.step([KILL], 5)
    expect(game.run.streetLog).toMatchObject({ chests: 1 })
    game.step([HEAL, goTo(STREET_MAP.start), KILL], 200)
    game.menu({ type: 'startEcho', tier: 1 })
    game.step([HEAL], 3)
    expect(game.run.echo?.tier).toBe(1)
    expect(game.run.streetLog).toMatchObject({ chests: 0, elites: 0, open: true })
    expect(game.run.street).toBeTruthy()
    const land = landOf(game)
    expect(land.packs.every(({ dead }) => dead === 0)).toBe(true)
    expect(land.tier).toBe(1)
    // 레벨이 그 단계를 따른다
    game.step([HEAL, goTo(spot)], 3)
    expect(
      Math.min(
        ...game
          .state()
          .enemies.items.filter((e) => e.alive)
          .map((e) => e.level),
      ),
    ).toBe(tierLevels(1).common[0])
    game.step([HEAL, { type: 'leaveStreet' }], 3)
    expect(game.broken).toEqual([])
  })
})

describe('저장', () => {
  test('안에서 저장하면 안에서 이어지고, 다시 내보내면 같다', () => {
    const game = enter()
    use(game, 'poi.streetChest4')
    use(game, STREET_BELL)
    const save = savedOf(game)
    expect(save.street).toEqual({
      entered: 1,
      rung: true,
      chests: [3],
      inside: true,
      ...(save.street?.elites && { elites: save.street.elites }),
    })
    const next = play(world, save)
    expect(next.run.street).toMatchObject({ bell: true })
    expect(next.player.y).toBe(0)
    expect(distance(next.player, STREET_MAP.bell)).toBeLessThan(3)
    expect(next.sim.exportSave()?.street).toEqual(save.street)
    next.step([HEAL, { type: 'leaveStreet' }], 3)
    const out = next.sim.exportSave()?.street
    expect(out?.inside).toBe(undefined)
    expect(next.broken).toEqual([])
  })

  test('들어간 적이 없으면 칸이 없고, 틀린 값은 고친다', () => {
    const game = play(world, openSave())
    expect(game.sim.exportSave()).not.toHaveProperty('street')
    expect(createState(7, world, openSave()).run).not.toHaveProperty('street')
    const broken = { ...openSave(), street: { entered: -1, chests: [9, 2, 2], rung: 1 } } as never
    expect(() => reload(broken)).toThrow()
  })

  test('기록을 다시 돌리면 해시가 같다', () => {
    const game = enter()
    game.step([HEAL, goTo(STREET_MAP.bell)], 120)
    game.step([KILL], 60)
    game.step([HEAL, { type: 'leaveStreet' }], 60)
    const result = playReplay(JSON.parse(JSON.stringify(game.exportReplay())), world)
    expect(result.finalHash).toBe(game.sim.hash())
  })
})

test('거리에서는 이름쇠와 벌이 더 자주 나온다', () => {
  const count = (region: 'region.sunkenStreet' | 'region.slagFlat') => {
    const game = play(world, reload(withEnding({ ...courtyardSave(), level: LEVEL_MAX, xp: 0 }, 5)))
    const run = game.state().run
    if (!run) throw new Error('회차가 없다')
    const ctx = {
      ...{ state: game.state(), world, emit: () => {} },
    } as unknown as SimContext
    let found = 0
    for (let i = 0; i < 400; i++)
      found += enrich(ctx, run, 'elite', [], 11, region).filter((e) => e.unique || e.set).length
    return found
  }
  expect(count(STREET_REGION)).toBeGreaterThan(count('region.slagFlat') * 1.4)
})
