// 지금 선 스테이지에서 자주 묻는 것. 그리고 소리 내고 알리는 쪽이 함께 읽는다. sim은 읽지 않는다.
import type { BossId, RegionId } from '../../../shared/ids.ts'
import { DELVE_GATES } from '../../delve.ts'
import { STAGES } from '../../stages.ts'
import { perStage, stageHere } from './index.ts'

/** 스테이지의 땅은 모두 한 지역이다 */
export const stageRegion = (): RegionId => STAGES[stageHere().id].region

/** (x, z)가 든 지역. 땅 밖이면 null이다. 거리와 굴의 좌표로는 묻지 않는다 */
export function regionHere(x: number, z: number): RegionId | null {
  const { size } = stageHere().layout
  return x >= 0 && z >= 0 && x <= size && z <= size ? stageRegion() : null
}

/** 이 스테이지에 있는 굴의 입구 */
export const delveGatesHere = perStage(({ id }) =>
  DELVE_GATES.filter(({ region }) => region === STAGES[id].region),
)

/** 되울림 2단계부터만 서는 보스인가. 끝 보스는 그 스테이지에서 이야기의 보스다 */
export const isDeepHere = (boss: BossId | undefined): boolean =>
  boss !== undefined &&
  STAGES[stageHere().id].boss !== boss &&
  (stageHere().layout.deepYards ?? []).some((each) => each.boss === boss)

/** 마을에 든 정도 0~1. `near` 안은 1이고 `far` 밖은 0이다 */
export function villageShare(x: number, z: number): number {
  const { at, near, far } = stageHere().village
  const inside = (far - Math.hypot(x - at.x, z - at.z)) / (far - near)
  return Math.min(Math.max(inside, 0), 1)
}
