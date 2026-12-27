import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Browser } from 'playwright-core'
import {
  FLASH_IDS,
  type FlashId,
  type PhaseResult,
  RECORDED,
  type RecordedId,
  runFlash,
  SEEDS,
} from './flash.ts'
import { runPondFlash } from './flashPond.ts'
import {
  describeMachine,
  type Failure,
  gpuProblem,
  launchChrome,
  type Machine,
  openPage,
  probeProblems,
  probeWindow,
  type StaticServer,
  serveStatic,
  VIEW,
  type WindowProbe,
  withDeadline,
} from './launch.ts'
import { type LookResult, runLook, VARIANT_IDS, type VariantId } from './look.ts'
import {
  combineRuns,
  findOverLimits,
  isVerdict,
  type PerfRun,
  type PerfScene,
  type PerfValues,
  type Quality,
  runPerf,
} from './perf.ts'

const USAGE = `쓰는 법: node tools/browser/run.ts [look] [flash] [perf] [선택]
  검사 이름이 없으면 모두 돌린다.
  --variants=V1,V5   룩 검사의 변형(기본: V1~V15)
  --phases=chain     섬광 검사의 구간(기본: chain,pick,quench,melee,pond,forest,charMother)
  --seeds=1,2,3,4,5  섬광 검사에서 melee, pond, forest, charMother를 재는 시드. 하나라도 넘으면 떨어진다
  --whole            pond, forest, charMother를 처음부터 끝까지 잰다. 합격은 이것으로 정한다.
                     기본은 싸움이 겹친 구간만이라 미달을 빨리 찾을 뿐이다
  --seconds=60       성능을 재는 시간. 60초보다 짧으면 기록만 한다
  --runs=1           성능을 재는 횟수. 여러 번이면 중앙값으로 판정한다
  --quality=high     성능의 프리셋. high가 아니면 기록만 한다
  --scene=load       성능을 재는 장면. load는 고정 장면, horde는 실제로 싸우는 적 40체다
  --readable         성능을 가독성 강화를 켠 부하 장면에서 잰다
  --dist=dist-verify 검증용 빌드 폴더
  --out=artifacts    결과를 둘 폴더
종료 코드: 0 합격, 1 기준 미달, 2 재지 못했거나 잰 값을 믿을 수 없음`

const CHECKS = ['look', 'flash', 'perf'] as const
type Check = (typeof CHECKS)[number]

export interface Options {
  checks: Check[]
  variants: VariantId[]
  seconds: number
  runs: number
  quality: Quality
  phases: FlashId[]
  seeds: number[]
  whole: boolean
  scene: PerfScene
  readable: boolean
  dist: string
  out: string
}

function oneOf<T extends string>(value: string, allowed: readonly T[], name: string): T {
  const found = allowed.find((item) => item === value)
  if (found === undefined) {
    throw new Error(`${name}에 모르는 값 "${value}"이 왔다(${allowed.join(', ')})`)
  }
  return found
}

function wholeNumber(text: string, max: number, name: string): number {
  const value = Number(text)
  if (!/^\d+$/.test(text) || value < 1 || value > max) {
    throw new Error(`${name} 값은 1~${max}의 정수여야 한다("${text}")`)
  }
  return value
}

export function parseOptions(args: string[]): Options {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      variants: { type: 'string', default: VARIANT_IDS.join(',') },
      seconds: { type: 'string', default: '60' },
      runs: { type: 'string', default: '1' },
      quality: { type: 'string', default: 'high' },
      phases: { type: 'string', default: FLASH_IDS.join(',') },
      seeds: { type: 'string', default: SEEDS.join(',') },
      whole: { type: 'boolean', default: false },
      scene: { type: 'string', default: 'load' },
      readable: { type: 'boolean', default: false },
      dist: { type: 'string', default: 'dist-verify' },
      out: { type: 'string', default: 'artifacts' },
    },
  })
  const scene = oneOf(values.scene, ['load', 'horde'], '--scene')
  if (scene === 'horde' && values.readable) throw new Error('--readable은 load에서만 쓴다')
  const root = resolve(import.meta.dirname, '../..')
  const asked = new Set(positionals.map((name) => oneOf(name, CHECKS, '검사')))
  return {
    checks: asked.size > 0 ? CHECKS.filter((name) => asked.has(name)) : [...CHECKS],
    variants: [
      ...new Set(values.variants.split(',').map((id) => oneOf(id, VARIANT_IDS, '--variants'))),
    ],
    seconds: wholeNumber(values.seconds, 7200, '--seconds'),
    runs: wholeNumber(values.runs, 9, '--runs'),
    quality: oneOf(values.quality, ['low', 'medium', 'high'], '--quality'),
    phases: [...new Set(values.phases.split(',').map((id) => oneOf(id, FLASH_IDS, '--phases')))],
    seeds: [
      ...new Set(values.seeds.split(',').map((text) => wholeNumber(text, 999_999, '--seeds'))),
    ],
    whole: values.whole,
    scene,
    readable: values.readable,
    dist: resolve(root, values.dist),
    out: resolve(root, values.out),
  }
}

