// 뜨임(01의 5.3절). 걸린 것은 `player.tempers`에 마지막으로 얻은 순서대로 있다.
import { TEMPERS } from '../../data/mediums.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { TemperKind } from '../../shared/ids.ts'
import type { SimContext } from '../context.ts'
import type { Temper } from '../player/playerState.ts'

/** 묵은 숫돌을 달면 뜨임이 이만큼 맞을 때까지 이어진다(02의 13절) */
export const WEAR_HITS = 3

/** 칸보다 많으면 가장 오래된 것부터 뺀다. 문양을 바꾼 뒤에 부른다 */
export function trimTempers(ctx: SimContext): void {
  const { player } = ctx.state
  while (player.tempers.length > player.rules.temperSlots) {
    ctx.emit({ type: 'temperEnded', kind: player.tempers[0].kind })
    player.tempers = player.tempers.slice(1)
  }
}

/** 묵은 숫돌. 적의 공격에 다칠 때마다 걸린 뜨임이 모두 닳는다. 장판의 불에는 닳지 않는다 */
export function wearTempers(ctx: SimContext): void {
  const { player } = ctx.state
  if (player.rules.temperWear !== 'hits') return
  for (const temper of player.tempers) {
    temper.hits = (temper.hits ?? WEAR_HITS) - 1
    temper.left01 = temper.hits / WEAR_HITS
    if (temper.hits <= 0) ctx.emit({ type: 'temperEnded', kind: temper.kind })
  }
  player.tempers = player.tempers.filter(({ hits }) => hits !== 0)
}

/** 같은 종류는 높은 단계를 남기고 시간을 새로 센다. 칸이 차면 가장 오래된 것을 뺀다 */
export function gainTemper(ctx: SimContext, kind: TemperKind, stage: 1 | 2 | 3): void {
  const { player } = ctx.state
  const { temperSlots, temperStageCap, temperWear } = player.rules
  const ticks = Math.round(player.rules.temperTicks * (1 + (player.gear?.temperTime ?? 0)))
  const got = Math.min(stage, temperStageCap) as 1 | 2 | 3
  const same = player.tempers.find((each) => each.kind === kind)
  const kept = same && same.stage > got ? same.stage : got
  const others = player.tempers.filter((each) => each !== same)
  while (others.length >= temperSlots) {
    const [oldest] = others.splice(0, 1)
    ctx.emit({ type: 'temperEnded', kind: oldest.kind })
  }
  const temper: Temper = { kind, stage: kept, left: ticks, total: ticks, left01: 1 }
  if (temperWear === 'hits') temper.hits = WEAR_HITS
  others.push(temper)
  player.tempers = others
  ctx.emit({ type: 'temperGained', kind, stage: kept })
}

/** 2단계. 질김의 회복과 남은 시간. 플레이어의 시간이라 슬로모에도 느려지지 않는다 */
export function tickTempers(ctx: SimContext): void {
  const { player } = ctx.state
  if (player.tempers.length === 0 || player.health <= 0) return
  const wearsByHits = player.rules.temperWear === 'hits'
  let ended = false
  for (const temper of player.tempers) {
    if (wearsByHits) temper.hits ??= WEAR_HITS
    else delete temper.hits
    // 맞을 때까지 이어지는 질김이 쉬는 동안 생명을 거저 채우지 않는다
    if (temper.kind === 'tough' && !(wearsByHits && ctx.state.safe)) {
      const healed = (TEMPERS.tough[temper.stage - 1] * player.healthMax) / TICKS_PER_SEC
      player.health = Math.min(player.health + healed, player.healthMax)
    }
    if (wearsByHits) {
      temper.left01 = (temper.hits ?? WEAR_HITS) / WEAR_HITS
      continue
    }
    temper.left -= 1
    temper.left01 = Math.min(temper.left / temper.total, 1)
    if (temper.left > 0) continue
    ended = true
    ctx.emit({ type: 'temperEnded', kind: temper.kind })
  }
  if (ended) player.tempers = player.tempers.filter(({ left }) => left > 0)
}
