import type { FoeEffectId } from '../shared/growthIds.ts'

/** 화면에 보이는 적의 상태. 그림은 growthIcons.tsx의 `FOE_GLYPHS`다 */
export const FOE_SHOWN: readonly FoeEffectId[] = [
  'mark.cracked',
  'status.slow',
  'status.burning',
  'status.wet',
  'status.groggy',
  'status.stun',
]
