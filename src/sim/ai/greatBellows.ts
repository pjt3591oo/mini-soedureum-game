// 큰풀무의 싸움(02의 10.3절). 몸은 박혀 있고, 바람과 멎음의 순환이 모든 것을 정한다. 모루와 그늘은 ai/bellowsYard.ts에 있다.
// 터를 드나드는 것과 처치는 ai/foreman.ts가 한다.
import { bossAttackOf } from '../../data/bosses.ts'
import { GREAT_BELLOWS } from '../../data/greatBellows.ts'
import { HOT_GATE } from '../../data/places.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleDelta, angleTo, distance, toRadians } from '../../shared/math.ts'
import { hasStatus } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { enemyLevels } from '../world/progress.ts'
import { enterMode, startEnemyMotion } from './attacks.ts'
import { anvilsOf, coolAnvils, nozzleOf } from './bellowsYard.ts'
import { begin, placeHazard, stayGroggy, tickBody, turnPhase } from './bossMoves.ts'
import type { EnemyState } from './enemyState.ts'
import { entranceOf } from './foreman.ts'
import type { BellowsState, ForemanState } from './foremanState.ts'
import { removeEnemy, spawnEnemy } from './spawn.ts'

const { blowTicks: BLOW, stillTicks: STILL, helperRoom: ROOM } = GREAT_BELLOWS
const windupOf = (attack: 'attack.coldBlast' | 'attack.gust' | 'attack.bellowsPress') =>
  bossAttackOf(attack).windupTicks
const BLAST = windupOf('attack.coldBlast')
/** 예고는 놓은 틱부터 찬다. 이 틱에 놓으면 판정이 `at`틱째다 */
const placeAt = (attack: 'attack.gust' | 'attack.bellowsPress', at: number) =>
  at - windupOf(attack) + 1

/** 터에 설 때. 어귀에서 가장 가까운 모루가 두드린 듯 붉다. 싸움이 열릴 때까지 식지 않는다 */
export function standBellows(ctx: SimContext, foreman: ForemanState, { facing }: EnemyState): void {
  const { land } = ctx.world
  const spots = land ? anvilsOf(land.layout) : []
  const mouth = entranceOf(ctx, foreman.poi)
  const near = spots.reduce(
    (best, at, i) => (distance(at, mouth) < distance(spots[best], mouth) ? i : best),
    0,
  )
  foreman.bellows = {
    ...{ stage: 'lead', tick: 0, ticks: GREAT_BELLOWS.firstRestTicks, facing, blast: null },
    helpers: [],
    anvils: spots.map((_, i) =>
      i === near ? { heat: 2, left: HOT_GATE.coolTicks } : { heat: 0, left: 0 },
    ),
  }
}

/** 5단계(세계 틱). 그로기와 몸의 시계 */
export function thinkBellows(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { bellows } = foreman
  if (!bellows) return
  const wasDown = enemy.mode === 'disabled'
  if (stayGroggy(ctx, foreman, enemy)) {
    if (bellows.stage === 'blow') {
      ctx.emit({ type: 'coldBlastEnded', ticks: 0, ...nozzleOf(enemy) })
    }
    enterStage(bellows, 'lead', GREAT_BELLOWS.againTicks)
    bellows.blast = null
    return
  }
  if (wasDown) startEnemyMotion(enemy, 'idle', 0)
  if (!enemy.frozen) tickBody(enemy)
}

function enterStage(bellows: BellowsState, stage: BellowsState['stage'], ticks: number): void {
  bellows.stage = stage
  bellows.tick = 0
  bellows.ticks = ticks
}

/** 10단계(세계 틱). 순환을 1틱 돌린다. 몸이 히트스톱으로 멈추면 바람도 함께 멈춘다 */
export function tickBellows(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { bellows } = foreman
  // 쓰러진 플레이어를 두고 더 불지 않는다. 일어나면 처음부터다
  if (!bellows || ctx.state.player.health <= 0) return
  if (enemy.frozen || hasStatus(enemy, 'status.groggy')) return
  foreman.clock += 1
  bellows.tick += 1
  if (bellows.stage === 'blow') blow(ctx, foreman, bellows, enemy)
  else rest(ctx, foreman, bellows, enemy)
}

/** 주둥이가 플레이어를 좇는다. 몸이 보는 쪽에서 정한 각도까지만 돈다 */
function turnNozzle(
  { state: { player } }: SimContext,
  { phase }: ForemanState,
  bellows: BellowsState,
  enemy: EnemyState,
): void {
  const most = toRadians(GREAT_BELLOWS.swingDegrees)
  const now = angleDelta(enemy.facing, bellows.facing)
  const toward = angleDelta(enemy.facing, angleTo(nozzleOf(enemy), player))
  const goal = Math.min(Math.max(toward, -most), most)
  const step = toRadians(GREAT_BELLOWS.turnDegPerSec[phase]) / TICKS_PER_SEC
  bellows.facing = enemy.facing + now + Math.min(Math.max(goal - now, -step), step)
}

