// 도전 굴의 규칙(02의 8.5절): 땅이 이어지는가, 한 판의 처음과 끝, 쓰러짐, 저장, 재생. 싸움은 적의 생명을 없애 줄인다.
import { describe, expect, test } from 'vitest'
import { isDeepBoss } from '../../src/data/bosses.ts'
import { DELVE_CLASH, DELVE_GATES, frontOf } from '../../src/data/delve.ts'
import { tierLevels } from '../../src/data/echo.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { DELVE_HARD_IDS, DELVE_HELP_IDS, type DelveEnd } from '../../src/shared/delve.ts'
import { hash } from '../../src/shared/hash.ts'
import { distance } from '../../src/shared/math.ts'
import type { StageId } from '../../src/shared/stages.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { buildDelveMap, insideRoom } from '../../src/sim/delve/map.ts'
import { eliteCount, rosterOf, starOf, waveCount, waveSize } from '../../src/sim/delve/rooms.ts'
import type { DelveState } from '../../src/sim/delve/state.ts'
import { delveWorldOf } from '../../src/sim/delve/world.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { courtyardSave } from '../bots/courtyardSave.ts'
import { goTo, HEAL, KILL, type Play, play, reload, storySave } from './deepPlay.ts'
import { endedAt, worldOf } from './stageSaves.ts'

const world = worldOf('stage.pond')

const stateFor = (seed: number, end: DelveEnd = 'elites', more: Partial<DelveState> = {}) => {
  const delve: DelveState = {
    ...{ gate: 'delve.village', seed, depth: 0, level: 6, end, room: 0, rooms: [], doors: [] },
    pick: { hard: 'hard.sparkers', help: 'help.moreOrbs', bonus: 'bonus.gear' },
    ...{ wave: 0, total: 0, ticks: 0, parTicks: 0, won: false, chests: [], lineIn: 0, flask: 3 },
    ...{ from: { kills: 0, items: 0, scrap: 0 }, named: [] },
    ...more,
  }
  const map = buildDelveMap(seed, end)
  delve.rooms = map.rooms.map(() => 'open')
  delve.doors = map.doors.map(() => true)
  return { delve, map }
}

