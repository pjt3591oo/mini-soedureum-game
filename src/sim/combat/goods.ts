// 쓰는 물건의 효과(spec/growth.md의 2.5절). 수와 재사용과 알림은 growth/goodsWork.ts가 한다.
import { GOOD_EFFECTS } from '../../data/goods.ts'
import type { UsableGoodId } from '../../shared/growthIds.ts'
import type { SimContext } from '../context.ts'
import { returnTo } from '../growth/travel.ts'
import type { RunState } from '../pond/run.ts'
import { inColdBlast } from './cold.ts'
import { cleanse, setEffect } from './effects.ts'
import { gainHeat } from './heat.ts'

/** 쓴다. 쓰러졌거나 굳었거나 담그는 중이면 `locked`, 아무 효과가 없으면 `pointless`이고 상태는 그대로다 */
export function applyGood(
  ctx: SimContext,
  run: RunState,
  good: UsableGoodId,
): 'ok' | 'pointless' | 'locked' {
  const { player, boss } = ctx.state
  const { motion } = player
  if (player.health <= 0 || motion === 'dead' || motion === 'stagger' || motion === 'quench') {
    return 'locked'
  }
  switch (good) {
    case 'good.salve':
      if (player.health >= player.healthMax) return 'pointless'
      setEffect(ctx, run, 'boon.salve', GOOD_EFFECTS.salve.ticks)
      return 'ok'
    case 'good.emberLump': {
      const { heat, limit } = GOOD_EFFECTS.emberLump
      const more = Math.min(heat, limit - player.heat)
      if (more <= 0 || player.boil.state !== 'none' || inColdBlast(ctx)) return 'pointless'
      gainHeat(ctx, more)
      return 'ok'
    }
    case 'good.scaleOil':
      setEffect(ctx, run, 'boon.scaleOil', GOOD_EFFECTS.scaleOil.ticks)
      return 'ok'
    case 'good.coldCloth':
      setEffect(ctx, run, 'boon.coldCloth', GOOD_EFFECTS.coldCloth.ticks)
      // 이미 붙은 불도 꺼진다
      cleanse(ctx, run, ['ailment.burn'])
      return 'ok'
    case 'good.whetstone':
      setEffect(ctx, run, 'boon.whetstone', GOOD_EFFECTS.whetstone.ticks)
      return 'ok'
    case 'good.washAsh':
      return cleanse(ctx, run) ? 'ok' : 'pointless'
    case 'good.lampOil':
      setEffect(ctx, run, 'boon.lampOil', GOOD_EFFECTS.lampOil.ticks)
      player.lampMore = GOOD_EFFECTS.lampOil.light
      return 'ok'
    case 'good.returnCord':
      if (boss?.fighting || run.altar || run.delve) return 'locked'
      if (!run.lastTouched) return 'pointless'
      returnTo(ctx, run, run.lastTouched, 'cord')
      return 'ok'
  }
}
