// 콘텐츠의 수량(06의 18.2절). 위로는 완성 수량, 아래로는 끝낸 마일스톤까지의 누적이 경계다(07의 2.2절).
import type { CountRange } from './worldRules.ts'

export const MILESTONES = ['M0', 'M1', 'M2', 'M3a', 'M3b', 'M4', 'M5'] as const
export type Milestone = (typeof MILESTONES)[number]

/** 마일스톤을 끝냈을 때의 누적 수량. 07의 표에 줄이 없는 접사·둑·구역은 M4부터 본다 */
export const CONTENT_COUNTS = {
  poi: [0, 0, 7, 16, 37, 40, 105],
  // 마지막 칸에는 재미 확장이 더한 새 적 서른하나와 보스 셋이 든다(02의 9.7~9.9·10.6~10.8절)
  enemy: [0, 3, 3, 4, 6, 6, 37],
  boss: [0, 0, 0, 1, 3, 4, 7],
  skill: [0, 2, 2, 2, 6, 6, 6],
  engraving: [0, 0, 2, 4, 8, 10, 10],
  rattle: [0, 3, 3, 5, 12, 12, 12],
  affix: [0, 0, 0, 0, 0, 10, 10],
  elite: [0, 0, 1, 1, 4, 4, 4],
  bank: [0, 0, 0, 0, 0, 4, 4],
  district: [0, 0, 0, 0, 0, 9, 27],
  soundCue: [0, 21, 21, 23, 23, 24, 39],
} as const satisfies Record<string, readonly number[]>
export type ContentKind = keyof typeof CONTENT_COUNTS

export function rangeOf(kind: ContentKind, done: Milestone): CountRange {
  const row = CONTENT_COUNTS[kind]
  return [row[MILESTONES.indexOf(done)], row[row.length - 1]]
}

/** 범위를 벗어난 것을 한 줄씩 돌려준다 */
export const checkCounts = (
  actual: Readonly<Record<ContentKind, number>>,
  done: Milestone,
): string[] =>
  (Object.keys(CONTENT_COUNTS) as ContentKind[]).flatMap((kind) => {
    const [min, max] = rangeOf(kind, done)
    const count = actual[kind]
    return count >= min && count <= max ? [] : [`${kind}가 ${count}개다. ${min}~${max}개여야 한다`]
  })
