// 덕의 효과(02의 8.7절). 벌의 효과처럼 치명타도 열기도 유예도 없고 이름쇠와 벌과 갈래의 훅을 부르지 않는다.
import { BLESSING, powerAt } from '../../data/endless.ts'
import { enemyOf } from '../../data/enemies.ts'
import type { BlessingId } from '../../shared/goals.ts'
import { angleTo } from '../../shared/math.ts'
import type { HitSource, Shape, Vec2 } from '../../shared/types.ts'
import { damageEnemy, playerPower, takenFactor } from '../combat/damage.ts'
import { nearest } from '../combat/setWork.ts'
import { addStatus } from '../combat/status.ts'
import { hitShape } from '../combat/uniqueWork.ts'
import type { SimContext } from '../context.ts'
import { stackOf } from './build.ts'
import { rested } from './hear.ts'
import type { BlessingDue, EndlessState } from './state.ts'

interface Blast {
  shape: Shape
  x: number
  z: number
  facing: number
  power: number
}
function blast(ctx: SimContext, blessing: BlessingId, { shape, x, z, facing, power }: Blast): void {
  ctx.emit({ type: 'blessingFired', blessing, x, z, shape, facing })
  hitShape(ctx, { shape, x, z, facing, power, source: 'field' })
}

/** 적 하나를 친다. `amount`를 주지 않으면 `power`로 셈한다 */
function strike(
  ctx: SimContext,
  blessing: BlessingId,
  from: Readonly<Vec2>,
  index: number,
  power: number,
): void {
  const { player, enemies } = ctx.state
  const enemy = enemies.items[index]
  const { x, z, gen } = enemy
  const facing = angleTo(from, enemy)
  ctx.emit({
    ...{ type: 'blessingFired', blessing, x, z, facing },
    ...{ from: { x: from.x, z: from.z }, target: { index, gen } },
  })
  const amount = power * playerPower(player) * takenFactor(player, enemy)
  const source: HitSource = 'field'
  damageEnemy(ctx, index, { amount, source, step: 0, critical: false, facing })
}

const circle = (radius: number): Shape => ({ kind: 'circle', radius })

/** 8단계(플레이어 틱). 쉬는 시간을 줄이고 다 된 것을 터뜨린다 */
export function tickBlessings(ctx: SimContext): void {
  const { player, run } = ctx.state
  const endless = run?.delve?.endless
  if (!endless || endless.blessings.length === 0) return
  const { work } = endless
  for (const id of Object.keys(work.wait) as BlessingId[]) {
    const left = (work.wait[id] ?? 0) - 1
    if (left > 0) work.wait[id] = left
    else delete work.wait[id]
  }
  if (player.health <= 0) {
    work.due = []
    return
  }
  tickAround(ctx, endless)
  if (work.due.length === 0) return
  for (const each of work.due) each.left -= 1
  const now = work.due.filter(({ left }) => left <= 0)
  work.due = work.due.filter(({ left }) => left > 0)
  for (const due of now) fire(ctx, endless, due)
}

/** 스스로 도는 셋 */
function tickAround(ctx: SimContext, endless: EndlessState): void {
  const { player } = ctx.state
  const { x, z, facing } = player
  const { orbitShards, coldBreath, ironRain } = BLESSING
  const shards = stackOf(endless, 'blessing.orbitShards')
  if (shards > 0 && !endless.work.wait['blessing.orbitShards']) {
    const { radius, every } = orbitShards
    if (nearest(ctx, player, radius, 1).length > 0) {
      rested(endless, 'blessing.orbitShards', every)
      const power = powerAt(orbitShards, shards)
      blast(ctx, 'blessing.orbitShards', { shape: circle(radius), x, z, facing, power })
    }
  }
  const cold = stackOf(endless, 'blessing.coldBreath')
  if (cold > 0 && !endless.work.wait['blessing.coldBreath']) {
    const { radius, ticks, more, every } = coldBreath
    const found = nearest(ctx, player, radius, Number.POSITIVE_INFINITY)
    if (found.length > 0) {
      rested(endless, 'blessing.coldBreath', every)
      const blessing = 'blessing.coldBreath'
      ctx.emit({ type: 'blessingFired', blessing, x, z, shape: circle(radius), facing })
      for (const index of found)
        addStatus(ctx.state.enemies.items[index], 'status.stun', ticks + more * (cold - 1))
    }
  }
  const rain = stackOf(endless, 'blessing.ironRain')
  const { kills, reach, count, every } = ironRain
  if (rain > 0 && endless.work.rain >= kills && !endless.work.wait['blessing.ironRain']) {
    const found = nearest(ctx, player, reach, count)
    if (found.length === 0) return
    rested(endless, 'blessing.ironRain', every)
    endless.work.rain = 0
    const spots = found.map((index) => {
      const enemy = ctx.state.enemies.items[index]
      return { x: enemy.x, z: enemy.z }
    })
    const power = powerAt(ironRain, rain)
    for (const at of spots)
      blast(ctx, 'blessing.ironRain', { shape: circle(ironRain.radius), ...at, facing: 0, power })
  }
}

