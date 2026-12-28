// 무리의 깨어남, 잠듦, 재생성(01의 9.2·14.9절, 06의 9.4·10.6절). 생성점은 바뀌지 않고 바뀌는 것은 `LandState.packs`뿐이다.
import { isElite, type ReadyEnemyId } from '../../data/enemies.ts'
import { PACK } from '../../data/packs.ts'
import { hash } from '../../shared/hash.ts'
import { distance } from '../../shared/math.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { echoRoster } from '../echo/roster.ts'
import type { SimState } from '../state.ts'
import { type BankSpot, type Land, type LandState, landHere, probeBank } from '../world/land.ts'
import { chunkAt, chunksAround, type PackSpawn, type SpawnMember } from '../world/packs.ts'
import { isPit } from '../world/pits.ts'
import { levelsAt } from '../world/progress.ts'
import { insideWideFrame } from './attacks.ts'
import { isReadyEnemy, removeEnemy, spawnEnemy } from './spawn.ts'

// ── 구성 ──

/** 어느 구성으로 서는가. 쐐기는 처음 깨어날 때와 재생성한 뒤에만 다시 본다(02의 9.6절) */
function castOf(
  { packs, sootStage }: DeepReadonly<LandState>,
  { minWedges, fallback }: PackSpawn,
  index: number,
): 'own' | 'fallback' {
  const cast = packs[index].cast ?? (3 - sootStage < minWedges ? 'fallback' : 'own')
  return fallback ? cast : 'own'
}

/** 지금 깨어나면 설 구성원. 되울림이면 그 단계의 것이다 */
export function rosterOf(
  now: DeepReadonly<LandState>,
  spawn: PackSpawn,
  index: number,
): readonly SpawnMember[] {
  const base = (castOf(now, spawn, index) === 'fallback' && spawn.fallback) || spawn.members
  return echoRoster(spawn, base, now.tier ?? 0)
}

/** 처치한 정예는 같은 원형의 일반 적으로, 덩이쇠와 무쇠 수레는 수식이 없어도 비틀쇠로 다시 나온다 */
function formOf({ enemy }: SpawnMember, eliteDead: boolean): ReadyEnemyId | null {
  const id =
    eliteDead && (enemy === 'enemy.lump' || enemy === 'enemy.ironCart') ? 'enemy.shambler' : enemy
  return isReadyEnemy(id) ? id : null
}

/** 살아 있는 구성원의 수. 자고 있어도 센다 */
export function countLiving(now: DeepReadonly<LandState>, spawn: PackSpawn, index: number): number {
  const roster = rosterOf(now, spawn, index)
  const { dead } = now.packs[index]
  const eliteDead = now.deadElites.includes(spawn.id)
  let count = 0
  for (let i = 0; i < roster.length; i++) {
    if ((dead & (1 << i)) === 0 && formOf(roster[i], eliteDead)) count += 1
  }
  return count
}

// ── 활성 청크 ──

const before: number[] = []
const after: number[] = []

/** 플레이어의 청크를 적는다. 3×3을 벗어난 청크는 그 틱을 적고, 오래 비웠다 돌아오면 구성을 다시 정하게 한다 */
export function followChunk(ctx: SimContext, land: Land, now: LandState): void {
  const { tick, player } = ctx.state
  const chunk = chunkAt(land.layout, player)
  if (chunk === now.chunk) return
  before.length = 0
  if (now.chunk >= 0) chunksAround(land.layout, now.chunk, 1, before)
  chunksAround(land.layout, chunk, 1, after)
  now.chunk = chunk
  for (const each of before) {
    if (after.includes(each)) continue
    for (const index of land.spawnsByChunk[each]) now.packs[index].inactiveSince = tick
  }
  for (const each of after) {
    if (before.includes(each)) continue
    for (const index of land.spawnsByChunk[each]) {
      const pack = now.packs[index]
      const isLong = pack.inactiveSince >= 0 && tick - pack.inactiveSince >= PACK.respawnTicks
      // 순간 이동이 겹치면 아직 깨어 있을 수 있다. 죽은 비트는 그 구성의 것이라 죽은 적이 있으면 두고 재생성에 맡긴다
      if (isLong && !pack.awake && pack.dead === 0) pack.cast = null
      pack.inactiveSince = -1
    }
  }
}

// ── 재생성 ──

/**
 * 마지막 처치에서 때가 찬 무리를 되살린다. 플레이어가 가까이 있거나 무리와 싸우는 중이면 멀어질 때까지 미룬다.
 * 도편수나 제단의 파도와 싸우는 동안에는 아무도 다시 생기지 않는다
 */
