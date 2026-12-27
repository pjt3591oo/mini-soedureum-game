import type { Browser, Page } from 'playwright-core'
import {
  type Failure,
  type GameHandle,
  openPage,
  openScene,
  probeProblems,
  probeWindow,
  VIEW,
  type WindowProbe,
  withDeadline,
} from './launch.ts'

export type Quality = 'low' | 'medium' | 'high'

/** load는 고정 장면이고, horde는 sim이 적 40체와 실제로 싸운다(src/app/battle.ts) */
export type PerfScene = 'load' | 'horde'

/** T-03과 05의 17.4절 */
export const PERF_LIMITS = {
  slowFrameMs: 20,
  slowFramePct: 5,
  cpuP95Ms: 10,
  drawCalls: 400,
  triangles: 500_000,
  newPrograms: 0,
  bellShadowMs: 0.1,
  instancesMs: 1.5,
}

/** 이 시간과 프리셋에서 잰 값만 합격을 가른다. 나머지는 기록만 한다 */
export const VERDICT_SECONDS = 60
export const isVerdict = (quality: Quality, seconds: number) =>
  quality === 'high' && seconds >= VERDICT_SECONDS

const WARMUP_MS = 5000

export interface Spread {
  count: number
  mean: number
  p50: number
  p95: number
  p99: number
  max: number
}

/** 최근접 순위 백분위. 잰 적 없는 값을 지어내지 않는다 */
export function spreadOf(values: readonly number[]): Spread {
  const sorted = values.toSorted((a, b) => a - b)
  const at = (p: number) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? Number.NaN
  return {
    count: sorted.length,
    mean: values.reduce((sum, v) => sum + v, 0) / values.length,
    p50: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    max: at(1),
  }
}

/** 페이지 안에서 모은 그대로의 값 */
export interface RawPerf {
  /** window.__game.perf()가 준 값 */
  game: { frames: number[]; cpu: number[]; sim: number[] }
  /** 하니스가 따로 잰 rAF 간격 */
  ownFrames: number[]
  elapsedMs: number
  /** 재는 동안 페이지가 숨은 적이 있는가 */
  wasHidden: boolean
  /** 재는 동안 새로 링크한 셰이더 프로그램 수 */
  newPrograms: number
  canvas: [number, number] | null
}

export interface DrawProbe {
  frames: number
  maxDrawCalls: number
  maxTriangles: number
  /** 셀 수 없는 그리기(WEBGL_multi_draw)를 썼는가 */
  multiDraw: boolean
}

/** 하나라도 넘으면 그 측정은 무효다. 게임이라면 스스로 멈췄을 간격이다(06의 4.3절) */
const FRAME_GAP_MS = 250

/** 이만큼 벌어진 간격은 장면이 무거워서가 아니라 rAF가 제한된 것으로 의심한다(숨은 창에서 200~600 ms) */
const STALL_MS = 150
const STALL_SHARE = 0.02

/**
 * 재는 동안 rAF가 제한됐는지 본다. 장면이 느린 것과 가르려고, 간격이 긴데
 * CPU는 그 절반도 일하지 않은 프레임만 센다.
 */
export function findThrottling(frames: readonly number[], cpu: readonly number[]): string | null {
  let stalled = 0
  let count = 0
  let total = 0
  frames.forEach((gap, i) => {
    total += gap
    const work = Math.max(cpu[i] ?? 0, cpu[i - 1] ?? 0)
    if (gap >= STALL_MS && work < gap / 2) {
      stalled += gap
      count++
    }
  })
  if (total === 0 || stalled / total < STALL_SHARE) return null
  return `CPU가 쉬는데도 ${STALL_MS} ms 넘게 벌어진 rAF 간격이 ${count}번, 전체 시간의 ${((stalled / total) * 100).toFixed(1)}%다(2% 미만이어야 한다). 창이 가려졌거나 화면이 꺼졌을 수 있다`
}

/** 끝에서부터 ms만큼만 남긴다. perf()가 예열까지 쌓아 두는 구현이어도 같은 구간을 본다 */
export function tailCount(frames: readonly number[], ms: number): number {
  let sum = 0
  let count = 0
  // 첫 간격은 구간의 앞에 걸쳐 있어 한 프레임까지는 더 담는다
  while (count < frames.length && sum < ms) sum += frames[frames.length - 1 - count++]
  return count
}

