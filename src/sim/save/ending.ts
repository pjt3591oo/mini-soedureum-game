// 엔딩을 본 기록(01의 15.2절, 06의 12.3절).
import type { SaveData } from './schema.ts'
import { inOrder } from './stageCodec.ts'

/** 이번을 넣은 최고 등급 */
export const bestOf = (before: number | null, bells: number): number => Math.max(before ?? 0, bells)

/**
 * 엔딩을 본 저장. `save`는 칸에 남아 있던 종의 혀 직전 상태이고, 엔딩을 본 것과 최고 등급, 깬 땅만 고친 새 객체를 준다.
 * app이 엔딩이 끝난(`endingStep`의 `done`) 뒤 칸을 다시 읽어 한 번 부른다
 */
export const withEnding = (save: SaveData, bells: number): SaveData => ({
  ...save,
  ending: { seen: true, bestBells: bestOf(save.ending.bestBells, bells) },
  // 칸에 남은 것은 싸움 직전이라 마지막 땅을 아직 깨지 않았다
  ...(save.stage && {
    stage: { ...save.stage, cleared: inOrder([...save.stage.cleared, 'stage.greatFoundry']) },
  }),
})