export function respawnDue(ctx: SimContext, land: Land, now: LandState): void {
  const { tick, player, boss, run } = ctx.state
  if (boss?.fighting || run?.altar?.phase === 'fight') return
  for (let index = 0; index < now.packs.length; index++) {
    const pack = now.packs[index]
    if (pack.diedAt < 0) continue
    const spawn = land.spawns[index]
    const waited = tick - pack.diedAt
    if (waited < PACK.respawnTicks || distance(player, spawn) < PACK.respawnDistance) continue
    if (waited < PACK.restoredRespawnTicks && isRestored(land, now, spawn)) continue
    if (pack.awake) {
      if (!canSleep(ctx.state, now, index)) continue
      // 남은 적도 거두어 제자리에서 함께 깨어나게 한다
      sleepPack(ctx, now, index)
    }
    pack.dead = 0
    pack.cast = null
    pack.diedAt = -1
  }
}

/** 그 자리를 맡은 곁종을 울렸는가 */
function isRestored(land: Land, now: LandState, { x, z }: PackSpawn): boolean {
  const district = land.districtAt(x, z)
  const bell = land.layout.districts.find(({ id }) => id === district)?.bell
  return bell !== undefined && now.rung.includes(bell)
}

// ── 잠듦 ──

/** 먼 무리를 재운다. 화면 안쪽에 구성원이 보이면 나갈 때까지 기다린다 */
export function sleepFar(ctx: SimContext, land: Land, now: LandState): void {
  const { player } = ctx.state
  for (const { pack } of now.owners) {
    if (pack < 0 || distance(player, land.spawns[pack]) <= PACK.sleepDistance) continue
    if (canSleep(ctx.state, now, pack)) sleepPack(ctx, now, pack)
  }
}

function canSleep({ enemies, player }: SimState, { owners }: LandState, pack: number): boolean {
  for (let i = 0; i < owners.length; i++) {
    if (owners[i].pack !== pack) continue
    if (enemies.items[i].aware || insideWideFrame(player, enemies.items[i])) return false
  }
  return true
}

/** 칸을 비우고 누가 죽었는지만 남긴다. 다시 깨어날 때 생명이 가득하다 */
function sleepPack(ctx: SimContext, now: LandState, pack: number): void {
  for (let i = 0; i < now.owners.length; i++) if (now.owners[i].pack === pack) removeEnemy(ctx, i)
  now.packs[pack].awake = false
}

/** 되살아날 때처럼 모두를 한꺼번에 재운다. 죽은 적은 죽은 채다 */
export function sleepAll(ctx: SimContext, now: LandState): void {
  for (let index = 0; index < now.packs.length; index++) {
    if (now.packs[index].awake) sleepPack(ctx, now, index)
  }
  ctx.state.enemies.items.forEach((enemy, slot) => {
    if (enemy.alive && enemy.loose) removeEnemy(ctx, slot)
  })
}

// ── 깨어남 ──

function freeSlots({ enemies }: SimState): number {
  let free = 0
  for (const { alive } of enemies.items) if (!alive) free += 1
  return free
}

/**
 * 파도가 `count`칸을 받아도 되는가. 모자라면 그만큼을 맡아 두고 false다. 다음 틱에 다시 부른다.
 * 그동안 새 무리가 깨어나지 않으므로 빈 칸은 파도가 먼저 받는다(06의 10.6절). 그만두려면 0으로 부른다
 */
export function claimSlots({ state }: SimContext, count: number): boolean {
  const ready = freeSlots(state) >= count
  const now = landHere(state)
  if (now) now.reserved = ready ? 0 : count
  return ready
}

const bank: BankSpot = { depth: 0, inX: 0, inZ: 0 }
const waiting: { index: number; away: number }[] = []

/** 40 m 안의 자는 무리를 가까운 순으로 깨운다. 칸이 모자란 무리를 만나면 거기서 멈춰 먼 무리가 앞지르지 못한다 */
export function wakeNear(ctx: SimContext, land: Land, now: LandState): void {
  const { state } = ctx
  waiting.length = 0
  chunksAround(land.layout, now.chunk, 1, after)
  for (const chunk of after) {
    for (const index of land.spawnsByChunk[chunk]) {
      if (now.packs[index].awake) continue
      const away = distance(state.player, land.spawns[index])
      if (away > PACK.wakeDistance || countLiving(now, land.spawns[index], index) === 0) continue
      // 닫힌 둑 안의 무리는 둑이 걷힐 때까지 자고 있다. 깨우면 가장자리로 밀려 나와 바깥의 길을 막는다
      if (probeBank(land, land.spawns[index].x, land.spawns[index].z, bank) > 0) continue
      waiting.push({ index, away })
    }
  }
  if (waiting.length === 0) return
  waiting.sort((a, b) => a.away - b.away || a.index - b.index)
  let free = freeSlots(state) - now.reserved
  for (const { index } of waiting) {
    const count = countLiving(now, land.spawns[index], index)
    if (count > free) return
    wakePack(ctx, land, now, index)
    free -= count
  }
}

