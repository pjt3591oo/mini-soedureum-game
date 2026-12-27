// 되울림의 상태를 묻고 적는 작은 함수들. 상태의 모양은 저장(`EchoSave`)과 같다.
import type { EchoSave } from '../../shared/echo.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { BossId, PoiId } from '../../shared/ids.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { RunState } from '../pond/run.ts'
import { FOREMAN_IDS } from '../save/catalog.ts'
import type { SimState } from '../state.ts'

/** 지금 울리는 단계. 이야기와 연습장은 0이다. 굴에서는 고른 깊이다 */
export const tierOf = ({ run }: DeepReadonly<Pick<SimState, 'run'>>): number =>
  run?.delve ? run.delve.depth : (run?.echo?.tier ?? 0)

/** 엔딩을 보았고 쐐기를 다 박았다. 되울림을 고를 수 있다 */
export const canEcho = ({ ending, wedgesDriven }: DeepReadonly<RunState>): boolean =>
  ending.seen && wedgesDriven === FOREMAN_IDS.length

export const hasSlain = (echo: DeepReadonly<EchoSave>, boss: BossId): boolean =>
  echo.beaten.includes(boss)
/** 도편수 셋을 꺾어 종의 혀에 들 수 있다 */
export const isTongueOpen = ({ beaten }: DeepReadonly<EchoSave>): boolean =>
  FOREMAN_IDS.every((id) => beaten.includes(id))
export const isCleared = (echo: DeepReadonly<EchoSave>): boolean =>
  hasSlain(echo, 'boss.bellTongue')

const withId = <T extends string>(list: readonly T[], id: T): T[] =>
  list.includes(id) ? [...list] : [...list, id].sort()

// 화면이 같은 배열인지로 다시 그릴지 정하므로 늘 새 배열로 바꾼다
export function addSlain(echo: EchoSave, boss: BossId): void {
  echo.beaten = withId(echo.beaten, boss)
}
export function addSite(echo: EchoSave, poi: PoiId): void {
  echo.sites = withId(echo.sites, poi)
}
/** 저장에 남기는 이름쇠의 수. 결과 화면이 보여 줄 수 있는 만큼보다 넉넉하다 */
export const NAMED_MOST = 40
export function noteNamed(run: RunState, unique: UniqueId | undefined): void {
  const { echo, delve } = run
  if (unique && delve) delve.named = [...delve.named, unique]
  if (!unique || !echo || isCleared(echo) || echo.named.length >= NAMED_MOST) return
  echo.named = [...echo.named, unique]
}

/** 처치 하나와 틱 하나. 단계를 끝낸 뒤에는 세지 않는다 */
export function countEchoKill({ echo }: RunState): void {
  if (echo && !isCleared(echo)) echo.kills += 1
}
export function tickEcho({ echo }: RunState): void {
  if (echo && !isCleared(echo)) echo.ticks += 1
}
