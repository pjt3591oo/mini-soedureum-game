// 난수 스트림(06의 5.1절).
// 생성기는 David Blackman과 Sebastiano Vigna의 xoshiro128**이다.
// 출처: https://prng.di.unimi.it/xoshiro128starstar.c (퍼블릭 도메인, CC0)
import { WORLD_SEED } from './constants.ts'
import { finalize32, hash } from './hash.ts'

/** 32비트 정수 넷. 저장하고 해시할 수 있도록 평범한 객체로 둔다 */
export interface RngState {
  a: number
  b: number
  c: number
  d: number
}

/** 시드 하나를 상태 넷으로 펼친다. 넷이 모두 0이 되는 시드는 없다 */
export function createRng(seed: number): RngState {
  const word = (n: number) => finalize32((seed + Math.imul(n, 0x9e3779b9)) | 0)
  return { a: word(1), b: word(2), c: word(3), d: word(4) }
}

/** 0 이상 2^32 미만의 정수 */
export function nextUint32(rng: RngState): number {
  const scaled = Math.imul(rng.b, 5)
  const result = Math.imul((scaled << 7) | (scaled >>> 25), 9) >>> 0
  const shifted = rng.b << 9
  rng.c ^= rng.a
  rng.d ^= rng.b
  rng.b = (rng.b ^ rng.c) >>> 0
  rng.a = (rng.a ^ rng.d) >>> 0
  rng.c = (rng.c ^ shifted) >>> 0
  rng.d = ((rng.d << 11) | (rng.d >>> 21)) >>> 0
  return result
}

/** 0 이상 1 미만 */
export function nextFloat(rng: RngState): number {
  return nextUint32(rng) / 0x1_0000_0000
}

/** 0 이상 count 미만의 정수 */
export function nextInt(rng: RngState, count: number): number {
  return Math.floor(nextFloat(rng) * count)
}

/** 월드 생성. 청크와 용도마다 새로 만들어 생성 순서에 기대지 않는다 */
export function createWorldRng(chunk: number, purpose: string): RngState {
  return createRng(hash(WORLD_SEED, chunk, purpose))
}

/** 드롭 여부, 등급, 접사, 재벼림. 상태를 저장한다 */
export function createLootRng(runSeed: number): RngState {
  return createRng(hash(runSeed, 'loot'))
}

/** 전투와 AI. 치명타 판정도 이 스트림을 쓴다. 불러올 때 새로 만든다 */
export function createAiRng(runSeed: number, playTicks: number): RngState {
  return createRng(hash(runSeed, 'ai', playTicks))
}

/** 연출. render와 audio만 쓰고 시드는 app이 세션마다 정한다 */
export function createFxRng(sessionSeed: number): RngState {
  return createRng(hash(sessionSeed, 'fx'))
}
