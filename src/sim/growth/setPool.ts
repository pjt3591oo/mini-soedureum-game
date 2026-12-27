// 벌의 뽑기(02의 12.7절). 이름쇠의 뽑기가 모두 끝난 뒤에 부른다. 나올 수 없는 때에는 난수를 쓰지 않는다.
import { AFFIX_COUNTS } from '../../data/items.ts'
import { SET_FROM_BEATEN, SET_PIECES, SETS, type SetSource, setChance } from '../../data/sets.ts'
import type { GearSlotId, SetId, SetPieceId } from '../../shared/growthIds.ts'
import type { JobId } from '../../shared/jobs.ts'
import { nextInt, type RngState } from '../../shared/rng.ts'
import type { Item } from '../save/schema.ts'
import { makeItem, rollAffixes } from './loot.ts'

/** 넷 가운데 이만큼은 지금 직업의 벌이나 함께 쓰는 벌이다 */
const OWN_IN = { own: 3, of: 4 } as const

export interface SetRoll {
  job: JobId
  /** 되울림의 단계. 이야기는 0이다 */
  tier: number
  /** 꺾은 도편수의 수 */
  beaten: number
  /** 이미 가진 부위. 갖지 않은 것부터 준다 */
  owned: readonly SetPieceId[]
  /** 이 부위의 것만 */
  slot?: GearSlotId
}

export const setsOpen = ({ tier, beaten }: Pick<SetRoll, 'tier' | 'beaten'>): boolean =>
  tier > 0 || beaten >= SET_FROM_BEATEN

/** 그 직업이 갖추면 효과가 듣는가 */
export const setSuits = (set: SetId, job: JobId): boolean =>
  SETS[set].job === undefined || SETS[set].job === job

/** 벌의 부위 하나. 이름쇠처럼 처음부터 잠겨 있다 */
export function rollPiece(rng: RngState, roll: SetRoll, itemLevel: number): Item {
  const { job, owned, slot } = roll
  const wantsOwn = nextInt(rng, OWN_IN.of) < OWN_IN.own
  const open = SET_PIECES.filter((each) => !slot || each.slot === slot)
  const missing = open.filter(({ id }) => !owned.includes(id))
  const side = (from: typeof open) => from.filter(({ set }) => setSuits(set, job) === wantsOwn)
  const from = [side(missing), missing, side(open), open].find((each) => each.length > 0) ?? open
  const piece = from[nextInt(rng, from.length)]
  const base = makeItem(rng, piece.slot, 'blackIron', itemLevel)
  const affixes = rollAffixes(rng, piece.slot, itemLevel, AFFIX_COUNTS.quenchSteel)
  return { ...base, tier: 'quenchSteel', affixes, set: piece.set, locked: true }
}

/** 확률까지 본다. 나오지 않으면 null이다 */
export function rollSet(
  rng: RngState,
  source: SetSource,
  itemLevel: number,
  roll: SetRoll,
  mul = 1,
): Item | null {
  const chance = setChance(source, roll.tier) * mul
  if (chance === 0 || !setsOpen(roll) || nextInt(rng, 1000) >= chance) return null
  return rollPiece(rng, roll, itemLevel)
}
