import { join } from 'node:path'
import type { Browser } from 'playwright-core'
import {
  type Failure,
  FatalError,
  type GameHandle,
  openPage,
  openScene,
  VIEW,
  withDeadline,
} from './launch.ts'

// ── 변형(04의 16.2절, 05의 17.3절) ───────────────────────────

const BASE = {
  scenario: 'look',
  heat: '0',
  soot: '3',
  restored: '0',
  foes: '7',
  cam: '28',
  quality: 'medium',
  paused: '1',
  ui: '0',
}

/** 판정하는 변형(04의 16.2절) */
export const VARIANTS = {
  V1: {},
  V2: { heat: '37' },
  V3: { heat: '62' },
  V4: { heat: '100' },
  V5: { heat: '100', moment: 'quench' },
  V6: { heat: '100', foes: '24' },
  V7: { foes: '8', layout: 'ring' },
  V8: { soot: '0', restored: '1' },
  V9: { readable: '1' },
  V10: { quality: 'low' },
  V11: { cam: '24' },
  V12: { cam: '32' },
  V13: { layout: 'behindWall' },
  V14: { bank: '1' },
  V15: { restored: '1' },
} satisfies Record<string, Record<string, string>>

export type VariantId = keyof typeof VARIANTS
export const VARIANT_IDS = Object.keys(VARIANTS) as VariantId[]

export function variantQuery(id: VariantId): string {
  return `?${new URLSearchParams({ ...BASE, ...VARIANTS[id] })}`
}

// ── 합격선(04의 16.3절) ─────────────────────────────────────

export type Limit =
  | { kind: 'range'; min: number; max: number }
  | { kind: 'below'; max: number }
  | { kind: 'atMost'; max: number }
  | { kind: 'atLeast'; min: number }
  | { kind: 'isTrue' }

const range = (min: number, max: number): Limit => ({ kind: 'range', min, max })
const below = (max: number): Limit => ({ kind: 'below', max })
const atMost = (max: number): Limit => ({ kind: 'atMost', max })
const atLeast = (min: number): Limit => ({ kind: 'atLeast', min })

type Limits = Partial<Record<VariantId, Limit>>

const on = (ids: VariantId[], limit: Limit): Limits =>
  Object.fromEntries(ids.map((id) => [id, limit]))

const HEATS: VariantId[] = ['V1', 'V2', 'V3', 'V4']

export const LOOK_LIMITS = {
  playerHeightPx: { V1: range(90, 98), V11: range(107, 115), V12: range(78, 86) },
  crushedPct: on(VARIANT_IDS, below(10)),
  clippedPct: { ...on(VARIANT_IDS, below(0.5)), V5: below(3) },
  unlitGroundMedian: { ...on(HEATS, range(47, 61)), V8: range(49, 61), V9: range(53, 65) },
  litGroundMedian: { V1: range(70, 88), V2: range(62, 85), V3: range(68, 92), V4: range(75, 105) },
  litGroundP95: on(VARIANT_IDS, atMost(125)),
  // [가설·2026-12-28] 새벽의 바탕빛을 올려 비가 줄었다.
  // [확정·2026-12-25 사용자 승인으로 조정] 타격점 점광을 켜고, 그 빛이 닿지 않는 r 3~4 m에서 잰다
  bellRatio: { V1: range(1.8, 2.1), V4: range(2.3, 2.9), V8: atLeast(1.4) },
  // 크면 바닥에 찍힌 원이고 작으면 반경이 안 읽힌다
  edgeSharePct: on(HEATS, range(35, 60)),
  // 윤곽이 지면과 갈려 형태가 읽히는 적. 일곱 가운데 하나까지 봐준다(04의 16.3절)
  enemyContrastOkPct: on([...HEATS, 'V6', 'V8', 'V9'], atLeast(85)),
  // 적은 지면과 갈리되 주인공보다 어둡다
  enemyUpperValue: {
    V1: atMost(110),
    V2: atMost(125),
    V3: atMost(135),
    ...on(['V4', 'V6'], atMost(150)),
    V8: atMost(125),
  },
  playerLeadPct: on([...HEATS, 'V6', 'V8'], atLeast(85)),
  telegraphContrast: on([...HEATS, 'V8', 'V10'], atLeast(3)),
  // 상한은 원반의 화면 비율, 하한은 종메 빛이 바탕보다 센 넓이에서 끌어냈다(04의 16.3절).
  // [확정·2026-12-25 사용자 승인으로 조정] 돌 #605C57, 점광을 켠 장면 기준
  warmPct: { V1: range(9.5, 23), V2: range(20, 40), V3: range(29, 52), V4: range(42, 69) },
  unlitCoolOk: on([...HEATS, 'V8'], { kind: 'isTrue' }),
  directLitPct: on(['V7'], atLeast(70)),
  emissivePct: on(HEATS, atMost(3)),
  tealLeakPct: on(VARIANT_IDS, below(0.1)),
  bandMaxPx: on(['V1'], below(8)),
  playerVisiblePct: on(['V13'], atLeast(70)),
} satisfies Record<string, Limits>