function wakePack(ctx: SimContext, { layout, spawns }: Land, now: LandState, index: number): void {
  const spawn = spawns[index]
  const pack = now.packs[index]
  const roster = rosterOf(now, spawn, index)
  const eliteDead = now.deadElites.includes(spawn.id)
  const levels = levelsAt(layout, spawn, now.beaten.length, ctx.state.player.level, now.tier)
  const [least, most] = levels.common
  pack.cast = castOf(now, spawn, index)
  pack.awake = true
  roster.forEach((member, i) => {
    const id = formOf(member, eliteDead)
    if (!id || (pack.dead & (1 << i)) !== 0) return
    const elite = eliteDead ? null : member.elite
    // 범위 안의 어느 레벨인지는 자리마다 늘 같다. 전투의 난수를 쓰지 않는다
    const common = least + (hash(spawn.id, i, 'level') % (most - least + 1))
    const { x, z, medium, minor, healthRatio, facing } = member
    const slot = spawnEnemy(ctx, {
      ...{ id, x, z, medium, elite, level: isElite({ id, elite }) ? levels.elite : common },
      ...{ aware: false, passive: false, minor, healthRatio, facing },
      ...(elite && member.elite2 && { elite2: member.elite2 }),
      owner: { pack: index, member: i },
    })
    if (slot < 0) throw new Error('빈 칸을 세고 깨웠는데 풀이 가득 찼다')
  })
}

// ── 감지와 죽음 ──

/** 같은 무리에 알린다. 돌아가는 적은 스스로 맞아야 돌아선다(06의 10.3절) */
function alert({ enemies }: SimState, { owners }: LandState, pack: number): void {
  for (let i = 0; i < owners.length; i++) {
    const enemy = enemies.items[i]
    if (owners[i].pack !== pack || enemy.aware || enemy.mode === 'return') continue
    enemy.aware = true
    owners[i].knew = true
  }
}

/** 새로 감지한 적이 있으면 무리 전체가 감지한다. 5단계의 처음에 부르므로 한 세계 틱 늦다 */
export function shareAlarm({ state }: SimContext, now: LandState): void {
  const { items } = state.enemies
  for (let i = 0; i < items.length; i++) {
    const owner = now.owners[i]
    if (owner.pack < 0) continue
    if (items[i].aware && !owner.knew) alert(state, now, owner.pack)
    owner.knew = items[i].aware
  }
}

/** 보는 쪽을 정해 둔 구성원인가. 감지할 때까지 돌아다니지 않는다 */
export function isPosted({ state, world }: SimContext, slot: number): boolean {
  const now = landHere(state)
  if (!now || !world.land) return false
  const { pack, member } = now.owners[slot]
  if (pack < 0) return false
  return rosterOf(now, world.land.spawns[pack], pack)[member].facing !== undefined
}

/** 칸을 비우기 직전에 부른다. 무리에서 빼고, 정예면 생성점의 번호를 적는다 */
export function recordDeath({ state, world }: SimContext, slot: number): void {
  const { enemies } = state
  const now = landHere(state)
  if (!now || !world.land) return
  const { pack, member, knew } = now.owners[slot]
  if (pack < 0) return
  const spawn = world.land.spawns[pack]
  const enemy = enemies.items[slot]
  now.packs[pack].dead |= 1 << member
  // 굴의 적은 다시 나오지 않는다(02의 8.3절)
  if (!isPit(spawn.place)) now.packs[pack].diedAt = state.tick
  if (isElite(enemy)) addSorted(now.deadElites, spawn.id)
  // 한 대에 죽어 스스로 알리지 못한 적
  if (enemy.aware && !knew) alert(state, now, pack)
  if (countLiving(now, spawn, pack) === 0) now.packs[pack].awake = false
}

/** 저장의 집합과 같은 차례로 끼운다. 이미 있으면 그대로다 */
export function addSorted<T extends number | string>(list: T[], value: T): void {
  const at = list.findIndex((each) => each >= value)
  if (at < 0) list.push(value)
  else if (list[at] !== value) list.splice(at, 0, value)
}
