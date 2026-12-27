// 대본대로 싸우는 전투 방(06의 17.3절 flash, 18.6절 섬광 검사, 07의 2.4절 40체 부하).
// 진짜 sim에 명령만 넣는다. 화면을 재는 도구가 같은 싸움을 되풀이해 볼 수 있어야 하므로 틱과 뷰만 읽고 정한다.

import { MEDIUM_IDS } from '../data/mediums.ts'
import { waveMembers } from '../data/waves.ts'
import { ARENA_CENTER, ARENA_SIZE } from '../data/world/arena.ts'
import { AIM_STEPS_PER_METER } from '../shared/constants.ts'
import type { EnemyId, HeadId } from '../shared/ids.ts'
import type { Command, MenuCommand, MoveDir, Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createArenaStage, type Stage } from './session.ts'
import type { BattleParams } from './urlParams.ts'

/**
 * flash의 구간. 이어서 돌고, 앞 구간의 빛이 뒤 구간에 섞이지 않게 `GAP`틱을 비운다.
 * 검사 도구(tools/browser/flash.ts)의 표와 같아야 한다(scenarios.test.ts가 견준다).
 */
const GAP = 60
export const FLASH_PHASES = [
  /** 쌍메로 60초 연속 타격. 열색은 백열, 끓음은 열리지 않는다 */
  { id: 'chain', ticks: 3600 },
  /**
   * 뾰족메의 연속 타격. 한 체만 때리는 빛은 섬광의 넓이에 이르지 않아, 섬광 시계를 꺼도 이 구간은 지나간다.
   * 시계는 단위 시험과 melee가 지킨다
   */
  { id: 'pick', ticks: 1200 },
  /** 60틱마다 완전 담금 다섯 번. 다섯 체씩 한꺼번에 죽는다 */
  { id: 'quench', ticks: 300 },
  /** 열다섯 체와 뒤엉켜 약·강공격, 스킬, 완전 담금, 처치, 피격이 겹친다 */
  { id: 'melee', ticks: 3600 },
] as const
export type FlashPhase = (typeof FLASH_PHASES)[number]['id']

/** 틱마다의 구간과 그 안의 틱. 쉬는 틱과 끝난 뒤는 null이다 */
export function phaseAt(tick: number): { id: FlashPhase; at: number } | null {
  let from = GAP
  for (const { id, ticks } of FLASH_PHASES) {
    if (tick < from) return null
    if (tick < from + ticks) return { id, at: tick - from }
    from += ticks + GAP
  }
  return null
}

export function createBattle(params: BattleParams): Stage {
  const { scenario, seed, quality } = params
  const stage = createArenaStage(seed ?? 1, quality, { pace: 'measure' })
  const { sim } = stage
  sim.applyPaused([{ type: 'debug', op: 'waves', on: false }])
  const script = scenario === 'horde' ? horde(sim.view) : flash(sim.view)
  return {
    ...stage,
    settings: { ...stage.settings, dynamicResolution: false, fixedBuffer: [1920, 1080] },
    sim: {
      view: sim.view,
      // 손으로 넣은 명령보다 대본이 뒤에 온다
      step(commands) {
        const pinned = scenario === 'flash' && isPinned(sim.view.time.tick)
        sim.step([...commands, ...script()])
        // 때린 틱에 오른 열기를 그리기 전에 되돌린다. 안 그러면 빛의 반경이 적중마다 드나든다
        if (pinned) sim.applyPaused([setHeat(PINNED_HEAT)])
      },
      applyPaused: sim.applyPaused,
      drainEvents: sim.drainEvents,
      hash: sim.hash,
    },
  }
}

const aimAt = ({ x, z }: Vec2): Command => ({
  type: 'aim',
  x: Math.round(x * AIM_STEPS_PER_METER),
  z: Math.round(z * AIM_STEPS_PER_METER),
})
const setHeat = (value: number): MenuCommand => ({ type: 'debug', op: 'heat', value })
const choose = (head: HeadId): Command => ({ type: 'chooseHead', head })
const KILL: Command = { type: 'debug', op: 'kill' }
const HEAL: Command = { type: 'debug', op: 'health', value: 1 }
const LIGHT_DOWN: Command = { type: 'light', down: true }
const LIGHT_UP: Command = { type: 'light', down: false }

// ── flash ────────────────────────────────────────────────

/** 남쪽 밑돌을 등지고 선 적을 때린다. 뒤로 밀려도 돌에 막힌다 */
const STONES_Z = ARENA_CENTER.z + ARENA_SIZE / 2
const POST: Vec2 = { x: ARENA_CENTER.x, z: STONES_Z - 1.95 }
const FAN = [-0.7, -0.35, 0, 0.35, 0.7]
const FAN_DISTANCE = 1.5
/** 백열에 머물고, 한 번 때려 얻는 50을 더해도 끓지 않는다 */
const PINNED_HEAT = 940
/** 다시 세울 때까지 죽지 않는 레벨 */
const TOUGH = 99
const REFORM_EVERY = 90
const QUENCH_EVERY = 60

const isPinned = (tick: number) => {
  const id = phaseAt(tick)?.id
  return id === 'chain' || id === 'pick'
}

function fan(level: number): Command[] {
  return FAN.map((turn, i) => ({
    type: 'debug',
    op: 'spawn',
    enemy: 'enemy.shambler',
    x: POST.x + FAN_DISTANCE * Math.sin(turn),
    z: POST.z + FAN_DISTANCE * Math.cos(turn),
    medium: MEDIUM_IDS[i % MEDIUM_IDS.length],
    level,
    passive: true,
  }))
}

