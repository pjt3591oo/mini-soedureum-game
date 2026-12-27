import { isBossAttack } from '../../data/bosses.ts'
import { attackOf, PULL_TO } from '../../data/enemies.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { angleTo, distance } from '../../shared/math.ts'
import { wallBetween } from '../ai/attacks.ts'
import { resolveBossHazard } from '../ai/bossMoves.ts'
import { pourOil } from '../ai/cauldronKeeper.ts'
import { burstSparker, tickDeepFoes } from '../ai/deepFoes.ts'
import { tickForeman } from '../ai/foreman.ts'
import { cancelHazard, rolledOut } from '../ai/hazards.ts'
import { fireShot, fireVolleys, resolveShots } from '../ai/projectiles.ts'
import { layLanding, pullOf, tickStreetFoes } from '../ai/streetFoes.ts'
import { flyBodies } from '../combat/fling.ts'
import { loseHeat } from '../combat/heat.ts'
import { slowByStake, stakeStruck } from '../combat/stake.ts'
import { isDisabled } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { isDelveHazard } from '../delve/hazards.ts'
import { hitPlayer } from '../player/hurt.ts'
import { resolveEcho } from '../pond/echo.ts'
import { overlapsShape } from '../world/shapes.ts'

/**
 * 10단계(세계 틱). 예고를 진행하고 다 찬 것을 한 번 판정한다(06의 6.2절).
 * 같은 틱의 8·9단계에서 주인이 죽거나 끊겼으면 판정 없이 지운다. 주인이 멈춰 있으면 예고도 멈춘다.
 */
export function resolveEnemyHits(ctx: SimContext): void {
  const { hazards, enemies, player } = ctx.state
  tickForeman(ctx)
  tickDeepFoes(ctx)
  tickStreetFoes(ctx)
  flyBodies(ctx)
  // 이 틱에 옮긴 침부터 판정한다. 새로 쏜 것은 다음 틱에 난다
  resolveShots(ctx)
  for (let index = 0; index < hazards.items.length; index++) {
    const hazard = hazards.items[index]
    if (!hazard.alive) continue
    const { attack, shape, x, z, facing, ground, damage, inner } = hazard
    if (attack === 'elite.echoing' || attack === 'foe.slagPuddle' || isDelveHazard(attack)) {
      resolveEcho(ctx, index)
      continue
    }
    if (isBossAttack(attack)) {
      if (resolveBossHazard(ctx, index) && attack === 'attack.oilPour') pourOil(ctx, hazard)
      continue
    }
    if (!shape) continue
    const ref = { index, gen: hazard.gen }
    const owner = hazard.owner && enemies.get(hazard.owner)
    if (!owner?.isTarget || isDisabled(owner)) {
      cancelHazard(ctx, ref)
      if (owner) owner.hazard = null
      continue
    }
    if (owner.frozen) continue
    hazard.elapsed += 1
    if (hazard.elapsed < hazard.total) continue
    const { travel, projectile, knockback, chill } = attackOf(attack)
    if (projectile) {
      owner.hazard = null
      hazards.release(index)
      fireShot(ctx, owner, attack)
      continue
    }

    const reached =
      (overlapsShape(shape, x, z, facing, player.x, player.z, PLAYER_RADIUS) ||
        rolledOut(player, hazard)) &&
      !(inner !== undefined && distance(hazard, player) <= inner) &&
      !wallBetween(ctx.world, owner, player)
    // 돌진하던 몸은 이미 플레이어를 지났을 수 있다. 맞은 방향은 돌진한 방향이다
    const from = travel ? facing : angleTo(owner, player)
    const by = hazard.owner
    // 사슬은 때린 쪽의 앞까지 끌어온다. 이미 그보다 가까우면 그대로다
    const chain =
      attack === 'attack.chainPull' ? Math.min(PULL_TO - distance(owner, player), 0) : knockback
    const shove = attack === 'attack.handGrab' ? pullOf(owner, player) : chain
    const blow = { damage, level: owner.level, facing: from, ground, knockback: shove, by, attack }
    // 사슬이면 끄는 성질의 것이다. 되울림의 정예는 그것이 둘째일 수 있다
    const elite = attack === 'attack.chainPull' ? 'elite.pulling' : owner.elite
    const hit = reached && hitPlayer(ctx, { ...blow, elite }) === 'hit'
    if (hit && chill) loseHeat(ctx, chill)
    if (stakeStruck(ctx, shape, x, z, facing)) slowByStake(owner)
    owner.missed = !hit
    owner.hazard = null
    delete hazard.inner
    hazards.release(index)
    if (attack === 'attack.sparkerBurst') burstSparker(ctx, owner)
    if (attack === 'attack.sweepDrop') layLanding(ctx, { x, z }, owner.level)
    ctx.emit({
      ...{ type: 'attackStruck', hazard: ref, attack, shape, x, z, facing, ground, hit },
      ...(inner !== undefined && { inner }),
    })
  }
  fireVolleys(ctx)
}