/** snapshot().render가 주는 구간 시각. 재지 않았으면 null이다 */
export interface RenderTimes {
  bellShadowMs: number | null
  instancesMs: number | null
}

export function renderTimesOf(snapshot: unknown): RenderTimes {
  const render = (snapshot as { render?: Record<string, unknown> } | null)?.render
  const read = (name: keyof RenderTimes) => {
    const value = render?.[name]
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
  }
  return { bellShadowMs: read('bellShadowMs'), instancesMs: read('instancesMs') }
}

export interface PerfSummary extends RenderTimes {
  frames: Spread
  slowFramePct: number
  cpu: Spread
  sim: Spread | null
  newPrograms: number
  drawCalls: number
  triangles: number
}

/** 기준과 견주는 값. 한 번 잰 값이거나 여러 번 잰 것을 합친 값이다 */
export interface PerfValues extends RenderTimes {
  slowFramePct: number
  cpuP95Ms: number
  drawCalls: number
  triangles: number
  newPrograms: number
}

const valuesOf = (summary: PerfSummary): PerfValues => ({
  slowFramePct: summary.slowFramePct,
  cpuP95Ms: summary.cpu.p95,
  drawCalls: summary.drawCalls,
  triangles: summary.triangles,
  newPrograms: summary.newPrograms,
  bellShadowMs: summary.bellShadowMs,
  instancesMs: summary.instancesMs,
})

/** 기준을 넘은 값마다 한 줄. null은 재지 못한 값이라 judgePerf가 따로 무효로 낸다 */
export function findOverLimits(values: PerfValues): string[] {
  const rows: [name: string, value: number | null, limit: number, unit: string][] = [
    ['20 ms를 넘는 rAF 간격', values.slowFramePct, PERF_LIMITS.slowFramePct, '%'],
    ['CPU 프레임 시간 p95', values.cpuP95Ms, PERF_LIMITS.cpuP95Ms, ' ms'],
    ['드로우콜', values.drawCalls, PERF_LIMITS.drawCalls, ''],
    ['삼각형', values.triangles, PERF_LIMITS.triangles, ''],
    ['예열 뒤 새 셰이더 프로그램', values.newPrograms, PERF_LIMITS.newPrograms, '개'],
    ['극좌표 맵 갱신', values.bellShadowMs, PERF_LIMITS.bellShadowMs, ' ms'],
    ['인스턴스 속성 갱신', values.instancesMs, PERF_LIMITS.instancesMs, ' ms'],
  ]
  return rows.flatMap(([name, value, limit, unit]) => {
    if (value === null || value <= limit) return []
    const extra = Number((value - limit).toFixed(3))
    return [
      `${name} = ${Number(value.toFixed(3))}${unit}, 기준 ${limit}${unit} 이하, ${extra}${unit} 넘침`,
    ]
  })
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  const half = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}

/**
 * 여러 번 잰 값을 하나로 합친다. 시간은 회차마다 흔들리므로 중앙값을 쓴다(05의 19.4절 (b)).
 * 드로우콜, 삼각형, 새 프로그램은 흔들림이 아니라 그린 내용이므로 가장 큰 값을 쓴다.
 */
export function combineRuns(summaries: readonly PerfSummary[]): PerfValues | null {
  if (summaries.length === 0) return null
  const runs = summaries.map(valuesOf)
  const time = (name: 'slowFramePct' | 'cpuP95Ms') => median(runs.map((run) => run[name]))
  const most = (name: 'drawCalls' | 'triangles' | 'newPrograms') =>
    Math.max(...runs.map((run) => run[name]))
  const section = (name: keyof RenderTimes) => {
    const measured = runs.flatMap((run) => run[name] ?? [])
    return measured.length > 0 ? median(measured) : null
  }
  return {
    slowFramePct: time('slowFramePct'),
    cpuP95Ms: time('cpuP95Ms'),
    drawCalls: most('drawCalls'),
    triangles: most('triangles'),
    newPrograms: most('newPrograms'),
    bellShadowMs: section('bellShadowMs'),
    instancesMs: section('instancesMs'),
  }
}

