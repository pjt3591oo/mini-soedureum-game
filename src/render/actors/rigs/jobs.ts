// 직업과 메머리마다의 몸을 고른다(04의 10.2절). 담금장이의 것은 smith.ts에 있다.
import { HEAD_IDS } from '../../../data/heads.ts'
import type { HeadId } from '../../../shared/ids.ts'
import type { JobId } from '../../../shared/jobs.ts'
import { ALBEDO, FOLK_PAINTS } from '../../materials/palette.ts'
import type { Rgb } from '../../post/toneMap.ts'
import { CHAINER_BODY, chainer, FULL_CHAINS, WEIGHT_SPAN } from './chainer.ts'
import { BLADES, EDGER_BODY, edger } from './edger.ts'
import { FREED_ARM, smithCarrying, smithFreed, smithWith, strikingHead, WEDGE } from './smith.ts'
import { NOZZLES, STOKER_BODY, stoker } from './stoker.ts'
import type { RigPart, Visual } from './visual.ts'

interface Bodies {
  plain: Readonly<Record<HeadId, Visual>>
  carrying: Readonly<Record<HeadId, Visual>>
  freed: Readonly<Record<HeadId, Visual>>
}

function bodiesOf(
  base: Visual,
  body: readonly RigPart[],
  tools: HeadParts,
  wedge: RigPart,
): Bodies {
  const each = (make: (parts: readonly RigPart[]) => readonly RigPart[]) =>
    Object.fromEntries(
      HEAD_IDS.map((head) => [head, { ...base, parts: make([...body, ...tools[head]]) }]),
    ) as unknown as Record<HeadId, Visual>
  return {
    plain: each((parts) => parts),
    carrying: each((parts) => [...parts, wedge]),
    // 굳은 왼팔의 크기는 직업마다 다르다. 드러난 팔도 그 크기이고, 팔꿈치 아래는 담금장이와 같은 색이다
    freed: each((parts) =>
      parts.map((one) => {
        const arm = FREED_ARM[one.shape]
        if (!arm) return one
        const bare = one.shape === 'ironUpperArm' ? {} : { color: ALBEDO.playerCloth }
        return { ...arm, scale: one.scale, ...bare }
      }),
    ),
  }
}
type HeadParts = Readonly<Record<HeadId, readonly RigPart[]>>
const NO_TOOLS: HeadParts = { 'head.broad': [], 'head.pick': [], 'head.twin': [] }

const BODIES: Readonly<Record<JobId, Bodies>> = {
  'job.quencher': { plain: smithWith, carrying: smithCarrying, freed: smithFreed },
  // 풀무 위에 얹어 멘다
  'job.bellows': bodiesOf(stoker, STOKER_BODY, NOZZLES, { ...WEDGE, at: [-0.62, 0.14, 0] }),
  'job.chain': bodiesOf(chainer, CHAINER_BODY, NO_TOOLS, { ...WEDGE, at: [-0.38, 0.1, -0.05] }),
  'job.edge': bodiesOf(edger, EDGER_BODY, BLADES, { ...WEDGE, at: [-0.27, 0.08, -0.04] }),
}
export const bodyOf = (job: JobId, head: HeadId, state: keyof Bodies = 'plain'): Visual =>
  BODIES[job][state][head]

/** 플레이어가 쓸 수 있는 모든 몸. 인스턴스의 칸을 셀 때 쓴다 */
export const PLAYER_VISUALS: readonly Visual[] = Object.values(BODIES).flatMap((bodies) =>
  Object.values(bodies).flatMap((each) => Object.values(each)),
)
/** 몸과 함께 놓는 사슬 */
export const PLAYER_CHAINS = FULL_CHAINS

/** 두건과 소매의 색. 담금장이는 바랜 아마색 그대로다 */
export const JOB_CLOTH: Readonly<Record<JobId, Rgb | null>> = {
  'job.quencher': null,
  'job.bellows': FOLK_PAINTS.madder,
  'job.chain': FOLK_PAINTS.moss,
  'job.edge': FOLK_PAINTS.indigo,
}

/** 때리는 끝이 뼈에서 차지하는 높이(m). 사슬꾼은 추의 앞뒤이고 `WEIGHT_SPAN`의 뼈에서 +x로 잰다 */
export function strikingEnd(
  job: JobId,
  head: HeadId,
  motion: string,
): readonly [low: number, high: number] {
  if (job === 'job.quencher') return strikingHead(head, motion)
  if (job === 'job.bellows') return [1.0, head === 'head.pick' ? 1.75 : 1.53]
  if (job === 'job.chain') return [WEIGHT_SPAN.low, WEIGHT_SPAN.high]
  return [0.18, head === 'head.pick' ? 0.92 : 0.7]
}
/** 가장 멀리 뻗은 무기의 끝이 몸에서 떨어진 거리(m). 궤적이 여기서부터 사거리까지 늘어난다 */
export const JOB_REACH: Readonly<Record<JobId, number>> = {
  ...{ 'job.quencher': 1.75, 'job.bellows': 2.1, 'job.chain': Number.POSITIVE_INFINITY },
  'job.edge': 1.5,
}
