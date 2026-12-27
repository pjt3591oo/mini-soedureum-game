import { hash } from '../../shared/hash.ts'

/** 시드로 섞은 목록 */
export const shuffled = <T extends string>(ids: readonly T[], seed: number): T[] =>
  [...ids].sort((a, b) => hash(seed, a) - hash(seed, b) || (a < b ? -1 : 1))