export interface PerfJudgement {
  summary: PerfSummary | null
  /** 재지 못했거나 잰 값을 믿을 수 없는 까닭 */
  invalid: string[]
}

/** 잰 값을 믿을 수 있는지 보고 요약한다. 기준과 견주는 일은 모든 회차가 끝난 뒤에 한다 */
export function judgePerf(
  raw: RawPerf,
  draw: DrawProbe,
  render: RenderTimes,
  verdict: boolean,
): PerfJudgement {
  const problems: string[] = []
  const invalid = (text: string) => problems.push(text)

  const { game, ownFrames } = raw
  const count = tailCount(game.frames, raw.elapsedMs)
  const frames = count > 0 ? game.frames.slice(-count) : []
  const cpu = count > 0 ? game.cpu.slice(-count) : []

  if (raw.canvas?.join('×') !== `${VIEW.width}×${VIEW.height}`) {
    invalid(
      `그리기 버퍼가 ${raw.canvas?.join('×') ?? '없음'}이다(기대 ${VIEW.width}×${VIEW.height})`,
    )
  }
  if (raw.wasHidden) invalid('재는 동안 페이지가 숨은 적이 있다')
  if (frames.length === 0 || cpu.length === 0) {
    invalid(`perf()가 빈 값을 줬다(frames ${game.frames.length}개, cpu ${game.cpu.length}개)`)
    return { summary: null, invalid: problems }
  }
  if (Math.abs(game.cpu.length - game.frames.length) > 1) {
    invalid(`perf()의 frames ${game.frames.length}개와 cpu ${game.cpu.length}개의 수가 다르다`)
  }
  if (![...frames, ...cpu].every((v) => Number.isFinite(v) && v >= 0)) {
    invalid('perf()에 음수나 숫자가 아닌 값이 있다')
  }
  if (Math.abs(frames.length - ownFrames.length) > Math.max(2, ownFrames.length * 0.02)) {
    invalid(
      `perf()의 프레임 ${frames.length}개가 하니스가 센 ${ownFrames.length}개와 2% 넘게 다르다`,
    )
  }
  const longest = Math.max(...frames, ...ownFrames)
  if (longest > FRAME_GAP_MS) {
    invalid(`rAF 간격이 ${longest.toFixed(1)} ms까지 벌어졌다(${FRAME_GAP_MS} ms 이하여야 한다)`)
  }
  const throttled = findThrottling(ownFrames, cpu)
  if (throttled) invalid(throttled)
  if (draw.maxDrawCalls === 0) invalid('드로우콜이 0이다. 아무것도 그리지 않았다')
  if (draw.multiDraw) invalid('WEBGL_multi_draw를 써서 드로우콜과 삼각형을 셀 수 없다')

  if (verdict && render.bellShadowMs === null) invalid('극좌표 맵 갱신 시간(bellShadowMs)이 없다')
  if (verdict && render.instancesMs === null) {
    invalid('인스턴스 속성 갱신 시간(instancesMs)이 없다')
  }

  const slow = frames.filter((gap) => gap > PERF_LIMITS.slowFrameMs).length
  const summary: PerfSummary = {
    frames: spreadOf(frames),
    slowFramePct: (slow / frames.length) * 100,
    cpu: spreadOf(cpu),
    sim: game.sim.length > 0 ? spreadOf(game.sim.slice(-count)) : null,
    newPrograms: raw.newPrograms,
    drawCalls: draw.maxDrawCalls,
    triangles: draw.maxTriangles,
    ...render,
  }
  return { summary, invalid: problems }
}

// ── 페이지 안에서 도는 코드. 바깥 이름을 쓰면 안 된다 ──────────────

/** 문서가 열리기 전에 건다. 프로그램 링크는 드물어 재는 값에 영향을 주지 않는다 */
function installProgramCounter(): void {
  const counter = { linked: 0 }
  ;(window as unknown as { __harness: typeof counter }).__harness = counter
  for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
    const original = proto.linkProgram
    proto.linkProgram = function (program) {
      counter.linked++
      original.call(this, program)
    }
  }
}

