// 종의 혀 2막의 종판과 식히러 오는 파도(02의 10.4절). 추의 흔들림과 막은 ai/bellTongue.ts가 한다.
import { BELL_TONGUE } from '../../data/bellTongue.ts'
import { tierLevels } from '../../data/echo.ts'
import { enemyOf } from '../../data/enemies.ts'
import { MOTHS } from '../../data/moths.ts'
import type { WorldLayout } from '../../data/world/worldDef.ts'
import { distance, toRadians } from '../../shared/math.ts'
import { nextInt } from '../../shared/rng.ts'
import type { EntityRef, Shape, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import type { SimState } from '../state.ts'
import { overlapsShape } from '../world/shapes.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState, TongueState } from './foremanState.ts'
import { isSwarm } from './moths.ts'
import { removeEnemy, spawnEnemy } from './spawn.ts'
import { walkTo } from './steer.ts'

const { plateHeat: FULL, wave: WAVE } = BELL_TONGUE

/** 배치에 놓인 종판의 자리 */
export const platesOf = (layout: WorldLayout | undefined): Vec2[] =>
  (layout?.heatables ?? []).filter(({ kind }) => kind === 'bellPlate').map(({ at }) => at)

/** 종판을 두드릴 수 있는 동안(2막)만 있다. 그 밖에서는 종판이 장식이다 */
export function bellOf({ boss }: SimState): TongueState | undefined {
  return boss?.fighting && boss.phase === 1 ? boss.tongue : undefined
}

/** 종의 열기 0~1. 여섯 종판의 평균이다 */
export const bellHeat01 = ({ plates }: Pick<TongueState, 'plates'>): number =>
  plates.length === 0 ? 0 : plates.reduce((sum, heat) => sum + heat, 0) / (plates.length * FULL)

export const isBellWhite = ({ plates }: Pick<TongueState, 'plates'>): boolean =>
  plates.length > 0 && plates.every((heat) => heat >= FULL)

// ── 달구기 ──

/** 종판 하나의 열기를 올린다. 다 차면 백열로 굳는다 */
function warm(ctx: SimContext, tongue: TongueState, index: number, amount: number, at: Vec2): void {
  const { plates } = tongue
  const before = plates[index]
  plates[index] = Math.min(before + amount, FULL)
  if (before >= FULL || plates[index] < FULL) return
  const left = plates.filter((heat) => heat < FULL).length
  ctx.emit({ type: 'bellPlateFilled', index, left, x: at.x, z: at.z })
}

/** 8단계. 휘두름이 닿은 종판을 그 타격의 적중 열기만큼 달군다. 닿았으면 true다 */
export function strikePlates(
  ctx: SimContext,
  shape: Shape,
  facing: number,
  heavy: boolean,
  heat: number,
): boolean {
  const tongue = bellOf(ctx.state)
  if (!tongue) return false
  const { player } = ctx.state
  let struck = false
  platesOf(ctx.world.land?.layout).forEach((at, index) => {
    if (!overlapsShape(shape, player.x, player.z, facing, at.x, at.z, BELL_TONGUE.plateRadius)) {
      return
    }
    struck = true
    const now = Math.min(tongue.plates[index] + heat, FULL)
    ctx.emit({ type: 'bellPlateStruck', index, heat: now, heavy, facing, x: at.x, z: at.z })
    warm(ctx, tongue, index, heat, at)
  })
  return struck
}

/** 2막을 연다. 플레이어에게 가장 가까운 종판이 저절로 달궈지기 시작한다 */
export function openPlates(ctx: SimContext, foreman: ForemanState, tongue: TongueState): void {
  const spots = platesOf(ctx.world.land?.layout)
  const { player } = ctx.state
  let near = 0
  spots.forEach((at, i) => {
    if (distance(at, player) < distance(spots[near], player)) near = i
  })
  tongue.plates = spots.map(() => 0)
  tongue.hint = { index: near, left: BELL_TONGUE.hint.ticks }
  tongue.coolers = []
  tongue.waves = 0
  tongue.waveAt = foreman.clock + WAVE.first
  tongue.swingAt = foreman.clock + BELL_TONGUE.pendulumEvery
}

/** 10단계(세계 틱). 저절로 달궈지는 종판과, 때가 된 파도 */
export function tickPlates(ctx: SimContext, foreman: ForemanState, tongue: TongueState): void {
  const { hint } = tongue
  if (hint && hint.left > 0) {
    hint.left -= 1
    const { heat, ticks } = BELL_TONGUE.hint
    const at = platesOf(ctx.world.land?.layout)[hint.index]
    if (at) warm(ctx, tongue, hint.index, heat / ticks, at)
  }
  if (foreman.clock < tongue.waveAt) return
  tongue.waveAt += WAVE.every
  callWave(ctx, foreman, tongue)
}

// ── 파도 ──

/** 산 것만 남긴 명단 */
function living({ state: { enemies } }: SimContext, { coolers }: TongueState): EnemyState[] {
  return coolers.flatMap(({ target }) => enemies.get(target) ?? [])
}

function callWave(ctx: SimContext, foreman: ForemanState, tongue: TongueState): void {
  const { state } = ctx
  const { enemies, rng } = state
  tongue.coolers = tongue.coolers.filter(({ target }) => enemies.get(target))
  const wave = tongue.waves
  tongue.waves += 1
  // 파도마다 두 어귀로 갈라 들어온다
  const sides = [WAVE.from[(2 * wave) % 4], WAVE.from[(2 * wave + 1) % 4]]
  const room = WAVE.most - living(ctx, tongue).filter((each) => !isSwarm(each)).length
  const spotOf = (side: number, rank: number): Vec2 => {
    const angle = tongue.south + toRadians(side)
    const aside = rank * WAVE.apart
    return {
      x: foreman.x + WAVE.away * Math.cos(angle) - aside * Math.sin(angle),
      z: foreman.z + WAVE.away * Math.sin(angle) + aside * Math.cos(angle),
    }
  }
  const tier = tierOf(state)
  const [low, high] = tier > 0 ? tierLevels(tier).common : WAVE.level
  const call = (id: EnemyState['id'], at: Vec2, count?: number): boolean => {
    const index = spawnEnemy(ctx, {
      ...{ id, ...at, medium: BELL_TONGUE.medium, aware: true, passive: false, fuel: true },
      ...{ level: low + nextInt(rng.ai, high - low + 1), count },
    })
    if (index < 0) return false
    const enemy = enemies.items[index]
    // 전장의 어디까지 쫓아도 돌아가지 않는다
    enemy.homeX = foreman.x
    enemy.homeZ = foreman.z
    const target = { index, gen: enemy.gen }
    tongue.coolers.push({ target, spent: false, until: foreman.clock + BELL_TONGUE.giveUpTicks })
    return true
  }
  let count = 0
  WAVE.members.forEach((id, i) => {
    if (count < room && call(id, spotOf(sides[i % 2], Math.floor(i / 2) - 1))) count += 1
  })
  // 둘째, 넷째, …의 파도에 나방 떼가 하나 섞인다
  const moths = wave % 2 === 1 && call('enemy.sootMoths', spotOf(sides[0], 2.5), MOTHS.perSwarm)
  const { x, z } = foreman
  ctx.emit({ type: 'bellWaveCalled', wave, count, moths, x, z })
}

/** 되돌리거나 막이 끝날 때 남은 적을 거둔다 */
export function dismissCoolers(ctx: SimContext, tongue: TongueState): void {
  for (const { target } of tongue.coolers) {
    if (ctx.state.enemies.get(target)) removeEnemy(ctx, target.index)
  }
  tongue.coolers = []
}

/** 맞은 적이 있는가. 막아 낸 방패도 맞은 것이다 */
const isStruck = (enemy: EnemyState): boolean =>
  isSwarm(enemy)
    ? (enemy.slain ?? 0) > 0
    : enemy.health < enemy.healthMax ||
      enemy.shieldWear > 0 ||
      (enemyOf(enemy.id).frontShield && !enemy.shield)

/** 이 적이 식히러 가는 종판의 번호. 플레이어를 쫓는 적이면 -1이다 */
function goalOf(ctx: SimContext, index: number): number {
  const tongue = bellOf(ctx.state)
  if (!tongue) return -1
  const enemy = ctx.state.enemies.items[index]
  const cooler = tongue.coolers.find(
    ({ target }) => target.index === index && target.gen === enemy.gen,
  )
  if (!cooler || cooler.spent) return -1
  if (isStruck(enemy) || (ctx.state.boss?.clock ?? 0) >= cooler.until) {
    cooler.spent = true
    return -1
  }
  const spots = platesOf(ctx.world.land?.layout)
  let best = -1
  tongue.plates.forEach((heat, i) => {
    if (heat >= FULL) return
    const more = best < 0 ? 1 : heat - tongue.plates[best]
    // 똑같이 뜨거우면 가까운 쪽이다
    if (more > 0 || (more === 0 && distance(enemy, spots[i]) < distance(enemy, spots[best]))) {
      best = i
    }
  })
  return best
}

function cool(
  ctx: SimContext,
  tongue: TongueState,
  index: number,
  amount: number,
  at: Readonly<Vec2>,
  by: EntityRef | null,
): void {
  tongue.plates[index] = Math.max(tongue.plates[index] - amount, 0)
  const heat = tongue.plates[index]
  ctx.emit({ type: 'bellPlateCooled', index, heat, by, x: at.x, z: at.z })
}

/** 5단계. 식히러 온 적을 종판으로 걷게 하고, 닿았으면 식힌다. 플레이어를 쫓을 적이면 false다 */
export function seekPlate(ctx: SimContext, index: number): boolean {
  const goal = goalOf(ctx, index)
  const tongue = bellOf(ctx.state)
  if (goal < 0 || !tongue) return false
  const enemy = ctx.state.enemies.items[index]
  const at = platesOf(ctx.world.land?.layout)[goal]
  if (distance(enemy, at) <= enemy.radius + BELL_TONGUE.plateRadius + BELL_TONGUE.touchGap) {
    for (const each of tongue.coolers) if (each.target.index === index) each.spent = true
    cool(ctx, tongue, goal, WAVE.cools, at, { index, gen: enemy.gen })
    return false
  }
  walkTo(ctx, index, at)
  return true
}

/** 7단계. 나방 떼가 가는 종판. 맞은 떼는 플레이어를 쫓는다 */
export function swarmGoal(ctx: SimContext, swarm: number): { index: number; at: Vec2 } | null {
  const index = goalOf(ctx, swarm)
  return index < 0 ? null : { index, at: platesOf(ctx.world.land?.layout)[index] }
}

/** 7단계. 나방 한 마리가 종판에 닿았으면 식히고 사라진다 */
export function brushPlate(
  ctx: SimContext,
  goal: { index: number; at: Vec2 },
  moth: Readonly<Vec2>,
): boolean {
  const tongue = bellOf(ctx.state)
  // 앞의 마리가 닿는 사이에 다 찼을 수는 없지만, 다 찬 종판은 무엇도 식히지 않는다
  if (!tongue || tongue.plates[goal.index] >= FULL) return false
  if (distance(moth, goal.at) > BELL_TONGUE.plateRadius + MOTHS.radius) return false
  cool(ctx, tongue, goal.index, WAVE.mothCools, goal.at, null)
  return true
}
