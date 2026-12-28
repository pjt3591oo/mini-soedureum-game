// 방의 무리(02의 8.5절). 무엇이 어디에 설지는 굴의 시드로 정하고 전투의 난수를 쓰지 않는다.
import {
  DELVE,
  DELVE_ELITES,
  DELVE_FOE_MOST,
  DELVE_FOES,
  DELVE_GATES,
  DELVE_HARD,
  DELVE_HELP,
  DELVE_MINORS,
  DELVE_STAR_SHARE,
  DELVE_STARS,
} from '../../data/delve.ts'
import { TIER_PACK, tierLevels } from '../../data/echo.ts'
import { ENDLESS } from '../../data/endless.ts'
import { isElite, type ReadyEnemyId } from '../../data/enemies.ts'
import { MEDIUM_IDS } from '../../data/mediums.ts'
import { hash } from '../../shared/hash.ts'
import type { EliteId, EnemyId } from '../../shared/ids.ts'
import { distance, TAU } from '../../shared/math.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import { isReadyEnemy, spawnEnemy } from '../ai/spawn.ts'
import type { SimContext } from '../context.ts'
import { insideRoom } from './map.ts'
import type { DelveState } from './state.ts'
import { delveMapOf } from './world.ts'

/** `elite.echoing`은 되울림에만 있다 */
const MODS: readonly EliteId[] = [
  'elite.chilling',
  'elite.plated',
  'elite.pulling',
  'elite.echoing',
]
const modsOf = (delve: State) => (delve.depth > 0 ? MODS : MODS.slice(0, -1))
/** 벽에서 떼어 놓는 거리와, 미리 선 무리가 들어오는 문에서 떨어지는 거리(m) */
const FROM_WALL = 1.6
const FROM_DOOR = 9
/** 싸우는 중에 온 물결이 플레이어에게서 떨어지는 거리(m) */
const FROM_PLAYER = 6

type State = DeepReadonly<DelveState>

export const isLast = (delve: State, room: number): boolean => room === delve.rooms.length - 1
const wavesOf = (delve: State, room: number): readonly number[] => {
  const def = delve.endless ? ENDLESS : DELVE
  return isLast(delve, room) ? (delve.end === 'elites' ? def.end.waves : []) : def.waves
}

/** 그 물결의 마릿수 */
export function waveSize(delve: State, room: number, wave: number): number {
  const base = wavesOf(delve, room)[wave]
  if (base === undefined) return 0
  const more = isLast(delve, room) ? 0 : room * DELVE.morePerRoom
  const mul = delve.pick.hard === 'hard.bigPacks' ? DELVE_HARD.bigPacks.mul : 1
  if (delve.endless) {
    const { moreEvery, mostMore, fewer } = ENDLESS
    const { floor } = delve.endless
    const deep = Math.min(Math.floor(floor / moreEvery), mostMore) - fewer(floor)
    return Math.round((base + more + deep) * mul)
  }
  return Math.round((base + more) * mul * (delve.depth > 0 ? DELVE.echoMul : 1))
}
export const waveCount = (delve: State, room: number): number => wavesOf(delve, room).length

/** 그 방에 설 정예의 수. 첫째 물결에 선다 */
export function eliteCount(delve: State, room: number): number {
  const mul = delve.pick.hard === 'hard.moreElites' ? DELVE_HARD.moreElites.mul : 1
  if (isLast(delve, room)) {
    if (delve.end !== 'elites') return 0
    if (!delve.endless) return DELVE.end.elites * mul
    const { elites, eliteEvery, elitesMost } = ENDLESS.end
    return Math.min(elites + Math.floor(delve.endless.floor / eliteEvery), elitesMost) * mul
  }
  const lucky = hash(delve.seed, room, 'elite') % 100 < DELVE.eliteChance
  return (room > 0 && lucky ? 1 : 0) * mul + (mul > 1 && !lucky ? 1 : 0)
}

/** 그 방의 주인공과 곁들이. 입구가 있는 지역의 것이 한 방 걸러 서고, 이어진 방끼리는 겹치지 않는다 */
export function starOf(delve: State, room: number): (typeof DELVE_STARS)[number] {
  const order = DELVE_STARS.map((each, i) => ({ each, at: hash(delve.seed, i, 'star') }))
  order.sort((a, b) => a.at - b.at)
  const home = DELVE_GATES.find(({ id }) => id === delve.gate)?.region
  const own = order.filter(({ each }) => each.home === home)
  const others = order.filter(({ each }) => each.home !== home)
  const stars: typeof order = []
  while (own.length + others.length > 0) {
    const from = stars.length % 2 === 0 ? own : others
    stars.push((from.shift() ?? own.shift() ?? others.shift()) as (typeof order)[number])
  }
  return stars[room % stars.length].each
}

