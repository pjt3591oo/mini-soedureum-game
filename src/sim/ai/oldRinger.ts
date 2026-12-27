// 옛 종지기의 싸움(02의 10.8절). 박자 고리, 마당의 종 셋, 2막의 떨어지는 종과 쥐떼. 시계는 모두 세계 틱이다.
import { bossAttackOf } from '../../data/bosses.ts'
import { OLD_RINGER } from '../../data/oldRinger.ts'
import { bandAtLeast } from '../../data/player.ts'
import type { WorldLayout } from '../../data/world/worldDef.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleDelta, angleTo, distance, toRadians } from '../../shared/math.ts'
import type { Shape, Vec2 } from '../../shared/types.ts'
import { hasStatus } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { overlapsShape } from '../world/shapes.ts'
import { enterMode, insideFrame, startEnemyMotion } from './attacks.ts'
import {
  begin,
  dropAttack,
  holdYard,
  passStage,
  placeHazard,
  stayGroggy,
  tickBody,
  turnPhase,
} from './bossMoves.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState, RingerState } from './foremanState.ts'
import { tollTicks } from './ringerBeat.ts'
import { spawnEnemy } from './spawn.ts'
import { approach, stand } from './steer.ts'

const { bells: BELLS, bands: BANDS, tolls: TOLLS, fall: FALL, rats: RATS } = OLD_RINGER
const TOLL = bossAttackOf('attack.tollRing')
/** 싸움이 열리고 첫 박자까지 */
const FIRST_TOLL = 150

/** 배치에 놓인 마당의 종 */
const bellsOf = (layout: WorldLayout | undefined): Vec2[] =>
  (layout?.heatables ?? []).filter(({ kind }) => kind === 'ringerBell').map(({ at }) => at)

/** 싸움이 열린 틱에 한 번 */
export function startRinger(ctx: SimContext, foreman: ForemanState): void {
  foreman.ringer = {
    ...{ tolls: 0, tollAt: FIRST_TOLL, turns: 0, order: [], gap: 0, beat: 0, sinceBeat: 0 },
    ...{ fallAt: 0, ratsAt: 0, ratsCalled: 0 },
    bells: bellsOf(ctx.world.land?.layout).map(({ x, z }) => ({
      ...{ x, z, readyAt: 0, rest: 1, waveLeft: 0, waveTicks: 0, dropAt: 0, fallen: false },
    })),
  }
}

/** 5단계(세계 틱) */
export function thinkRinger(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { ringer } = foreman
  if (!ringer) return
  if (stayGroggy(ctx, foreman, enemy)) {
    delete enemy.open
    hush(ringer)
    return
  }
  if (enemy.frozen) return
  tickBody(enemy)
  if (enemy.open) {
    enemy.moveX = 0
    enemy.moveZ = 0
    return
  }
  // 흔들림이 막 가셨다
  if (!foreman.attack && enemy.mode === 'recover') {
    enemy.restLeft = Math.max(enemy.restLeft, 30)
    enterMode(enemy, 'chase')
  }
  if (foreman.attack) {
    const isToll = foreman.attack === 'attack.tollRing'
    const strike = (ringer.order.length - 1) * ringer.gap + TOLL.strikeTicks
    if (!passStage(foreman, enemy, isToll ? { strike } : {})) return
    if (isToll) {
      hush(ringer)
      ringer.tollAt = foreman.clock + OLD_RINGER.tollEvery[foreman.phase]
    }
  }
  if (foreman.phase === 0) {
    turnPhase(ctx, foreman, enemy)
    if (enemy.health01 <= 0.5) dropBells(ctx, foreman, ringer)
  }
  if (ctx.state.player.health <= 0) {
    stand(enemy)
    return
  }
  if (enemy.restLeft === 0 && startAttack(ctx, foreman, ringer, enemy)) return
  approach(ctx, foreman.target.index, OLD_RINGER.stopGap)
  holdYard(foreman, enemy, OLD_RINGER.yardRadius)
}

function hush(ringer: RingerState): void {
  if (ringer.order.length === 0) return
  ringer.order = []
  ringer.beat = 0
  ringer.sinceBeat = 0
}