describe('굴의 땅', () => {
  test('방이 겹치지 않고, 여섯에서 일곱 방이 문을 지나 끝까지 걸어서 이어진다', () => {
    const shapes = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const { delve, map } = stateFor(hash(i, 'delve.test'), i % 2 ? 'elites' : 'boss.millWheel')
      shapes.add(map.rooms.map(({ piece }) => piece).join())
      expect(map.rooms.length).toBeGreaterThanOrEqual(6)
      expect(map.rooms.length).toBeLessThanOrEqual(7)
      map.rooms.forEach((a, k) => {
        for (const b of map.rooms.slice(k + 1)) {
          const apart =
            Math.abs(a.x - b.x) >= a.floor.halfX + b.floor.halfX ||
            Math.abs(a.z - b.z) >= a.floor.halfZ + b.floor.halfZ
          expect(apart, `${i}: ${a.piece}과 ${b.piece}`).toBe(true)
        }
      })
      expect(insideRoom(map.rooms[0], map.start)).toBeGreaterThan(0)
      expect(reach(delveWorldOf(delve), map.start, map.rooms[map.rooms.length - 1])).toBe(true)
      // 적의 길 찾기도 열린 문을 지난다. 한 칸씩 여유 거리만 보고 번져 간다
      expect(reach(delveWorldOf(delve), map.start, map.rooms[map.rooms.length - 1], true)).toBe(
        true,
      )
      delve.doors = map.doors.map(() => false)
      expect(reach(delveWorldOf(delve), map.start, map.rooms[1])).toBe(false)
    }
    expect(shapes.size).toBeGreaterThan(20)
  })

  test('방마다 주인공이 다르고, 그 방에 그 적이 가장 많다', () => {
    let led = 0
    for (let seed = 1; seed <= 20; seed++) {
      const { delve } = stateFor(seed)
      const rooms = delve.rooms.slice(0, -1).map((_, room) => room)
      const stars = rooms.map((room) => starOf(delve, room).star)
      // 첫 방의 주인공은 입구가 있는 지역의 것이다
      const home = DELVE_GATES.find(({ id }) => id === delve.gate)?.region
      expect(starOf(delve, 0).home).toBe(home)
      expect(new Set(stars).size).toBe(stars.length)
      for (const room of rooms) {
        const foes = [...rosterOf(delve, room, 0), ...rosterOf(delve, room, 1)]
        const countOf = (id: string) => foes.filter((each) => each === id).length
        const most = Math.max(...foes.map(countOf))
        led += Number(countOf(stars[room]) === most) / rooms.length
      }
    }
    // 가끔은 곁들이가 앞선다
    expect(led / 20).toBeGreaterThan(0.85)
  })

  test('무리는 시드로만 정해지고, 뒤의 방이 더 많고, 조건이 수를 바꾼다', () => {
    const { delve } = stateFor(99)
    expect(rosterOf(delve, 2, 0)).toEqual(rosterOf(delve, 2, 0))
    expect(waveSize(delve, 4, 0)).toBeGreaterThan(waveSize(delve, 0, 0))
    const big = { ...delve, pick: { ...delve.pick, hard: 'hard.bigPacks' as const } }
    expect(waveSize(big, 1, 0)).toBeGreaterThan(waveSize(delve, 1, 0))
    const elite = { ...delve, pick: { ...delve.pick, hard: 'hard.moreElites' as const } }
    const last = delve.rooms.length - 1
    expect(eliteCount(delve, last)).toBe(3)
    expect(eliteCount(elite, last)).toBe(6)
    for (let room = 0; room < delve.rooms.length; room++) {
      for (let wave = 0; wave < waveCount(delve, room); wave++) {
        expect(rosterOf(delve, room, wave)).toHaveLength(waveSize(delve, room, wave))
      }
    }
  })
})

/** 1 m 걸음으로 번져 가서 닿는가 */
function reach(at: SimWorld, from: Vec2, to: Vec2, asFoe = false): boolean {
  const start = { x: Math.floor(from.x) + 0.5, z: Math.floor(from.z) + 0.5 }
  const seen = new Set([`${start.x},${start.z}`])
  const list = [start]
  for (const here of list) {
    const { x, z } = here
    if (distance(here, to) < 3) return true
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const key = `${x + dx},${z + dz}`
      if (seen.has(key)) continue
      if (asFoe ? at.walk.clearanceAt(x + dx, z + dz) < 1 : !canGo(at, x, z, dx, dz, 0.4)) continue
      seen.add(key)
      list.push({ x: x + dx, z: z + dz })
    }
  }
  return false
}

const MOUTH = frontOf(DELVE_GATES[0])

/** 방 하나를 디버그 명령으로 치운다 */
function clear({ run, step }: Play, room: number): void {
  const place = run.delve?.map.rooms[room]
  if (!place) throw new Error('방이 없다')
  step([goTo({ x: place.x, z: place.z + 1 })], 2)
  for (let i = 0; i < 60 && run.delve?.rooms[room] !== 'done'; i++) step([HEAL, KILL], 12)
  expect(run.delve?.rooms[room]).toBe('done')
}

function enter({ step, menu }: Play, pick = 0): void {
  step([goTo(MOUTH)], 2)
  menu({ type: 'enterDelve', pick, depth: 0 })
  step()
}
const typesOf = ({ events }: Play) => events.map(({ type }) => type)

