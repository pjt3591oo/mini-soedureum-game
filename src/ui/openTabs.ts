// 정비 화면의 탭과, 진행에 따라 열리는 것(spec/growth.md의 8절). 저장하지 않고 회차에서 셈한다.
// 탭과 줄은 처음부터 모두 보인다(2026-12-27 사용자 요청). 아직 쓸 수 없는 것은 그 자리에 여는 때를 적는다.
import type { RunView } from '../sim/view.ts'
import type { TidyTab } from './tidyTypes.ts'

/** 물건이 없어도 이 레벨이면 HUD에 빠른 칸을 둔다 */
const QUICK_LEVEL = 3

/** 지금까지 열린 것 */
export function opened({ level, bells, growth, stage }: RunView) {
  return {
    /** HUD의 빠른 칸 */
    quick:
      Object.values(growth?.goods ?? {}).some((count) => (count ?? 0) > 0) || level >= QUICK_LEVEL,
    /** 보관함, 만들기, 다시 나누기 */
    bell: bells.length > 0,
    /** 벼림. 첫 스테이지를 깨면 열린다 */
    forge: stage?.cleared.includes('stage.pond') ?? false,
  }
}

/** 화면의 차례다 */
export const TIDY_TABS: readonly TidyTab[] = [
  ...(['gear', 'attributes', 'skills', 'engravings', 'map', 'records', 'feats'] as const),
]

/** 엔딩을 보았으면 되울림이 끝에 붙는다 */
export const tabsOf = ({ echo }: Pick<RunView, 'echo'>): readonly TidyTab[] =>
  echo ? [...TIDY_TABS, 'echo'] : TIDY_TABS

/** 탭의 이름 뒤에 붙일 수. 0이면 붙이지 않는다 */
export function pointsOn(tab: TidyTab, { growth }: RunView): number {
  if (!growth) return 0
  if (tab === 'echo') return growth.mastery?.left ?? 0
  if (tab === 'attributes') return growth.points.attribute
  // 점수가 남아도 올릴 것이 없으면 부르지 않는다
  if (tab === 'skills') return growth.canRank.length > 0 ? growth.points.skill : 0
  return tab === 'engravings' && growth.nextEngraving ? 1 : 0
}