function startAttack(
  ctx: SimContext,
  foreman: ForemanState,
  ringer: RingerState,
  enemy: EnemyState,
): boolean {
  const { player } = ctx.state
  if (foreman.clock >= ringer.tollAt && distance(player, enemy) <= OLD_RINGER.yardRadius) {
    toll(ctx, foreman, ringer, enemy)
    return true
  }
  if (!insideFrame(player, enemy)) return false
  const { reach, aimDegrees } = OLD_RINGER
  const gap = distance(enemy, player) - enemy.radius
  const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
  // 붙어 있으면 두 번 휘두르고 한 번 던진다
  const casts = gap > reach.swing || ringer.turns % 3 === 2
  if (gap > reach.cast || off > toRadians(casts ? aimDegrees.cast : aimDegrees.swing)) return false
  ringer.turns += 1
  const attack = casts ? 'attack.bellCast' : 'attack.bellSwing'
  begin(foreman, enemy, attack)
  placeHazard(ctx, foreman, attack, enemy, enemy.facing)
  return true
}

/** 고리 넷 가운데 박마다 하나씩. 예고는 한꺼번에 뜨고 저마다 제 박에 찬다 */
function toll(
  ctx: SimContext,
  foreman: ForemanState,
  ringer: RingerState,
  enemy: EnemyState,
): void {
  const { order, gap } = TOLLS[ringer.tolls % TOLLS.length]
  ringer.tolls += 1
  ringer.order = [...order]
  ringer.gap = gap
  ringer.beat = 0
  ringer.sinceBeat = 0
  begin(foreman, enemy, 'attack.tollRing')
  const { x, z } = enemy
  order.forEach((band, beat) => {
    const [inner, radius] = BANDS[band]
    placeHazard(ctx, foreman, 'attack.tollRing', enemy, enemy.facing, tollTicks(beat, gap), {
      shape: { kind: 'circle', radius },
      ...(inner > 0 && { inner }),
    })
  })
  ctx.emit({ type: 'tollStarted', order: [...order], gap, ticks: TOLL.windupTicks, x, z })
}

// ── 마당의 종 ──

/** 8단계. 휘두름이 닿은 종이 운다. 적열이 넘고 쉬고 있지 않으면 소리가 보스에게 되돌아간다. 닿았으면 true다 */
export function strikeRingerBells(
  { state, emit }: SimContext,
  shape: Shape,
  facing: number,
  heavy: boolean,
): boolean {
  const { boss, player } = state
  const { ringer } = boss ?? {}
  const body = boss && state.enemies.get(boss.target)
  if (!boss?.fighting || !ringer || !body) return false
  let struck = false
  ringer.bells.forEach((bell, index) => {
    const at = { x: bell.x, z: bell.z }
    if (!overlapsShape(shape, player.x, player.z, facing, at.x, at.z, BELLS.radius)) return
    struck = true
    const rang = bandAtLeast(player.band, 'red') && boss.clock >= bell.readyAt
    let ticks = 0
    if (rang) {
      ticks = Math.max(Math.ceil((distance(at, body) / BELLS.waveSpeed) * TICKS_PER_SEC), 1)
      bell.waveLeft = ticks
      bell.waveTicks = ticks
      bell.rest = BELLS.restTicks[boss.phase]
      bell.readyAt = boss.clock + bell.rest
    }
    const to = { toX: body.x, toZ: body.z }
    emit({ type: 'ringerBellStruck', index, rang, heavy, facing, ...to, ticks, ...at })
  })
  return struck
}

/** 되돌아간 소리가 닿았다. 하던 공격이 끊기고 잠깐 드러난다. 주저앉아 있으면 더할 것이 없다 */
function shake(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  if (hasStatus(enemy, 'status.groggy') || enemy.mode === 'disabled') return
  dropAttack(ctx, foreman)
  if (foreman.ringer) {
    if (foreman.ringer.order.length > 0) {
      foreman.ringer.tollAt = foreman.clock + OLD_RINGER.tollEvery[foreman.phase]
    }
    hush(foreman.ringer)
  }
  const ticks = BELLS.openTicks
  enemy.open = ticks
  enemy.moveX = 0
  enemy.moveZ = 0
  enterMode(enemy, 'recover')
  startEnemyMotion(enemy, 'shaken', ticks)
  ctx.emit({ type: 'bossOpened', boss: foreman.boss, ticks, x: enemy.x, z: enemy.z })
}