export type LookStatId = keyof typeof LOOK_LIMITS
export const STAT_IDS = Object.keys(LOOK_LIMITS) as LookStatId[]

export const limitOf = (stat: LookStatId, id: VariantId): Limit | undefined =>
  (LOOK_LIMITS[stat] as Limits)[id]

/** 05의 17.2절 LookReport */
export interface LookReport {
  variant: string
  size: [number, number]
  scale: number
  preset: 'low' | 'medium' | 'high'
  stats: Record<LookStatId, number | boolean | null>
  failed: { id: LookStatId; value: number | boolean; want: string }[]
  /** 적마다의 윤곽. 판정하지 않고 결과 파일에 남긴다 */
  enemies: {
    entity: number
    at: [number, number]
    segments: number
    measured: number
    brightPct: number
    darkPct: number
    upperMeasured: number
    upperPct: number | null
  }[]
  /** 몸의 가운데가 화면에 든 적의 수. 잰 적의 수와 함께 읽는다 */
  enemiesOnScreen: number
  gpuPrograms: number
  drawCalls: number
  triangles: number
}

const tidy = (value: number) => String(Number(value.toPrecision(4)))

export function describeLimit(limit: Limit): string {
  switch (limit.kind) {
    case 'range':
      return `${limit.min}~${limit.max}`
    case 'below':
      return `${limit.max} 미만`
    case 'atMost':
      return `${limit.max} 이하`
    case 'atLeast':
      return `${limit.min} 이상`
    case 'isTrue':
      return '참'
  }
}

/** 합격이면 null, 아니면 "값, 기준, 벗어난 양"을 적은 글 */
export function judge(value: unknown, limit: Limit): string | null {
  const want = `기준 ${describeLimit(limit)}`
  if (limit.kind === 'isTrue') return value === true ? null : `${String(value)}, ${want}`
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return `값이 없다(${String(value)}), ${want}`
  }
  if ('min' in limit && value < limit.min) {
    return `${tidy(value)}, ${want}, ${tidy(limit.min - value)} 모자람`
  }
  if (limit.kind === 'below' && value === limit.max) return `${tidy(value)}, ${want}, 경계와 같음`
  if ('max' in limit && value > limit.max) {
    return `${tidy(value)}, ${want}, ${tidy(value - limit.max)} 넘침`
  }
  return null
}

const START_SCALE = { low: 0.67, medium: 0.85, high: 1 }