async function recordInPage(ms: number): Promise<RawPerf> {
  const { __game: game, __harness: counter } = window as unknown as {
    __game: GameHandle
    __harness: { linked: number }
  }
  const ownFrames: number[] = []
  let wasHidden = document.hidden
  const onVisibility = () => {
    if (document.hidden) wasHidden = true
  }
  document.addEventListener('visibilitychange', onVisibility)

  // 프레임 경계에서 시작해야 두 쪽이 같은 프레임을 센다
  await new Promise<void>((done) => {
    const fallback = setTimeout(done, 2000)
    requestAnimationFrame(() => {
      clearTimeout(fallback)
      done()
    })
  })
  // 앞 구간(예열)을 닫고 새 구간을 연다
  game.perf()
  const linkedBefore = counter.linked
  const start = performance.now()
  await new Promise<void>((done) => {
    let last = start
    let running = true
    const tick = (now: number) => {
      if (!running) return
      ownFrames.push(Math.max(0, now - last))
      last = now
      if (now - start >= ms) done()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    // rAF가 멈춰도 스스로 끝난다
    setTimeout(() => {
      running = false
      done()
    }, ms + 1000)
  })
  const elapsedMs = performance.now() - start
  // 멈춘 채 끝난 마지막 간격도 남겨야 제한을 알아챈다
  const missing = elapsedMs - ownFrames.reduce((sum, v) => sum + v, 0)
  if (missing > 100) ownFrames.push(missing)
  const { frames, cpu, sim } = game.perf()
  document.removeEventListener('visibilitychange', onVisibility)
  const canvas = document.querySelector('canvas')
  return {
    game: { frames: [...frames], cpu: [...cpu], sim: [...sim] },
    ownFrames,
    elapsedMs,
    wasHidden,
    newPrograms: counter.linked - linkedBefore,
    canvas: canvas ? [canvas.width, canvas.height] : null,
  }
}

/** 재는 일이 끝난 뒤 30프레임 동안만 그리기 함수를 감싸 센다 */
async function countDrawsInPage(): Promise<DrawProbe> {
  const FRAMES = 30
  const proto = WebGL2RenderingContext.prototype
  const saved = {
    drawArrays: proto.drawArrays,
    drawElements: proto.drawElements,
    drawArraysInstanced: proto.drawArraysInstanced,
    drawElementsInstanced: proto.drawElementsInstanced,
    drawRangeElements: proto.drawRangeElements,
  }
  let calls = 0
  let triangles = 0
  let multiDraw = false
  const add = (mode: number, count: number, instances: number) => {
    calls++
    if (mode === proto.TRIANGLES) triangles += (count / 3) * instances
    else if (mode === proto.TRIANGLE_STRIP || mode === proto.TRIANGLE_FAN) {
      triangles += Math.max(0, count - 2) * instances
    }
  }
  proto.drawArrays = function (mode, first, count) {
    add(mode, count, 1)
    saved.drawArrays.call(this, mode, first, count)
  }
  proto.drawElements = function (mode, count, type, offset) {
    add(mode, count, 1)
    saved.drawElements.call(this, mode, count, type, offset)
  }
  proto.drawRangeElements = function (mode, start, end, count, type, offset) {
    add(mode, count, 1)
    saved.drawRangeElements.call(this, mode, start, end, count, type, offset)
  }
  proto.drawArraysInstanced = function (mode, first, count, instances) {
    add(mode, count, instances)
    saved.drawArraysInstanced.call(this, mode, first, count, instances)
  }
  proto.drawElementsInstanced = function (mode, count, type, offset, instances) {
    add(mode, count, instances)
    saved.drawElementsInstanced.call(this, mode, count, type, offset, instances)
  }
  const multi = document
    .querySelector('canvas')
    ?.getContext('webgl2')
    ?.getExtension('WEBGL_multi_draw')
  const multiProto = multi ? Object.getPrototypeOf(multi) : null
  const multiSaved = new Map<string, (...args: unknown[]) => void>()
  if (multiProto) {
    for (const name of Object.getOwnPropertyNames(multiProto)) {
      if (!name.startsWith('multiDraw')) continue
      const original = multiProto[name]
      multiSaved.set(name, original)
      multiProto[name] = function (...args: unknown[]) {
        multiDraw = true
        original.apply(this, args)
      }
    }
  }

  const result = { frames: 0, maxDrawCalls: 0, maxTriangles: 0 }
  await new Promise<void>((done) => {
    let first = true
    const tick = () => {
      // 처음 것은 프레임 중간부터 센 값이라 버린다
      if (!first) {
        result.frames++
        result.maxDrawCalls = Math.max(result.maxDrawCalls, calls)
        result.maxTriangles = Math.max(result.maxTriangles, triangles)
      }
      first = false
      calls = 0
      triangles = 0
      if (result.frames < FRAMES) requestAnimationFrame(tick)
      else done()
    }
    requestAnimationFrame(tick)
    setTimeout(done, 5000)
  })
  Object.assign(proto, saved)
  for (const [name, original] of multiSaved) multiProto[name] = original
  return { ...result, multiDraw }
}

// ── 실행 ──────────────────────────────────────────────────

export interface PerfRun {
  query: string
  quality: Quality
  seconds: number
  /** 합격을 가르는 측정인가. 아니면 기록만 한다 */
  verdict: boolean
  windowBefore: WindowProbe
  windowAfter: WindowProbe
  summary: PerfSummary | null
  draw: DrawProbe
  /** snapshot()이 준 그대로. 구간 시각 같은 render의 값이 여기 온다 */
  snapshot: unknown
  raw: RawPerf
}

async function measure(page: Page, seconds: number) {
  await page.waitForTimeout(WARMUP_MS)
  const raw = await withDeadline(
    page.evaluate(recordInPage, seconds * 1000),
    seconds * 1000 + 15_000,
    '성능 측정',
  )
  const draw = await withDeadline(page.evaluate(countDrawsInPage), 15_000, '드로우콜 세기')
  const snapshot = await withDeadline(
    page.evaluate(() => (window as unknown as { __game: GameHandle }).__game.snapshot()),
    15_000,
    'snapshot()',
  )
  return { raw, draw, snapshot }
}

/** 한 번 연 부하 장면을 잰다. 믿을 수 없는 측정만 `fail`로 알리고 기준과는 견주지 않는다 */
export async function runPerf(
  browser: Browser,
  origin: string,
  quality: Quality,
  seconds: number,
  label: string,
  /** `readable`은 가독성 강화. 적마다 외곽선이 붙어 삼각형이 가장 많다 */
  { scene, readable }: { scene: PerfScene; readable: boolean },
  fail: (failure: Failure) => void,
): Promise<PerfRun> {
  const query = `?${new URLSearchParams({ scenario: scene, quality, ...(readable ? { readable: '1' } : {}) })}`
  const verdict = isVerdict(quality, seconds)
  const invalid = (text: string) =>
    fail({ check: 'perf', kind: 'invalid', message: `${label} ${text} | ${query}` })
  const opened = await openPage(browser, origin)
  const { page } = opened
  try {
    const windowBefore = await probeWindow(page)
    for (const text of probeProblems(windowBefore)) invalid(`재기 전: ${text}`)
    await page.addInitScript(installProgramCounter)
    await openScene(opened, origin, query)
    const { raw, draw, snapshot } = await measure(page, seconds)
    for (const text of opened.takeProblems()) invalid(text)
    if (await page.evaluate(() => document.querySelector('.menu') !== null)) {
      invalid('메뉴가 화면을 덮어 장면이 멈췄다')
    }
    const judged = judgePerf(raw, draw, renderTimesOf(snapshot), verdict)
    for (const text of judged.invalid) invalid(text)
    const windowAfter = await probeWindow(page)
    for (const text of probeProblems(windowAfter)) invalid(`잰 뒤: ${text}`)
    return {
      query,
      quality,
      seconds,
      verdict,
      windowBefore,
      windowAfter,
      summary: judged.summary,
      draw,
      snapshot,
      raw,
    }
  } finally {
    if (browser.isConnected()) await opened.close()
  }
}