function flash(view: SimView): () => Command[] {
  const fight = melee(view, 15, 1)
  const south = { x: POST.x, z: POST.z + FAN_DISTANCE }
  return () => {
    const phase = phaseAt(view.time.tick)
    if (!phase) return [LIGHT_UP, { type: 'move', dir: 0 }, KILL, setHeat(0)]
    const { id, at } = phase
    if (id === 'melee') return at === 0 ? [choose('head.pick'), ...fight()] : fight()

    const commands: Command[] = [HEAL, aimAt(south)]
    if (at === 0) commands.push({ type: 'debug', op: 'teleport', ...POST })
    if (id === 'quench') {
      const beat = at % QUENCH_EVERY
      // 싸움에서는 열기가 0에서 끓음으로 뛰지 않는다. 먼저 백열까지 올려 빛이 자란 뒤에 끓인다
      if (beat === 0) commands.push(...fan(1), setHeat(950))
      if (beat === 30) commands.push(setHeat(1000))
      if (beat === 31) commands.push({ type: 'use' })
      return commands
    }
    if (at === 0) commands.push(choose(id === 'chain' ? 'head.twin' : 'head.pick'))
    // 맞은 적은 조금씩 밀려나 두어 초면 하나만 닿는다. 그 전에 다섯을 새로 세운다
    if (at % REFORM_EVERY === 0) commands.push(KILL, ...fan(TOUGH))
    commands.push(setHeat(PINNED_HEAT), LIGHT_DOWN)
    return commands
  }
}

// ── 뒤엉킨 싸움 ─────────────────────────────────────────────

/** 부하 장면. 살아 있는 적을 늘 풀의 상한(40)으로 채운다 */
const horde = (view: SimView) => melee(view, 40, 5)

/** 적이 나오는 거리(m). 화면 안이다 */
const SPAWN = { min: 5, spread: 6 }
/** 다음 적의 방위. 황금각이라 한쪽에 몰리지 않는다 */
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const EDGE = ARENA_SIZE / 2 - 2
/** 이 주기의 이 틱에 강공격과 스킬을 쓴다. 나머지는 약공격이다 */
const ROUTINE = { every: 300, heavy: 120, ring: 200, bellows: 250 }

const inside = (value: number, center: number) =>
  Math.min(Math.max(value, center - EDGE), center + EDGE)

/** 가까운 적에게 붙어 때리고, 끓으면 담근다. 구르지 않아 자주 맞고, 틱마다 생명을 채워 죽지 않는다 */
function melee(view: SimView, crowd: number, level: number): () => Command[] {
  const kinds: readonly EnemyId[] = waveMembers(crowd)
  let made = 0
  let charging = false

  const refill = (commands: Command[]) => {
    const { player, enemies } = view
    let alive = 0
    for (const enemy of enemies) if (enemy.alive) alive += 1
    // 한 틱에 넷까지만 세운다
    for (let i = 0; i < Math.min(crowd - alive, 4); i++) {
      const angle = made * GOLDEN
      const away = SPAWN.min + SPAWN.spread * ((made * 0.618) % 1)
      commands.push({
        type: 'debug',
        op: 'spawn',
        enemy: kinds[made % crowd],
        x: inside(player.x + away * Math.cos(angle), ARENA_CENTER.x),
        z: inside(player.z + away * Math.sin(angle), ARENA_CENTER.z),
        medium: MEDIUM_IDS[made % MEDIUM_IDS.length],
        level,
      })
      made += 1
    }
  }

  return () => {
    const { player, enemies, time } = view
    const commands: Command[] = [HEAL]
    refill(commands)
    let target: Vec2 | null = null
    let nearest = Number.POSITIVE_INFINITY
    for (const enemy of enemies) {
      if (!enemy.alive) continue
      const away = Math.hypot(enemy.x - player.x, enemy.z - player.z)
      if (away >= nearest) continue
      nearest = away
      target = enemy
    }
    if (!target) return commands
    commands.push(aimAt(target), { type: 'move', dir: nearest > 1.7 ? dirTo(player, target) : 0 })

    if (charging) {
      if (player.motion === 'charge' && (player.charge01 ?? 0) < 1) return commands
      charging = false
      commands.push({ type: 'heavy', phase: 'release' })
      return commands
    }
    if (player.boil.state !== 'none' && nearest < 2.4) {
      commands.push(LIGHT_UP, { type: 'use' })
      return commands
    }
    const beat = time.tick % ROUTINE.every
    if (beat === ROUTINE.heavy) {
      charging = true
      commands.push(LIGHT_UP, { type: 'heavy', phase: 'press' })
    } else if (beat === ROUTINE.ring) commands.push({ type: 'skill', slot: 0 })
    else if (beat === ROUTINE.bellows) commands.push({ type: 'skill', slot: 1 })
    else commands.push(LIGHT_DOWN)
    return commands
  }
}

/** 1은 화면 위(북동)이고 시계 방향으로 돈다 */
function dirTo(from: Vec2, to: Vec2): MoveDir {
  const right = to.x - from.x + to.z - from.z
  const up = to.x - from.x - (to.z - from.z)
  const eighth = Math.round(Math.atan2(right, up) / (Math.PI / 4))
  return (((eighth + 8) % 8) + 1) as MoveDir
}