/** 보고서 하나를 합격선과 견준다. limit은 기준 미달, invalid는 엉뚱한 것을 잰 경우다 */
export function judgeReport(
  id: VariantId,
  report: LookReport,
): { kind: Failure['kind']; text: string }[] {
  const out: { kind: Failure['kind']; text: string }[] = []
  const expect = (name: string, got: unknown, want: unknown) => {
    if (got !== want) {
      out.push({ kind: 'invalid', text: `${name} = ${String(got)}, 기대 ${String(want)}` })
    }
  }
  const preset = id === 'V10' ? 'low' : 'medium'
  expect('variant', report?.variant, id)
  expect('size', report?.size?.join('×'), `${VIEW.width}×${VIEW.height}`)
  expect('preset', report?.preset, preset)
  expect('scale', report?.scale, START_SCALE[preset])

  const mine = new Set<string>()
  for (const stat of STAT_IDS) {
    const limit = limitOf(stat, id)
    if (!limit) continue
    const value = report?.stats?.[stat]
    const text = judge(value, limit)
    if (text === null) continue
    const measured = typeof value === 'boolean' || Number.isFinite(value)
    // failed에는 잰 값만 들 수 있다. 재지 않은 통계까지 견주면 표가 갈라진 것으로 잘못 알린다
    if (measured) mine.add(stat)
    out.push({ kind: measured ? 'limit' : 'invalid', text: `${stat} = ${text}` })
  }
  // 화면 쪽 합격선 표가 문서와 갈라지면 어느 쪽을 믿을지 알 수 없다
  const theirs = new Set<string>(report?.failed?.map((entry) => entry.id))
  const differs = [...mine, ...theirs].filter((stat) => mine.has(stat) !== theirs.has(stat))
  if (differs.length > 0) {
    out.push({
      kind: 'invalid',
      text: `lookReport()의 failed와 하니스의 판정이 다르다(${differs.join(', ')})`,
    })
  }
  return out
}

/** 같은 주소를 두 번 열어 얻은 통계의 흔들림(05의 17.3절) */
const MAX_DRIFT = 0.005

export function findDrift(first: LookReport, second: LookReport): string[] {
  return STAT_IDS.flatMap((stat) => {
    const a = first?.stats?.[stat]
    const b = second?.stats?.[stat]
    if (typeof a === 'number' && typeof b === 'number') {
      const base = Math.max(Math.abs(a), Math.abs(b))
      const drift = base === 0 ? 0 : Math.abs(a - b) / base
      if (drift <= MAX_DRIFT) return []
      return [
        `${stat}이 두 번 사이에 ${tidy(a)} → ${tidy(b)}로 ${tidy(drift * 100)}% 달라졌다(0.5% 이하)`,
      ]
    }
    return a === b ? [] : [`${stat}이 두 번 사이에 ${String(a)} → ${String(b)}로 달라졌다`]
  })
}

// ── 실행 ──────────────────────────────────────────────────

export interface LookResult {
  variant: VariantId
  query: string
  report: LookReport | null
  repeat: LookReport | null
  capture: string | null
}

export async function runLook(
  browser: Browser,
  origin: string,
  ids: VariantId[],
  outDir: string,
  fail: (failure: Failure) => void,
): Promise<LookResult[]> {
  const results: LookResult[] = []
  const opened = await openPage(browser, origin)
  const { page } = opened

  const measure = async (query: string): Promise<LookReport> => {
    await openScene(opened, origin, query)
    const report = await withDeadline(
      page.evaluate(() => {
        const game = (window as unknown as { __game: GameHandle }).__game
        game.step(1)
        return game.lookReport()
      }),
      60_000,
      `${query} lookReport()`,
    )
    return report as LookReport
  }

  try {
    for (const variant of ids) {
      const query = variantQuery(variant)
      const result: LookResult = { variant, query, report: null, repeat: null, capture: null }
      results.push(result)
      const add = (kind: Failure['kind'], text: string) =>
        fail({ check: 'look', kind, message: `${variant} ${text} | ${query}` })
      try {
        result.report = await measure(query)
        const file = `${variant}.png`
        await page.screenshot({ path: join(outDir, file), scale: 'css', timeout: 30_000 })
        result.capture = file
        for (const { kind, text } of judgeReport(variant, result.report)) add(kind, text)
        result.repeat = await measure(query)
        for (const text of findDrift(result.report, result.repeat)) add('invalid', text)
      } catch (error) {
        if (error instanceof FatalError || !browser.isConnected()) throw error
        add('invalid', (error as Error).message.split('\n')[0])
      }
      for (const text of opened.takeProblems()) add('invalid', text)
      console.log(`[룩] ${variant} 끝`)
    }
  } finally {
    if (browser.isConnected()) await opened.close()
  }
  return results
}
