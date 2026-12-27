// 합격선(04의 16.3절). 하니스의 표(tools/browser/look.ts)와 같아야 한다. 다르면 하니스가 측정 무효로 알린다.
import type { LookStatId } from './lookReport.ts'

type Limit =
  | { kind: 'range'; min: number; max: number }
  | { kind: 'below'; max: number }
  | { kind: 'atMost'; max: number }
  | { kind: 'atLeast'; min: number }
  | { kind: 'isTrue' }
/** `all`은 변형을 가리지 않는다. 변형의 이름이 있으면 그것이 먼저다 */
type Limits = Partial<Record<string, Limit>>

const range = (min: number, max: number): Limit => ({ kind: 'range', min, max })
const below = (max: number): Limit => ({ kind: 'below', max })
const atMost = (max: number): Limit => ({ kind: 'atMost', max })
const atLeast = (min: number): Limit => ({ kind: 'atLeast', min })
const on = (ids: string, limit: Limit): Limits =>
  Object.fromEntries(ids.split(' ').map((id) => [id, limit]))

const LIMITS: Record<LookStatId, Limits> = {
  playerHeightPx: { V1: range(80, 88), V11: range(95, 103), V12: range(70, 77) },
  crushedPct: { all: below(10) },
  clippedPct: { all: below(0.5), V5: below(3) },
  unlitGroundMedian: { ...on('V1 V2 V3 V4', range(22, 30)), V8: range(34, 42), V9: range(37, 45) },
  litGroundMedian: { V1: range(55, 75), V2: range(62, 85), V3: range(68, 92), V4: range(75, 105) },
  litGroundP95: { all: atMost(125) },
  // [확정·2026-12-25 사용자 승인으로 조정] 타격점 점광을 켜고, 그 빛이 닿지 않는 r 3~4 m에서 잰다
  bellRatio: { V1: range(2, 2.4), V4: range(3.7, 4.4), V8: atLeast(1.7) },
  // 크면 바닥에 찍힌 원이고 작으면 반경이 안 읽힌다
  edgeSharePct: on('V1 V2 V3 V4', range(35, 50)),
  // 윤곽이 지면과 갈려 형태가 읽히는 적. 구간을 재는 법과 60%는 lookStats.ts에 있다
  enemyContrastOkPct: on('V1 V2 V3 V4 V6 V8 V9', atLeast(85)),
  // 적은 지면과 갈리되 주인공보다 어둡다
  enemyUpperValue: {
    V1: atMost(110),
    V2: atMost(125),
    V3: atMost(135),
    ...on('V4 V6', atMost(150)),
    V8: atMost(125),
  },
  playerLeadPct: on('V1 V2 V3 V4 V6 V8', atLeast(85)),
  telegraphContrast: on('V1 V2 V3 V4 V8 V10', atLeast(3)),
  // 상한은 원반의 화면 비율, 하한은 종메 빛이 바탕보다 센 넓이에서 끌어냈다(04의 16.3절).
  // [확정·2026-12-25 사용자 승인으로 조정] 돌 #605C57, 점광을 켠 장면 기준
  warmPct: { V1: range(11.5, 23), V2: range(21.5, 40), V3: range(33, 52), V4: range(47, 69) },
  unlitCoolOk: on('V1 V2 V3 V4 V8', { kind: 'isTrue' }),
  directLitPct: on('V7', atLeast(70)),
  emissivePct: on('V1 V2 V3 V4', atMost(3)),
  tealLeakPct: { all: below(0.1) },
  bandMaxPx: on('V1', below(8)),
  playerVisiblePct: on('V13', atLeast(70)),
}

/** 이 변형에서 판정하는가 */
export const limitOf = (id: LookStatId, variant: string): Limit | undefined =>
  LIMITS[id][variant] ?? LIMITS[id].all

/** 벗어났으면 합격선을 글로, 아니면 null */
export function judge(value: number | boolean, limit: Limit): string | null {
  if (limit.kind === 'isTrue') return value === true ? null : '참'
  const number = Number(value)
  switch (limit.kind) {
    case 'range':
      return number >= limit.min && number <= limit.max ? null : `${limit.min}~${limit.max}`
    case 'below':
      return number < limit.max ? null : `${limit.max} 미만`
    case 'atMost':
      return number <= limit.max ? null : `${limit.max} 이하`
    case 'atLeast':
      return number >= limit.min ? null : `${limit.min} 이상`
  }
}