describe('굴 한 판', () => {
  test('들고, 방을 치우고, 상자를 열고, 입구로 나온다. 다시 틀어도 같다', () => {
    const played = play(world, storySave())
    const { run, step, sim, player } = played
    step([goTo(MOUTH)], 2)
    expect(run.use?.kind).toBe('delve')
    step([{ type: 'use' }])
    expect(typesOf(played)).toContain('delveOpened')
    expect(run.delveOffer).toMatchObject({ gate: 'delve.village', most: 0, lock: null })
    expect(run.delveOffer?.picks).toHaveLength(3)
    enter(played)
    expect(typesOf(played)).toContain('delveEntered')
    const total = run.delve?.rooms.length ?? 0
    expect(total).toBeGreaterThanOrEqual(6)
    // 첫 방의 무리는 들어설 때 이미 서 있다
    expect(run.delve?.left).toBeGreaterThan(20)
    const gear = run.bag.filter(Boolean).length
    for (let room = 0; room < total; room++) clear(played, room)
    expect(typesOf(played).filter((type) => type === 'delveRoomCleared')).toHaveLength(total)
    expect(typesOf(played)).toContain('delveWon')
    expect(run.delve?.chests).toHaveLength(2)
    for (const { x, z } of run.delve?.chests ?? []) {
      step([goTo({ x, z: z + 1.3 })], 2)
      expect(run.use?.kind).toBe('delveChest')
      step([{ type: 'use' }], 3)
    }
    expect(typesOf(played).filter((type) => type === 'delveChestOpened')).toHaveLength(2)
    expect(run.bag.filter(Boolean).length).toBeGreaterThan(gear)
    const [, out] = run.delve?.exits ?? []
    step([goTo({ x: out.x, z: out.z + 1 })], 2)
    expect(run.use?.kind).toBe('delveExit')
    step([{ type: 'use' }], 2)
    const left = played.events.find((event) => event.type === 'delveLeft')
    expect(left?.result).toMatchObject({ outcome: 'won', fast: true, cleared: total })
    expect(run.delve).toBeNull()
    expect(distance(player, DELVE_GATES[0])).toBeLessThan(8)
    step([], 120)
    expect(played.broken).toEqual([])
    const again = playReplay(JSON.parse(JSON.stringify(played.exportReplay())), world)
    expect(again.finalHash).toBe(sim.hash())
  })

  test('못골을 깨기 전에는 닫혀 있다', () => {
    const save = storySave()
    save.stage = { now: 'stage.pond', cleared: [], away: {} }
    const played = play(world, save)
    enter(played)
    expect(played.run.delveOffer?.lock).toBe('shut')
    expect(played.run.delve).toBeNull()
  })

  test('쓰러지면 입구에서 일어나고 판이 끝난다', () => {
    const played = play(world, storySave())
    const { step, run, player, events } = played
    enter(played)
    clear(played, 0)
    step([{ type: 'debug', op: 'health', value: 0 }], 200)
    step([{ type: 'revive' }], 3)
    const left = events.find((event) => event.type === 'delveLeft')
    expect(left?.result).toMatchObject({ outcome: 'fell', cleared: 1 })
    expect(run.delve).toBeNull()
    expect(player.health).toBeGreaterThan(0)
    expect(distance(player, DELVE_GATES[0])).toBeLessThan(8)
    expect(played.broken).toEqual([])
  })

  test('굴 안에서 저장하면 입구 앞에서 다시 열리고, 들어간 횟수가 남아 카드가 바뀐다', () => {
    const played = play(world, storySave())
    played.step([goTo(MOUTH)], 2)
    const first = played.run.delveOffer?.picks
    enter(played)
    const save = reload(played.sim.exportSave())
    expect(save.delve).toEqual({ entered: 1, won: 0, at: 'delve.village' })
    const again = play(world, save)
    expect(distance(again.player, DELVE_GATES[0])).toBeLessThan(8)
    expect(again.run.delve).toBeNull()
    expect(again.run.delveOffer?.entered).toBe(1)
    expect(again.run.delveOffer?.picks).not.toEqual(first)
    // 입구를 떠난 뒤의 저장은 종 앞에서 연다
    expect(again.sim.exportSave().delve?.at).toBe('delve.village')
    again.step([goTo({ x: 374, z: 883 })], 2)
    expect(again.sim.exportSave().delve).toEqual({ entered: 1, won: 0 })
  })

  test('끝 방의 보스도 꺾으면 이긴다', () => {
    const seen = new Set<string>()
    for (let k = 0; k < 3; k++) {
      const played = play(world, { ...storySave(), delve: { entered: k, won: 0 } })
      enter(played, k)
      const { run } = played
      seen.add(run.delve?.end ?? '')
      const total = run.delve?.rooms.length ?? 0
      for (let room = 0; room < total; room++) clear(played, room)
      expect(run.delve?.won).toBe(true)
      played.menu({ type: 'leaveDelve' })
      played.step([], 5)
      expect(played.broken).toEqual([])
    }
    expect(seen.size).toBe(3)
  })
})

