// 이름쇠의 뽑기. 떨어질 확률은 부르는 쪽(growth/loot.ts)이 정하고 여기서는 무엇이 나올지만 고른다.
import { UNIQUE_IDS, UNIQUES, uniquesOfBoss } from '../../data/uniques.ts'
import type { GearSlotId, UniqueId } from '../../shared/growthIds.ts'
import type { BossId, ForemanId } from '../../shared/ids.ts'
import type { JobId } from '../../shared/jobs.ts'
import { nextInt, type RngState } from '../../shared/rng.ts'

/** 넷 가운데 이만큼은 지금 직업의 것이나 함께 쓰는 것에서 뽑는다 */
const OWN_IN = { own: 3, of: 4 } as const

export interface UniquePick {
  job: JobId
  /** 이 부위의 것만 */
  slot?: GearSlotId
  /** 되울림의 단계. 이야기는 0이고, 그때 도편수의 것은 그를 꺾은(`beaten`) 뒤에만 나온다 */
  tier: number
  /** 꺾은 도편수나 종의 혀. 그의 묶음에서만 뽑는다 */
  foreman?: BossId
  /** 이미 가진 것. 갖지 않은 것부터 준다 */
  owned?: readonly UniqueId[]
  beaten?: readonly ForemanId[]
}

/** 그 직업이 끼면 고유 효과가 듣는가 */
export const suitsJob = (id: UniqueId, job: JobId): boolean =>
  UNIQUES[id].job === undefined || UNIQUES[id].job === job

/** 하나를 고른다. 난수는 늘 두 번 쓴다. 나올 것이 하나도 없으면(이야기에서 도편수의 것뿐인 부위) null이다 */
export function pickUnique(rng: RngState, pick: UniquePick): UniqueId | null {
  const { job, slot, tier, foreman, owned = [], beaten = [] } = pick
  const wantsOwn = nextInt(rng, OWN_IN.of) < OWN_IN.own
  const open = (foreman ? uniquesOfBoss(foreman) : UNIQUE_IDS).filter((id) => {
    const { slot: at, foreman: owner } = UNIQUES[id]
    if (slot && at !== slot) return false
    return tier > 0 || !owner || owner === foreman || beaten.includes(owner)
  })
  const missing = open.filter((id) => !owned.includes(id))
  // 직업을 먼저 고르고, 그 안에서 갖지 않은 것부터 준다. 그쪽에 새것이 없으면 다른 쪽의 새것을 준다
  const side = (from: readonly UniqueId[]) => from.filter((id) => suitsJob(id, job) === wantsOwn)
  const from = [side(missing), missing, side(open), open].find((each) => each.length > 0) ?? []
  const turn = nextInt(rng, Math.max(from.length, 1))
  return from[turn] ?? null
}
