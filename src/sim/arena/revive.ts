import { PLAYER_RADIUS, ROLL } from '../../data/player.ts'
import { countFall, entranceOf, resetForeman } from '../ai/foreman.ts'
import { removeEnemy } from '../ai/spawn.ts'
import { sleepAll } from '../ai/wake.ts'
import { setHeat } from '../combat/heat.ts'
import { dropBoons } from '../combat/learnedSkills.ts'
import type { SimContext } from '../context.ts'
import { gateStand } from '../delve/offer.ts'
import { closeDelve, tellLeft } from '../delve/run.ts'
import { dropFieldEvent } from '../events/fieldEvent.ts'
import { clearInput } from '../player/intent.ts'
import { endMotion } from '../player/motion.ts'
import { LONG_AGO } from '../player/playerState.ts'
import { resetAltar } from '../pond/altar.ts'
import { returnSpot } from '../pond/run.ts'
import { firstWave } from '../state.ts'
import { streetIn, streetSpot } from '../street/state.ts'
import { landPlayer } from '../systems/moveAll.ts'
import { placeBody } from '../world/collide.ts'
import { landHere } from '../world/land.ts'

/** 마지막에 닿은 곁종이나 시작한 자리나 도편수 터의 어귀에서 가득 찬 몸으로 일어나고, 전투 방은 첫 판부터 다시 연다(06의 17.3절). 무리는 잠들 뿐 죽은 적이 돌아오지 않는다 */
export function revivePlayer(ctx: SimContext): void {
  const { state, world } = ctx
  const { player, enemies, hazards, fields, projectiles } = state
  // 도편수와 싸우다 쓰러졌으면 터의 어귀에서 일어난다
  const delve = state.run?.delve
  const street = streetIn(state.run)
  const entrance = !delve && state.boss?.fighting ? entranceOf(ctx, state.boss.poi) : null
  if (entrance && state.run && state.boss) countFall(state.run, state.boss.boss)
  // 굴에서 쓰러지면 판이 끝나고 입구 앞에서 일어난다
  const result = state.run ? closeDelve(ctx, state.run, true) : null
  if (state.run) dropFieldEvent(ctx, state.run)
  resetForeman(ctx)
  if (state.run) resetAltar(ctx, state.run)
  const here = landHere(state)
  if (here) sleepAll(ctx, here)
  for (let i = 0; i < enemies.items.length; i++) if (enemies.items[i].alive) removeEnemy(ctx, i)
  for (const pool of [hazards, projectiles]) {
    for (let i = 0; i < pool.items.length; i++) pool.release(i)
  }
  for (let i = 0; i < fields.items.length; i++) {
    const field = fields.items[i]
    if (!field.alive) continue
    fields.release(i)
    const { kind, owner, x, z, gen } = field
    ctx.emit({ type: 'fieldEnded', field: { index: i, gen }, kind, owner, x, z })
  }

  const spot =
    entrance ??
    (delve ? gateStand(delve.gate) : null) ??
    // 거리에서 쓰러지면 거리의 종이나 계단 앞이다
    (street ? streetSpot(street) : null) ??
    (world.land && state.run
      ? returnSpot(world.land.layout, state.run.lastTouched)
      : world.def.start)
  player.x = spot.x
  player.z = spot.z
  if (world.land) placeBody(world, player, PLAYER_RADIUS)
  landPlayer(ctx)
  player.health = player.healthMax
  clearInput(player)
  endMotion(player)
  player.motionTick = 0
  player.freezeTicks = 0
  player.frozen = false
  player.staggerLater = 0
  player.steadyLeft = 0
  player.pulses = []
  if (state.run) dropBoons(ctx, state.run)
  player.tempers = []
  player.boil.state = 'none'
  player.boil.left01 = 0
  player.boilLeft = 0
  player.quenchTarget = null
  if (state.run) {
    // 싸움이 끝난 자리로 돌아왔으니 숨 고를 것이 없다
    player.hitAt = LONG_AGO
    player.hurtAt = LONG_AGO
  }
  setHeat(ctx, 0)
  player.heatDebt = 0
  player.rollCharges = ROLL.charges
  player.rollRecharge = 0
  player.flask.charges = player.flask.max
  player.flaskLock = 0
  for (const skill of player.skills) skill.cooldownLeft = 0
  delete player.benched
  state.slowmoLeft = 0
  if (world.arena) {
    const held = state.wave?.held ?? false
    state.wave = { ...firstWave(world.arena.firstWaveTicks), held }
  }
  ctx.emit({ type: 'revived', x: player.x, z: player.z })
  if (result && state.run) tellLeft(ctx, state.run, result)
}