/** 10단계(세계 틱). 싸움의 시계, 되돌아가는 소리, 떨어지는 종, 쥐떼 */
export function tickRinger(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { ringer } = foreman
  if (!ringer || ctx.state.player.health <= 0) return
  foreman.clock += 1
  const { clock } = foreman
  if (ringer.order.length > 0 && !enemy.frozen) ringer.sinceBeat += 1
  ringer.bells.forEach((bell, index) => {
    const at = { x: bell.x, z: bell.z }
    if (bell.waveLeft > 0 && --bell.waveLeft === 0) shake(ctx, foreman, enemy)
    if (clock === bell.readyAt) ctx.emit({ type: 'ringerBellReady', index, ...at })
    if (bell.dropAt > 0 && clock >= bell.dropAt) {
      bell.dropAt = 0
      bell.fallen = true
      ctx.emit({ type: 'ringerBellFell', index, ...at })
    }
  })
  if (foreman.phase === 0) return
  if (clock >= ringer.fallAt) {
    ringer.fallAt = clock + FALL.every
    rainBells(ctx, foreman)
  }
  if (clock >= ringer.ratsAt) {
    ringer.ratsAt = clock + RATS.every
    callRats(ctx, foreman, ringer)
  }
}

/** 2막에 들 때 한 번. 매단 종이 제자리에 떨어진다 */
function dropBells(ctx: SimContext, foreman: ForemanState, ringer: RingerState): void {
  const ticks = bossAttackOf('attack.bellFall').windupTicks
  for (const bell of ringer.bells) {
    placeHazard(ctx, foreman, 'attack.bellFall', bell, 0)
    bell.dropAt = foreman.clock + ticks
  }
  ringer.fallAt = foreman.clock + FALL.every
  ringer.ratsAt = foreman.clock + ticks
}

/** 하나는 플레이어의 발밑, 나머지는 그 곁이다. 흔들리거나 주저앉은 동안에는 떨어지지 않는다 */
function rainBells(ctx: SimContext, foreman: ForemanState): void {
  const enemy = ctx.state.enemies.get(foreman.target)
  if (!enemy || enemy.open || hasStatus(enemy, 'status.groggy')) return
  const { player } = ctx.state
  for (let i = 0; i < FALL.count; i++) {
    const turn = foreman.clock * 0.7
    const away = i * FALL.apart
    const at = { x: player.x + away * Math.cos(turn), z: player.z + away * Math.sin(turn) }
    if (distance(at, foreman) > OLD_RINGER.yardRadius) continue
    placeHazard(ctx, foreman, 'attack.bellFall', at, 0)
  }
}

/** 마당의 한쪽에서 쥐떼가 쏟아져 들어온다. 보상이 없는 떼라 함께 거둔다 */
function callRats(ctx: SimContext, foreman: ForemanState, ringer: RingerState): void {
  const { enemies, player } = ctx.state
  foreman.swarms = foreman.swarms.filter((each) => enemies.get(each))
  const wanted = ringer.ratsCalled === 0 ? RATS.first : RATS.more
  const count = Math.min(wanted, RATS.most - foreman.swarms.length)
  // 부를 때마다 플레이어의 맞은편에서 조금씩 돌아 나온다
  const side = angleTo(player, foreman) + ringer.ratsCalled * 1.9
  ringer.ratsCalled += 1
  let came = 0
  for (let i = 0; i < count; i++) {
    const turn = side + ((i % 5) - 2) * 0.09
    const away = RATS.away + Math.floor(i / 5) * 0.9
    const index = spawnEnemy(ctx, {
      ...{ id: 'enemy.crucibleRat', medium: OLD_RINGER.medium, level: foreman.level },
      ...{ x: foreman.x + away * Math.cos(turn), z: foreman.z + away * Math.sin(turn) },
      ...{ aware: true, passive: false, minor: true, fuel: true },
    })
    if (index < 0) break
    foreman.swarms.push({ index, gen: enemies.items[index].gen })
    came += 1
  }
  if (came === 0) return
  const at = {
    x: foreman.x + RATS.away * Math.cos(side),
    z: foreman.z + RATS.away * Math.sin(side),
  }
  ctx.emit({
    ...{ type: 'bossShed', boss: foreman.boss, piece: 'enemy.crucibleRat', count: came },
    ...at,
  })
}
