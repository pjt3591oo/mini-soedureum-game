// 되울림의 무리. 단계가 오를수록 구성원이 늘고, 정예가 없는 무리에도 정예가 서고, 정예가 성질을 하나 더 갖는다.
// 자리마다 늘 같게 정하고 난수를 쓰지 않는다. 죽은 구성원의 비트가 이 순번에 걸리기 때문이다.
import { TIER_PACK } from '../../data/echo.ts'
import { enemyOf, isElite, type ReadyEnemyId } from '../../data/enemies.ts'
import { mixEcho } from '../../data/world/mixins.ts'
import { hash } from '../../shared/hash.ts'
import type { EliteId } from '../../shared/ids.ts'
import { TAU } from '../../shared/math.ts'
import type { PackSpawn, SpawnMember } from '../world/packs.ts'
import { isPit } from '../world/pits.ts'

const MARKS: readonly EliteId[] = [
  'elite.chilling',
  'elite.echoing',
  'elite.plated',
  'elite.pulling',
]
const isMoths = ({ enemy }: SpawnMember) => enemy === 'enemy.sootMoths'
const idOf = ({ enemy }: SpawnMember) => enemy as ReadyEnemyId

/** 그 원형에 듣는 성질. 겹껍질은 판이 있는 원형에만 듣는다 */
const marksFor = (member: SpawnMember): EliteId[] =>
  MARKS.filter((id) => id !== 'elite.plated' || enemyOf(idOf(member)).plates > 0)

/** 식힘은 늘 첫째다. 둘레를 식히는 규칙이 첫째만 본다 */
function mark(member: SpawnMember, tier: number, seed: number): SpawnMember {
  const all = marksFor(member)
  const first = member.elite ?? all[seed % all.length]
  if (tier < TIER_PACK.twoFrom) return { ...member, elite: first }
  const rest = all.filter((id) => id !== first)
  const second = rest[(seed >>> 8) % rest.length]
  return second === 'elite.chilling'
    ? { ...member, elite: second, elite2: first }
    : { ...member, elite: first, elite2: second }
}

function build(
  { id, place }: PackSpawn,
  plainBase: readonly SpawnMember[],
  tier: number,
): readonly SpawnMember[] {
  const base = isPit(place) ? plainBase : mixEcho(id, plainBase, tier)
  const seedOf = (name: string, i = 0) => hash(id, i, name)
  const hasElite = base.some((each) => isElite({ id: idOf(each), elite: each.elite }))
  const plain = base.flatMap((each, i) => (isMoths(each) || each.minor ? [] : [i]))
  const raised =
    !hasElite &&
    plain.length > 0 &&
    hash(id, tier, 'echoElite') % 100 < TIER_PACK.eliteBase + TIER_PACK.elitePerTier * tier
      ? plain[seedOf('echoWho') % plain.length]
      : -1
  const roster = base.map((each, i) => {
    const already = isElite({ id: idOf(each), elite: each.elite })
    return i === raised || (already && !isMoths(each) && tier >= TIER_PACK.twoFrom)
      ? mark(each, tier, seedOf('echoMark', i))
      : each
  })
  // 굴은 쓰러진 자리를 저장에 하나씩 적으므로 수를 늘리지 않는다
  const crowd = base.filter(
    (each) => !isMoths(each) && !isElite({ id: idOf(each), elite: each.elite }),
  )
  if (isPit(place) || crowd.length === 0) return roster
  const more = Math.min(
    Math.ceil(base.length * TIER_PACK.more * tier),
    Math.max(TIER_PACK.most - base.length, 0),
  )
  for (let i = 0; i < more; i++) {
    const from = crowd[seedOf('echoMore', i) % crowd.length]
    const turn = ((seedOf('echoTurn', i) % 360) / 360) * TAU
    const x = from.x + TIER_PACK.aside * Math.cos(turn)
    const z = from.z + TIER_PACK.aside * Math.sin(turn)
    roster.push({ ...from, x, z })
  }
  return roster
}

const known = new WeakMap<readonly SpawnMember[], Map<number, readonly SpawnMember[]>>()

/** `base`는 그 생성점의 구성(`members`나 `fallback`)이다. 같은 것을 물으면 같은 배열을 준다 */
export function echoRoster(
  spawn: PackSpawn,
  base: readonly SpawnMember[],
  tier: number,
): readonly SpawnMember[] {
  if (tier === 0) return base
  const tiers = known.get(base) ?? new Map<number, readonly SpawnMember[]>()
  known.set(base, tiers)
  const found = tiers.get(tier) ?? build(spawn, base, tier)
  tiers.set(tier, found)
  return found
}
