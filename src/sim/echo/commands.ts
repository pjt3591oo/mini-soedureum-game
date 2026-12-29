// 되울림의 단계를 시작하는 명령과 벼린 단을 나누는 명령. 거절하면 상태는 그대로다.
import type { EchoCommand } from '../../shared/echo.ts'
import type { RejectReason } from '../../shared/types.ts'
import { resetForeman } from '../ai/foreman.ts'
import { sleepAll } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import { dropFieldEvent } from '../events/fieldEvent.ts'
import { resetAltar } from '../pond/altar.ts'
import { requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import { canTidy } from '../pond/use.ts'
import { resetStreet } from '../street/run.ts'
import { noMastery, spendMastery } from './mastery.ts'
import { canEcho } from './tier.ts'
import { echoLock } from './view.ts'

const TYPES: readonly string[] = [
  'startEcho',
  'spendMastery',
  'resetMastery',
] satisfies EchoCommand['type'][]
export const isEchoCommand = (command: { type: string }): command is EchoCommand =>
  TYPES.includes(command.type)

export function applyEcho(
  ctx: SimContext,
  run: RunState,
  command: EchoCommand,
): RejectReason | null {
  switch (command.type) {
    case 'startEcho':
      return startEcho(ctx, run, command.tier)
    case 'spendMastery': {
      if (!canTidy(ctx)) return 'foe'
      const next = spendMastery(run.growth.mastery, command.mastery, command.points)
      if (typeof next === 'string') return next
      return setMastery(ctx, run, next)
    }
    case 'resetMastery': {
      const { mastery } = run.growth
      if (!mastery) return 'unavailable'
      if (!canTidy(ctx)) return 'foe'
      return setMastery(ctx, run, { ...mastery, points: noMastery() })
    }
  }
}

function setMastery(
  ctx: SimContext,
  run: RunState,
  next: NonNullable<RunState['growth']['mastery']>,
): null {
  run.growth.mastery = next
  refreshGear(ctx.state.player, run)
  requestSave(ctx, run, 'skill')
  return null
}

/**
 * 도편수 셋과 종의 혀, 상자, 정예, 야영지와 굴과 제단의 보상이 돌아온다. 울린 종, 지도, 열린 문, 레벨과 장비는 그대로다.
 * 이야기에서 끝낸 곳(`done`)과 꺾은 도편수(`beaten`)도 그대로 두어 그을음과 문이 되돌아가지 않는다
 */
function startEcho(ctx: SimContext, run: RunState, tier: number): RejectReason | null {
  const { state } = ctx
  const { player, land } = state
  if (!Number.isInteger(tier) || tier < 1) return 'invalid'
  if (!land || !canEcho(run) || player.health <= 0) return 'unavailable'
  const open = run.echo?.open ?? 1
  if (tier > open) return 'unavailable'
  const lock = echoLock(ctx, run)
  if (lock) return lock

  resetForeman(ctx)
  resetAltar(ctx, run)
  dropFieldEvent(ctx, run)
  sleepAll(ctx, land)
  for (const pack of land.packs) Object.assign(pack, { dead: 0, diedAt: -1, cast: null })
  land.deadElites = []
  for (const each of Object.values(run.stage.away)) each.deadElites = []
  land.tier = tier
  resetStreet(ctx, run, tier)
  run.chests = []
  run.spentSpawns = []
  run.yardFalls = 0
  delete run.otherFalls
  delete run.tongueAct
  run.echo = { tier, open, beaten: [], sites: [], named: [], ticks: 0, kills: 0 }
  player.health = player.healthMax
  player.flask.charges = player.flask.max
  ctx.emit({ type: 'echoStarted', tier, x: player.x, z: player.z })
  requestSave(ctx, run, 'echo')
  return null
}
