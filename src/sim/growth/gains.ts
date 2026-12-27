// 제단의 스킬과 시렁의 방울을 얻는다(01의 10절, 13절).
import {
  FIRST_RACK,
  FIRST_RACK_RATTLES,
  PIT_RACKS,
  RACK_CHOICES,
  RACK_RATTLES,
} from '../../data/chimes.ts'
import { hash } from '../../shared/hash.ts'
import type { PoiId, RattleId, SkillId } from '../../shared/ids.ts'
import { createRng, nextInt } from '../../shared/rng.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { rattleRings } from '../save/catalog.ts'
import type { SaveData } from '../save/schema.ts'

type Skills = SaveData['skills']
type Rattles = SaveData['rattles']

/** 빈 칸이 있으면 바로 든다. 넷째 칸이 열렸으면 `slots`가 넷이다. 이미 가진 것이면 그대로다 */
export function gainSkill({ owned, slots }: DeepReadonly<Skills>, id: SkillId): Skills {
  const next = gain(owned, slots, slots.length, id)
  return { owned: next.owned, slots: next.worn }
}

/** 빈 고리가 있으면 바로 단다. 이미 가진 것이면 그대로다 */
export const gainRattle = (
  { owned, worn }: DeepReadonly<Rattles>,
  id: RattleId,
  wedgesDriven: number,
): Rattles => gain(owned, worn, rattleRings(wedgesDriven), id)

function gain<T extends string>(
  owned: readonly T[],
  worn: readonly (T | null)[],
  usable: number,
  id: T,
): { owned: T[]; worn: (T | null)[] } {
  if (owned.includes(id)) return { owned: [...owned], worn: [...worn] }
  const empty = worn.indexOf(null)
  return {
    // 저장의 집합과 같은 차례
    owned: [...owned, id].sort(),
    worn: empty >= 0 && empty < usable ? worn.with(empty, id) : [...worn],
  }
}

/**
 * 첫 시렁에서 이미 골랐는가. 저장에 따로 적지 않고, 시렁에서 얻은 방울이 끝낸 굴보다 많은 것으로 안다.
 * 시렁 하나가 방울 하나를 주기 때문이다
 */
export function firstRackTaken(owned: readonly RattleId[], done: readonly PoiId[]): boolean {
  const fromRacks = owned.filter((id) => RACK_RATTLES.some((each) => each === id)).length
  return fromRacks > PIT_RACKS.filter((id) => done.includes(id)).length
}

/**
 * 시렁의 선택지. 같은 회차, 시렁, 보유 방울이면 늘 같아서 저장하지 않는다(06의 5.1절).
 * 첫 시렁은 정해진 셋 가운데 아직 없는 것이다. 고른 뒤의 시렁인지는 부르는 쪽이 본다
 */
export function rackOffer(runSeed: number, rack: PoiId, owned: readonly RattleId[]): RattleId[] {
  const missing = (ids: readonly RattleId[]) => ids.filter((id) => !owned.includes(id))
  if (rack === FIRST_RACK) return missing(FIRST_RACK_RATTLES)
  const rng = createRng(hash(runSeed, rack, ...[...owned].sort()))
  const left = missing(RACK_RATTLES)
  return Array.from(
    { length: Math.min(RACK_CHOICES, left.length) },
    () => left.splice(nextInt(rng, left.length), 1)[0],
  )
}