function fire(ctx: SimContext, endless: EndlessState, due: BlessingDue): void {
  const { player, enemies } = ctx.state
  const { id, target, ...at } = due
  const { x, z, facing } = at
  const stack = stackOf(endless, id)
  const others = (reach: number, count: number) =>
    nearest(
      ctx,
      at,
      reach,
      count,
      (enemy, index) => index !== target?.index || enemy.gen !== target.gen,
    )
  switch (id) {
    case 'blessing.groundSplit': {
      const { length, width } = BLESSING.groundSplit
      const shape = { kind: 'lane', length, width } as const
      blast(ctx, id, { shape, x, z, facing, power: powerAt(BLESSING.groundSplit, stack) })
      return
    }
    case 'blessing.corpseBlast': {
      const shape = circle(BLESSING.corpseBlast.radius)
      blast(ctx, id, { shape, x, z, facing, power: powerAt(BLESSING.corpseBlast, stack) })
      return
    }
    case 'blessing.hotStep': {
      const shape = circle(BLESSING.hotStep.radius)
      blast(ctx, id, { shape, x, z, facing, power: powerAt(BLESSING.hotStep, stack) })
      return
    }
    case 'blessing.wideQuench': {
      const shape = circle(BLESSING.wideQuench.radius)
      blast(ctx, id, { shape, x, z, facing, power: powerAt(BLESSING.wideQuench, stack) })
      return
    }
    // 아래 셋은 터질 때 선 자리의 둘레다
    case 'blessing.skillEcho':
    case 'blessing.thornPlate':
    case 'blessing.boilingFlask': {
      const def = {
        'blessing.skillEcho': BLESSING.skillEcho,
        'blessing.thornPlate': BLESSING.thornPlate,
        'blessing.boilingFlask': BLESSING.boilingFlask,
      }[id]
      const here = { x: player.x, z: player.z, facing: player.facing }
      blast(ctx, id, { shape: circle(def.radius), ...here, power: powerAt(def, stack) })
      return
    }
    case 'blessing.leapingSpark': {
      const { reach, count } = BLESSING.leapingSpark
      for (const index of others(reach, count))
        strike(ctx, id, at, index, powerAt(BLESSING.leapingSpark, stack))
      return
    }
    case 'blessing.splitEdge':
      for (const index of others(BLESSING.splitEdge.reach, 1))
        strike(ctx, id, at, index, powerAt(BLESSING.splitEdge, stack))
      return
    case 'blessing.dodgeStorm': {
      const { reach, count } = BLESSING.dodgeStorm
      for (const index of nearest(ctx, player, reach, count))
        strike(ctx, id, player, index, powerAt(BLESSING.dodgeStorm, stack))
      return
    }
    case 'blessing.finalBlow': {
      const enemy = target && enemies.get(target)
      if (!target || !enemy?.isTarget || enemyOf(enemy.id).boss) return
      ctx.emit({ type: 'blessingFired', blessing: id, x: enemy.x, z: enemy.z, facing, target })
      const amount = enemy.health
      damageEnemy(ctx, target.index, {
        ...{ amount, source: 'execute', step: 0, critical: false, facing },
      })
      return
    }
  }
}

/** 마지막 숯. 쓰러질 틱에 부른다. 버텼으면 true다 */
export function holdLast(ctx: SimContext): boolean {
  const { player, run } = ctx.state
  const endless = run?.delve?.endless
  const { health, steady } = BLESSING.lastCoal
  if (!endless || (endless.held ?? 0) >= stackOf(endless, 'blessing.lastCoal')) return false
  endless.held = (endless.held ?? 0) + 1
  player.health = health * player.healthMax
  player.steadyLeft = steady
  const { x, z } = player
  ctx.emit({ type: 'blessingFired', blessing: 'blessing.lastCoal', x, z })
  return true
}