function blow(
  ctx: SimContext,
  foreman: ForemanState,
  bellows: BellowsState,
  enemy: EnemyState,
): void {
  turnNozzle(ctx, foreman, bellows, enemy)
  if (
    GREAT_BELLOWS.gustAt[foreman.phase].some((at) => bellows.tick === placeAt('attack.gust', at))
  ) {
    if (bellows.gusts && bellows.gusts.rests > 0) bellows.gusts.rests -= 1
    else placeHazard(ctx, foreman, 'attack.gust', nozzleOf(enemy), bellows.facing)
  }
  if (bellows.tick < BLOW) return
  enterStage(bellows, 'still', STILL)
  foreman.attack = null
  enterMode(enemy, 'recover')
  const { pressAt } = GREAT_BELLOWS
  startEnemyMotion(enemy, 'attack.coldBlast.recover', placeAt('attack.bellowsPress', pressAt) - 1)
  ctx.emit({ type: 'coldBlastEnded', ticks: STILL, ...nozzleOf(enemy) })
}

/** 바람이 멎어 있는 동안. 주름 찍기와 다음 바람의 예고 */
function rest(
  ctx: SimContext,
  foreman: ForemanState,
  bellows: BellowsState,
  enemy: EnemyState,
): void {
  const { tick, ticks, stage } = bellows
  if (stage === 'still') {
    const at = placeAt('attack.bellowsPress', GREAT_BELLOWS.pressAt)
    if (tick === at) {
      begin(foreman, enemy, 'attack.bellowsPress')
      placeHazard(ctx, foreman, 'attack.bellowsPress', enemy, enemy.facing)
    } else if (tick === GREAT_BELLOWS.pressAt) {
      const { strikeTicks } = bossAttackOf('attack.bellowsPress')
      enterMode(enemy, 'strike')
      startEnemyMotion(enemy, 'attack.bellowsPress.strike', strikeTicks)
    }
  }
  if (tick === ticks - BLAST) {
    // 순환 하나가 큰풀무의 공격 하나다. 막은 그 사이에만 바뀐다
    turnPhase(ctx, foreman, enemy)
    begin(foreman, enemy, 'attack.coldBlast')
    bellows.blast = placeHazard(
      ...([ctx, foreman, 'attack.coldBlast', nozzleOf(enemy), bellows.facing] as const),
    )
  }
  if (tick < ticks - BLAST) return
  turnNozzle(ctx, foreman, bellows, enemy)
  const blast = bellows.blast && ctx.state.hazards.get(bellows.blast)
  if (blast) {
    blast.facing = bellows.facing
    blast.elapsed = Math.min(tick - (ticks - BLAST), blast.total - 1)
  }
  if (tick < ticks) return
  if (bellows.blast && blast) ctx.state.hazards.release(bellows.blast.index)
  bellows.blast = null
  enterStage(bellows, 'blow', BLOW)
  enterMode(enemy, 'strike')
  startEnemyMotion(enemy, 'attack.coldBlast.strike', BLOW)
  ctx.emit({ type: 'coldBlastStarted', facing: bellows.facing, ticks: BLOW, ...nozzleOf(enemy) })
  if (foreman.phase !== 1) return
  const winds = bellows.winds ?? 0
  bellows.winds = winds + 1
  if (winds % GREAT_BELLOWS.helpers.every === 0) callHelpers(ctx, foreman, bellows)
}

/** 어귀 쪽 가장자리에서 비틀쇠가 들어온다. 처치 열기만 주고 보상은 없다 */
function callHelpers(ctx: SimContext, foreman: ForemanState, bellows: BellowsState): void {
  const { enemies, land, player } = ctx.state
  bellows.helpers = bellows.helpers.filter((each) => enemies.get(each))
  const toMouth = angleTo(foreman, entranceOf(ctx, foreman.poi))
  const away = GREAT_BELLOWS.yardRadius - ROOM.inside
  const { count } = GREAT_BELLOWS.helpers
  const beaten = land?.beaten.length ?? 0
  const [level] = enemyLevels(beaten, player.level, tierOf(ctx.state)).common
  for (let i = 0; i < count && bellows.helpers.length < ROOM.most; i++) {
    const side = (i - (count - 1) / 2) * ROOM.apart
    const index = spawnEnemy(ctx, {
      id: 'enemy.shambler',
      x: foreman.x + away * Math.cos(toMouth) - side * Math.sin(toMouth),
      z: foreman.z + away * Math.sin(toMouth) + side * Math.cos(toMouth),
      ...{ medium: GREAT_BELLOWS.medium, level, aware: true, passive: false, fuel: true },
    })
    if (index < 0) return
    bellows.helpers.push({ index, gen: enemies.items[index].gen })
  }
}

/** 12단계. 모루가 식는다 */
export function settleBellows(_: SimContext, { bellows, fighting }: ForemanState): void {
  if (bellows && fighting) coolAnvils(bellows)
}

/** 되돌리거나 꺾을 때 남은 비틀쇠를 거둔다 */
export function leaveBellows(ctx: SimContext): void {
  const { boss, enemies } = ctx.state
  for (const each of boss?.bellows?.helpers ?? []) {
    if (enemies.get(each)) removeEnemy(ctx, each.index)
  }
}