/** 한 물결의 원형. 정예가 앞에 선다 */
export function rosterOf(delve: State, room: number, wave: number): ReadyEnemyId[] {
  const ready = (id: EnemyId): id is ReadyEnemyId => isReadyEnemy(id)
  const count = waveSize(delve, room, wave)
  const elites = wave === 0 ? Math.min(eliteCount(delve, room), count) : 0
  const forms = DELVE_ELITES.filter(ready)
  const list: ReadyEnemyId[] = Array.from(
    { length: elites },
    (_, i) => forms[(hash(delve.seed, room, 'form') + i) % forms.length],
  )
  if (delve.pick.hard === 'hard.sparkers' && ready('enemy.sparker')) {
    const more = Math.min(DELVE_HARD.sparkers.count, count - list.length)
    for (let i = 0; i < more; i++) list.push('enemy.sparker')
  }
  const { star, side } = starOf(delve, room)
  const foes: [EnemyId, number][] = [
    ...(Object.entries(DELVE_FOES) as [EnemyId, number][]),
    [star, DELVE_STAR_SHARE.weight],
    [side, DELVE_STAR_SHARE.side],
  ]
  const seen: Partial<Record<EnemyId, number>> = {}
  while (list.length < count) {
    // 주인공에는 상한을 두지 않는다
    const open = foes.filter(
      ([id]) => ready(id) && (id === star || (seen[id] ?? 0) < (DELVE_FOE_MOST[id] ?? 99)),
    )
    let left =
      hash(delve.seed, room, wave, list.length, 'foe') % open.reduce((sum, [, w]) => sum + w, 0)
    const [id] = open.find(([, weight]) => {
      left -= weight
      return left < 0
    }) ?? ['enemy.shambler']
    seen[id] = (seen[id] ?? 0) + 1
    if (ready(id)) list.push(id)
  }
  return list
}

/** 방 안의 빈자리. 시드로 훑고, `from`에서 `least` m 넘게 떨어진 곳만 고른다 */
function spotsIn(ctx: SimContext, delve: DelveState, room: number, wave: number, count: number) {
  const { player } = ctx.state
  const map = delveMapOf(delve)
  const place = map.rooms[room]
  const { floor } = place
  const [from, least]: [Vec2, number] =
    wave === 0
      ? [
          {
            x: place.enter === 'w' ? place.x - floor.halfX : place.x,
            z: place.enter === 's' ? place.z + floor.halfZ : place.z,
          },
          FROM_DOOR,
        ]
      : [player, FROM_PLAYER]
  const spots: Vec2[] = []
  let gap = 1.5
  for (let i = 0; spots.length < count; i++) {
    const seed = hash(delve.seed, room, wave, i, 'spot')
    const at = {
      x: place.x + ((seed & 0xffff) / 0x8000 - 1) * floor.halfX,
      z: place.z + ((seed >>> 16) / 0x8000 - 1) * floor.halfZ,
    }
    // 좁은 방이면 간격을 줄여 가며 채운다
    if (i % 60 === 59) gap *= 0.8
    const far = i < 400 ? least : 3
    if (insideRoom(place, at) < FROM_WALL || distance(at, from) < far) continue
    if (ctx.world.walk.clearanceAt(at.x, at.z) < 2 && i < 800) continue
    if (spots.some((each) => distance(each, at) < gap)) continue
    spots.push(at)
  }
  return spots
}

/** 물결 하나를 세운다. 자리가 없으면 false이고 다음 틱에 다시 부른다 */
export function callWave(ctx: SimContext, delve: DelveState, room: number, wave: number): boolean {
  const { enemies } = ctx.state
  const roster = rosterOf(delve, room, wave)
  if (enemies.items.filter(({ alive }) => !alive).length < roster.length) return false
  const spots = spotsIn(ctx, delve, room, wave, roster.length)
  const elites = wave === 0 ? eliteCount(delve, room) : 0
  const minors = Math.round(roster.length * DELVE.minorShare)
  const mods = modsOf(delve)
  let made = 0
  roster.forEach((id, i) => {
    const elite =
      i < elites && id !== 'enemy.ironCart'
        ? mods[hash(delve.seed, room, i, 'mod') % mods.length]
        : null
    const second = mods[(mods.indexOf(elite ?? mods[0]) + 1) % mods.length]
    const minor = i >= elites && DELVE_MINORS.includes(id) && made < minors
    if (minor) made += 1
    const pick = hash(delve.seed, room, wave, i, 'medium')
    const eliteLevel = delve.endless ? delve.level + 1 : tierLevels(delve.depth).elite
    const level = delve.depth > 0 && isElite({ id, elite }) ? eliteLevel : delve.level
    const slot = spawnEnemy(ctx, {
      ...{ id, ...spots[i], medium: MEDIUM_IDS[pick % MEDIUM_IDS.length], level, elite },
      ...{ aware: wave > 0, passive: false, facing: ((pick >>> 8) % 360) * (TAU / 360) },
      ...(elite && delve.depth >= TIER_PACK.twoFrom && { elite2: second }),
      ...(minor && { minor: true as const }),
    })
    lighten(ctx, delve, slot)
  })
  return true
}

/** 빠르지만 약한 조건. 빠르기는 systems/moveAll.ts가 곱한다 */
export function lighten(ctx: SimContext, delve: State, slot: number): void {
  if (slot < 0 || delve.pick.help !== 'help.lightFoes') return
  const enemy = ctx.state.enemies.items[slot]
  // 나방 떼의 생명은 마릿수다
  if (enemy.id === 'enemy.sootMoths') return
  enemy.healthMax *= DELVE_HELP.lightFoes.health
  enemy.health = enemy.healthMax
}