test('서로 지우는 짝은 있는 조건뿐이다', () => {
  for (const [hard, help] of DELVE_CLASH) {
    expect(DELVE_HARD_IDS).toContain(hard)
    expect(DELVE_HELP_IDS).toContain(help)
  }
})

describe('들판의 새 보스', () => {
  const ended = withEnding({ ...courtyardSave(), level: 12, xp: 0 }, 5)
  const enterEcho = (tier: number, stage: StageId) => {
    const echo = { ...{ tier, open: tier, beaten: [], sites: [], named: [] }, ticks: 0, kills: 0 }
    return play(worldOf(stage), endedAt({ ...ended, echo }, stage))
  }
  const yardOf = (stage: StageId) => {
    const { pois, deepYards = [] } = STAGE_MAPS[stage].layout
    const yard = [...pois, ...deepYards].find(({ boss }) => boss && isDeepBoss(boss))
    if (!yard?.boss) throw new Error(stage)
    return { at: yard.at, boss: yard.boss }
  }
  const slay = (played: Play, stage: StageId) => {
    const { at, boss } = yardOf(stage)
    const { step, sim, events } = played
    step([goTo({ x: at.x + 6, z: at.z })], 5)
    expect(sim.view.boss?.id).toBe(boss)
    for (let i = 0; i < 20 && sim.view.boss; i++) step([HEAL, KILL], 10)
    expect(events.find((event) => event.type === 'bossSlain')?.boss).toBe(boss)
    step([HEAL], 30)
    expect(sim.view.boss).toBeNull()
    expect(reload(sim.exportSave()).echo?.beaten).toEqual([boss])
    expect(played.broken).toEqual([])
  }

  test('찌끼벌의 모루등은 1단계에는 서지 않고, 2단계부터 서고, 꺾으면 이번 단계에는 다시 서지 않는다', () => {
    const first = enterEcho(1, 'stage.slagFlat')
    first.step([goTo(yardOf('stage.slagFlat').at)], 5)
    expect(first.sim.view.boss).toBeNull()
    slay(enterEcho(2, 'stage.slagFlat'), 'stage.slagFlat')
  })

  test('못골의 끝 보스인 굴림바퀴는 1단계부터 서고, 꺾으면 이번 단계에는 다시 서지 않는다', () => {
    slay(enterEcho(1, 'stage.pond'), 'stage.pond')
  })

  test('되울림에서는 이어 온 단계 이하의 깊이를 고르고, 상자가 그 단계를 따른다', () => {
    const played = enterEcho(3, 'stage.pond')
    const { step, run, menu } = played
    step([goTo(MOUTH)], 2)
    expect(run.delveOffer?.most).toBe(3)
    menu({ type: 'enterDelve', pick: 0, depth: 0 })
    menu({ type: 'enterDelve', pick: 0, depth: 4 })
    expect(run.delve).toBeNull()
    menu({ type: 'enterDelve', pick: 0, depth: 2 })
    expect(run.delve).toMatchObject({ depth: 2, level: tierLevels(2).common[0] })
    step([], 5)
    expect(played.broken).toEqual([])
  })
})