/** 실제 전투를 고른 구간만 재는가. 넘으면 미달이지만 넘지 않아도 합격은 아니다 */
export const isPartial = ({ checks, phases, whole }: Options): boolean =>
  checks.includes('flash') && !whole && RECORDED.some((id) => phases.includes(id))

/** 단계마다의 제한 시간과 별개로 전체를 끊는 시간 */
export function totalLimitMs(options: Options): number {
  const { checks, variants, phases, seeds, seconds, runs } = options
  let limit = 60_000
  if (checks.includes('look')) limit += variants.length * 60_000
  // 여러 창을 함께 재므로 창마다의 시간이 부하에 따라 몇 배로 는다. 멈춘 것만 끊는다
  if (checks.includes('flash')) limit += (phases.length + 1) * seeds.length * 1_800_000
  if (checks.includes('perf')) limit += runs * (seconds + 120) * 1000
  return limit
}

interface Results {
  startedAt: string
  durationMs: number
  options: Options
  machine: Machine | null
  window: WindowProbe | null
  view: typeof VIEW
  look: LookResult[]
  flash: PhaseResult[]
  perf: Omit<PerfRun, 'raw'>[]
  /** 기준과 견준 값. 여러 번 쟀으면 시간은 중앙값이다 */
  perfJudged: PerfValues | null
  failures: Failure[]
  exitCode: number
}

/** 모든 회차를 합쳐 기준과 견준다. 회차마다의 넘침은 결과 파일에 값으로만 남는다 */
export function judgeRuns(
  runs: readonly Pick<PerfRun, 'summary' | 'verdict' | 'query'>[],
  fail: (failure: Failure) => void,
): PerfValues | null {
  const values = combineRuns(runs.flatMap(({ summary }) => summary ?? []))
  if (!values || !runs.every(({ verdict }) => verdict)) return values
  const label = runs.length > 1 ? `${runs.length}회의 중앙값` : '1회차'
  for (const text of findOverLimits(values)) {
    fail({ check: 'perf', kind: 'limit', message: `${label} ${text} | ${runs[0].query}` })
  }
  return values
}

async function runChecks(
  browser: Browser,
  origin: string,
  outDir: string,
  results: Results,
  fail: (failure: Failure) => void,
): Promise<void> {
  const { options } = results
  const blank = await openPage(browser, origin)
  try {
    results.window = await probeWindow(blank.page)
    results.machine = await describeMachine(browser, blank.page)
  } finally {
    if (browser.isConnected()) await blank.close()
  }
  const { machine, window } = results
  console.log(
    `[장비] ${machine.model} ${machine.cpu}, ${machine.os}, Chrome ${machine.chrome}, 전원 ${machine.power}, 창 ${window.windowState}, 빈 화면 rAF ${window.rafMedianMs.toFixed(1)} ms`,
  )
  const invalid = (message: string) => fail({ check: 'run', kind: 'invalid', message })
  const gpu = gpuProblem(machine)
  if (gpu) invalid(gpu)
  if (options.checks.includes('perf')) {
    if (machine.lowPowerMode) invalid('저전력 모드가 켜져 있다. 끄고 다시 잰다')
    if (machine.power === 'battery') console.log('[성능] 배터리로 돌고 있다. 결과에 적어 둔다')
  }
  // 창이 이미 막혀 있으면 1분을 재도 쓸 수 없다. 화면을 더 차지하지 않고 바로 끝낸다
  const blocked = probeProblems(window)
  for (const text of blocked) invalid(text)
  if (blocked.length > 0 || gpu) return

  if (options.checks.includes('look')) {
    results.look = await runLook(browser, origin, options.variants, outDir, fail)
  }
  if (options.checks.includes('flash')) {
    const { phases, seeds, whole } = options
    await runFlash(browser, origin, phases, seeds, results.flash, fail)
    const recorded = phases.filter((id): id is RecordedId => RECORDED.some((each) => each === id))
    if (recorded.length > 0) {
      await runPondFlash(origin, recorded, seeds, whole, results.flash, fail)
    }
  }
  if (options.checks.includes('perf')) {
    for (let n = 1; n <= options.runs; n++) {
      const label = `${n}회차`
      const { raw, ...run } = await runPerf(
        browser,
        origin,
        options.quality,
        options.seconds,
        label,
        { scene: options.scene, readable: options.readable },
        fail,
      )
      results.perf.push(run)
      writeFileSync(join(outDir, `perf-${n}-raw.json`), JSON.stringify(raw))
      const s = run.summary
      if (s) {
        console.log(
          `[성능] ${label} ${options.seconds}초 ${s.frames.count}프레임: rAF p50 ${s.frames.p50.toFixed(1)} · p95 ${s.frames.p95.toFixed(1)} ms, 20 ms 초과 ${s.slowFramePct.toFixed(2)}%, CPU p95 ${s.cpu.p95.toFixed(2)} ms, 드로우콜 ${s.drawCalls}, 삼각형 ${s.triangles}, 새 프로그램 ${s.newPrograms}${run.verdict ? '' : ' (기록만 함)'}`,
        )
      }
    }
    results.perfJudged = judgeRuns(results.perf, fail)
  }
}

