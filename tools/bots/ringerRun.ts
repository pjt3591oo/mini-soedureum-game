// 옛 종지기 한 판. 마당으로 걸어 들어가 싸움을 연다. 불변식과 맞은 공격과 종을 친 수를 함께 센다.
import type { JobId } from '../../src/shared/jobs.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { HANDS, type HandId } from './bot.ts'
import { deepSave, openDeep } from './deepRun.ts'
import { DEEP_YARD } from './deepWorld.ts'
import { createKeeperBot } from './keeperBot.ts'
import { withLearned } from './learned.ts'

export interface RingerRunOptions {
  world: GeneratedWorld
  job: JobId
  seed: number
  hand?: HandId
  /** 거리에 닿는 완주보다 둘쯤 낮다 */
  level?: number
}

/** 6분. 이보다 길면 진 것으로 친다 */
const MAX_TICKS = 21_600

export function runRinger({ world, job, seed, hand = 'standard', level = 10 }: RingerRunOptions) {
  const it = openDeep(world, { ...deepSave(job, level, 'stage.sunkenStreet'), runSeed: seed })
  const { center } = DEEP_YARD
  const boss = 'boss.oldRinger'
  const bot = withLearned(createKeeperBot({ hand: HANDS[hand], plan: 'often', seed, center, boss }))
  const hurt: Record<string, number> = {}
  const counts: Record<string, number> = {}
  let won = false
  let rang = 0
  let ticks = 0
  for (; ticks < MAX_TICKS && !won && it.player.health > 0; ticks++) {
    for (const event of it.step(bot(it.sim.view))) {
      counts[event.type] = (counts[event.type] ?? 0) + 1
      if (event.type === 'attackStruck' && event.hit) {
        hurt[event.attack] = (hurt[event.attack] ?? 0) + 1
      }
      if (event.type === 'ringerBellStruck' && event.rang) rang += 1
      if (event.type === 'bossSlain') won = true
    }
  }
  const { view } = it.sim
  return {
    ...{ won, ticks, rang, hurt, counts, problems: it.problems, save: it.sim.exportSave() },
    health01: view.player.health / view.player.healthMax,
    bossHealth01: won ? 0 : (view.boss?.health01 ?? 1),
  }
}
