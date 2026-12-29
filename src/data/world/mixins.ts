// 무리에 섞는 새 적(02의 9.7절). 무리의 자리도 수도 그대로이고 졸개 몇이 새 적으로 바뀐다. 순번이 밀리지 않아 저장의 처치 기록과 맞는다.
// 졸개의 배역은 casts.ts가 정한다. 여기서는 찌끼벌에 재항아리, 능선에 불돋이, 대주조당 안팎에 모두와 수레를 온전하게 더한다. 거푸집 굴에는 섞지 않는다.
import { hash } from '../../shared/hash.ts'
import type { EliteId, EnemyId } from '../../shared/ids.ts'
import { castOf, fillOf } from './casts.ts'
import type { HandPackMember } from './worldDef.ts'

const K = 'enemy.kindler'
const U = 'enemy.ashUrn'
const C = 'enemy.ironCart'

/** 온전한 새 적으로 바꿀 자리 */
const MIXES: Readonly<Record<string, readonly EnemyId[]>> = {
  // ── 안쪽 둘레길의 동쪽과 찌끼벌 ──
  'pack.mirePath': [U],
  'pack.beforeSlagAltar': [U],
  'pack.afterSlagAltar': [U],
  'pack.beforeKeeper': [U],
  'pack.more24': [U],
  'pack.more30': [U],
  'pack.more73': [U],
  // ── 안쪽 둘레길의 북쪽과 식은 능선 ──
  'pack.stepField': [K],
  'pack.buttressYard': [K],
  'pack.ribYard': [K, U],
  'pack.beforeCinder': [K],
  'pack.outerRise': [K],
  'pack.more33': [K],
  'pack.more39': [K, U],
  'pack.more45': [K],
  'pack.more76': [K],
  'pack.more79': [U],
  // ── 고개 ──
  'pack.passStep': [K],
  'pack.passSlag': [U],
  // ── 대주조당 안팎. 다 배운 뒤다 ──
  'pack.frameYard': [K, U],
  'pack.yardWestStair': [C],
  'pack.yardWestFrames': [K, U],
  'pack.yardNorthEast': [K],
  'pack.yardEastWall': [C],
  'pack.yardWestMarch': [K],
  'pack.yardEastMarch': [K, U],
  'pack.yardSouthEast': [K],
  'pack.more52': [C],
  'pack.more85': [K, U],
  'pack.more88': [C],
  'pack.more91': [K],
}

/** 온전한 적이 졸개의 자리를 앞에서부터 받고, 나머지는 배역(casts.ts)의 비대로 선다 */
export function mixInto(id: string, minors: readonly HandPackMember[]): HandPackMember[] {
  const cast = castOf(id)
  if (!cast) return [...minors]
  const whole = [...(MIXES[id] ?? []), ...(cast.whole ?? [])]
  const fill = fillOf(cast, minors.length - whole.length)
  return minors.map((member, i): HandPackMember => {
    if (i >= whole.length) return { ...member, enemy: fill[i - whole.length] }
    const { minor: _, ...place } = member
    return { ...place, enemy: whole[i], mixed: true }
  })
}

/** 되울림에서 무리마다 새 적이 섞이는 확률(%)과 수. 단계마다 오른다 */
const ECHO = {
  sparkers: { base: 30, perTier: 4, least: 6, most: 12 },
  kindler: { base: 25, perTier: 4 },
  ashUrn: { base: 20, perTier: 3 },
  ironCart: { base: 4, perTier: 3 },
  /** 다른 지역에서 온 졸개. 무리의 졸개에 대한 몫(%)이 단계마다 오르고, `twoFrom`단계부터 두 종이 온다 */
  guests: { base: 14, perTier: 4, most: 45, twoFrom: 4 },
} as const

/** 되울림에서 지역을 넘어 섞이는 졸개 */
const GUESTS: readonly EnemyId[] = [
  ...(['enemy.mudHopper', 'enemy.gaffer', 'enemy.charHound', 'enemy.logThrower'] as const),
  ...(['enemy.slagCrab', 'enemy.spewer', 'enemy.frostBell', 'enemy.galeKite'] as const),
  ...(['enemy.castGuard', 'enemy.mireLurker', 'enemy.stumpling', 'enemy.oilLeech'] as const),
  ...(['enemy.icicleBack', 'enemy.craneHook', 'enemy.netCaster', 'enemy.branchHorn'] as const),
  ...(['enemy.slagRoller', 'enemy.rimeStilt', 'enemy.moldMaw'] as const),
]

interface Member {
  enemy: EnemyId
  elite: EliteId | null
  minor?: true
  mixed?: true
}

/** 되울림의 무리. 이야기의 것에 더 섞는다. 자리마다 늘 같게 정하고 난수를 쓰지 않으며, 수와 순번은 그대로다 */
export function mixEcho<T extends Member>(
  id: number,
  base: readonly T[],
  tier: number,
): readonly T[] {
  const roll = (name: string) => hash(id, tier, name) % 100
  const wants = ({ base: least, perTier }: { base: number; perTier: number }, name: string) =>
    roll(name) < least + perTier * tier
  const out = [...base]
  const has = (enemy: EnemyId) => out.some((each) => each.enemy === enemy)
  const spots = out.flatMap(({ enemy, minor }, i) =>
    minor && enemy !== 'enemy.sparker' ? [i] : [],
  )
  // 졸개가 넉넉한 무리에만 섞는다
  if (spots.length < 6) return base
  for (const name of ['ironCart', 'kindler', 'ashUrn'] as const) {
    // 수레는 정예급이다. 한 무리에 정예는 하나다
    if (name === 'ironCart' && out.some(({ elite }) => elite)) continue
    if (has(`enemy.${name}`) || !wants(ECHO[name], name)) continue
    const { minor: _, ...place } = out[spots[0]]
    out[spots.shift() as number] = { ...(place as T), enemy: `enemy.${name}`, mixed: true }
  }
  if (!has('enemy.sparker') && wants(ECHO.sparkers, 'sparkers')) {
    const { least, most } = ECHO.sparkers
    const count = least + (hash(id, tier, 'sparkerCount') % (most - least + 1))
    for (const i of spots.splice(-count)) out[i] = { ...out[i], enemy: 'enemy.sparker' }
  }
  const { base: least, perTier, most, twoFrom } = ECHO.guests
  const strangers = GUESTS.filter((enemy) => !has(enemy))
  const kinds = tier >= twoFrom ? 2 : 1
  const count = Math.round((spots.length * Math.min(least + perTier * tier, most)) / 100)
  const from = hash(id, tier, 'guest')
  // 자리를 고르게 건너뛰어 원래의 배역이 한쪽만 줄지 않게 한다
  for (let i = 0; i < count; i++) {
    const spot = spots[Math.floor((i * spots.length) / count)]
    const enemy = strangers[(from + (i % kinds) * 4) % strangers.length]
    out[spot] = { ...out[spot], enemy }
  }
  return out
}
