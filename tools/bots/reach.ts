// 봇이 약공격을 내는 거리와 다가서는 거리. 직업마다 닿는 곳이 다르다.
import { HEADS } from '../../src/data/heads.ts'
import { type HeavyDef, JOBS, jobHead } from '../../src/data/jobs.ts'
import { DEFAULT_JOB } from '../../src/shared/jobs.ts'
import type { SimView } from '../../src/sim/view.ts'
import { shapeReach } from '../../src/sim/world/shapes.ts'

/**
 * `reach`는 셋 가운데 가장 짧은 약공격이고, `stand`는 다가서는 거리다. 멀리 닿는 직업도 담금장이만큼 다가선다.
 * 그래야 담금이 닿고, 벽 너머의 적 앞에 멈춰 서지 않는다
 */
export function reachOf({ player, run }: SimView): { reach: number; stand: number } {
  const { light } = jobHead(run?.job ?? DEFAULT_JOB, player.head)
  const reach = Math.min(...light.map(shapeReach))
  return { reach, stand: Math.min(reach, HEADS[player.head].light[0].radius) }
}
export const heavyOf = ({ run }: SimView): HeavyDef => JOBS[run?.job ?? DEFAULT_JOB].heavy
