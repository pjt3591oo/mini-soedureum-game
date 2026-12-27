import { hash } from '../../src/shared/hash.ts'
import { type ChainOptions, type Fight, runChain } from './chain.ts'

/** 같은 조건으로 시드만 바꿔 도는 사슬 `from`~`to - 1` */
export interface Job {
  options: Omit<ChainOptions, 'seed' | 'checked'>
  seeds: string
  from: number
  to: number
}

export interface JobResult {
  /** 사슬마다의 판 */
  chains: Fight[][]
  ticks: number
  problems: string[]
}

/** 시드는 계열과 정책에 기대지 않는다. 같은 적의 배치로 견준다 */
export const seedOf = (seeds: string, chain: number): number => hash('bot', seeds, chain)

export function runJob({ options, seeds, from, to }: Job): JobResult {
  const out: JobResult = { chains: [], ticks: 0, problems: [] }
  for (let chain = from; chain < to; chain++) {
    const { fights, ticks, problems } = runChain({ ...options, seed: seedOf(seeds, chain) })
    out.chains.push(fights)
    out.ticks += ticks
    out.problems.push(...problems)
  }
  return out
}