const LABEL = { look: '룩', flash: '섬광', perf: '성능', run: '실행' }

async function main(): Promise<number> {
  let options: Options
  try {
    options = parseOptions(process.argv.slice(2))
  } catch (error) {
    console.error(`[실행] ${(error as Error).message}\n${USAGE}`)
    return 2
  }
  // 창을 띄우기 전에 알 수 있는 잘못은 먼저 거른다
  if (!existsSync(join(options.dist, 'index.html'))) {
    console.error(`[실행] ${options.dist}에 index.html이 없다. 검증용 빌드를 먼저 만든다`)
    return 2
  }

  const started = new Date()
  const stamp = started.toISOString().replace(/[:.]/g, '-')
  const outDir = join(options.out, `browser-${stamp}`)
  mkdirSync(outDir, { recursive: true })
  const results: Results = {
    startedAt: started.toISOString(),
    durationMs: 0,
    options,
    machine: null,
    window: null,
    view: VIEW,
    look: [],
    flash: [],
    perf: [],
    perfJudged: null,
    failures: [],
    exitCode: 0,
  }
  const fail = (failure: Failure) => {
    results.failures.push(failure)
    const mark = failure.kind === 'limit' ? '기준 미달' : '측정 무효'
    console.error(`[${LABEL[failure.check]}] ${mark}: ${failure.message}`)
  }

  let server: StaticServer | undefined
  let browser: Browser | undefined
  try {
    server = await serveStatic(options.dist)
    browser = await launchChrome()
    await withDeadline(
      runChecks(browser, server.origin, outDir, results, fail),
      totalLimitMs(options),
      '전체 검사',
    )
  } catch (error) {
    const message = (error as Error).message.split('\n')[0]
    fail({ check: 'run', kind: 'invalid', message })
  } finally {
    // 닫기가 막혀도 끝난다. 남은 Chrome은 프로세스가 끝날 때 playwright가 죽인다
    if (browser) await withDeadline(browser.close(), 10_000, 'Chrome 닫기').catch(() => {})
    await server?.close()
  }

  const invalid = results.failures.some((failure) => failure.kind === 'invalid')
  results.exitCode = invalid ? 2 : results.failures.length > 0 ? 1 : 0
  results.durationMs = Date.now() - started.getTime()
  const file = join(outDir, 'result.json')
  writeFileSync(file, `${JSON.stringify(results, null, 2)}\n`)

  const where = relative(process.cwd(), file) || file
  if (results.exitCode === 0) {
    const notes: string[] = []
    if (options.checks.includes('perf') && !isVerdict(options.quality, options.seconds)) {
      notes.push('성능은 기록만 함')
    }
    if (isPartial(options)) notes.push('실제 전투는 고른 구간만 잼. 합격은 --whole로 정한다')
    const note = notes.length > 0 ? `(${notes.join(', ')})` : ''
    console.log(`[브라우저] 통과${note}: ${where}`)
  } else console.error(`[브라우저] 실패 ${results.failures.length}건: ${where}`)
  return results.exitCode
}

if (import.meta.main) process.exit(await main())
