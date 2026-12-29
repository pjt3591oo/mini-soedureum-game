// 넓힌 땅에 떼를 놓는 도구. 졸개는 황금각으로 둘러서 늘 같은 자리에 선다. 배역은 casts.ts의 묶음이다.
import type { EnemyId, Medium } from '../../../shared/ids.ts'
import { type CastId, castNamed, fillOf } from '../casts.ts'
import type { HandPackDef, HandPackMember, PackId } from '../worldDef.ts'

/** 황금각(라디안) */
const TURN = 2.399963
/** 무리의 죽은 표시가 32비트다 */
const MOST = 31

interface Horde {
  cast: CastId
  /** 졸개의 수. 온전한 적과 더해 31을 넘지 못한다 */
  count: number
  mediums: readonly Medium[]
  /** 무리의 반경(m). 이 안이 모두 걷는 땅이어야 한다 */
  spread?: number
  /** 온전한 적. 첫째가 가운데에 서고 `elite`를 받는다 */
  whole?: readonly EnemyId[]
  elite?: HandPackMember['elite']
  poi?: HandPackDef['poi']
}

export function horde(
  id: PackId,
  [x, z]: readonly [x: number, z: number],
  { cast, count, mediums, spread = 6, whole = [], elite, poi }: Horde,
): HandPackDef {
  if (whole.length + count > MOST) throw new Error(`${id}의 적이 ${MOST}마리를 넘는다`)
  const lead = whole.map((enemy, i): HandPackMember => {
    const angle = i * TURN
    const away = i === 0 ? 0 : 1.8 + 0.3 * i
    return {
      ...{ enemy, medium: mediums[i % mediums.length] },
      ...{ dx: away * Math.cos(angle), dz: away * Math.sin(angle) },
      ...(i === 0 && elite && { elite }),
    }
  })
  const crowd = fillOf(castNamed(cast), count).map((enemy, i): HandPackMember => {
    const angle = 1 + i * TURN
    const away = 2.2 + (spread - 2.2) * Math.sqrt((i + 0.5) / count)
    return {
      ...{ enemy, medium: mediums[i % mediums.length], minor: true },
      ...{ dx: away * Math.cos(angle), dz: away * Math.sin(angle) },
    }
  })
  return { id, at: { x, z }, ...(poi && { poi }), members: [...lead, ...crowd] }
}
