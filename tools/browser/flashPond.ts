// 못골, 숲, 숯어미의 실제 전투를 재는 섬광 검사(06의 18.6절). 완주 봇의 기록을 진짜 게임 화면에 넣고 계기까지 합친 창을 센다.
// 화면은 제목에서 '시작'을 눌러 연다. 안내와 알림, 땅을 기다리는 덮개까지 사람이 보는 그대로다.
import { resolve } from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { build } from 'vite'
import type { SimEvent } from '../../src/shared/types.ts'
import type { ReplayEntry } from '../../src/sim/replay.ts'
import {
  countScreens,
  FLASH_LIMITS,
  installCssClock,
  judgePhase,
  lineOf,
  type PhaseResult,
  type RecordedId,
  type TickCount,
  WINDOWS,
} from './flash.ts'
import type { PondRecord, Spot } from './flashPondRecord.ts'
import { type Failure, type GameHandle, launchChrome, openPage, withDeadline } from './launch.ts'

/** 세기 전에 먼저 보아 두는 틱. 칸마다의 극값이 싸움 앞의 어둠까지 거슬러 올라간다 */
const LEAD_TICKS = 900
/** 앞을 그리지 않고 지나갈 때, 이만큼은 그려서 땅과 셰이더를 준비한다 */
const WARM_TICKS = 60
/** 이웃한 두 조각이 겹치는 틱. 경계에 걸친 60틱 창을 놓치지 않는다 */
const { windowTicks: OVERLAP } = FLASH_LIMITS
/** 통째로 잴 때 한 조각의 길이 */
const WHOLE_SPAN = 3000
/** 화면의 싸움이 기록과 이만큼 어긋나면 다른 싸움이다(m) */
const DRIFT = 0.05
/** 싸움이 기록과 갈리면 처음부터 다시 잰다 */
const MAX_TRIES = 3
const PART_LIMIT_MS = 1_800_000

class DriftError extends Error {}

export interface Span {
  /** 판정하는 틱 [from, to) */
  from: number
  to: number
}

// ── 기록 ──────────────────────────────────────────────────

/**
 * 봇을 화면과 같은 Chrome에서 돌려 기록을 만든다. Node와 Chrome의 부동소수점은 마지막 자리가 달라,
 * Node에서 만든 기록은 수천 틱 뒤에 다른 싸움이 되기도 한다
 */
async function recordPonds(
  ids: readonly RecordedId[],
  seeds: readonly number[],
): Promise<PondRecord[]> {
  const built = await build({
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    root: resolve(import.meta.dirname, '../..'),
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve(import.meta.dirname, 'flashPondRecord.ts'),
        formats: ['iife'],
        name: '__pondRecorder',
      },
    },
  })
  const [bundle] = [built].flat()
  if (!('output' in bundle)) throw new Error('봇을 묶지 못했다')
  const browser = await launchChrome()
  try {
    const page = await browser.newPage()
    await page.addScriptTag({ content: bundle.output[0].code })
    return await withDeadline(
      page.evaluate(
        ([ids, seeds]) => {
          const { __pondRecorder: recorder } = window as unknown as {
            __pondRecorder: typeof import('./flashPondRecord.ts')
          }
          return recorder.recordPonds(ids, seeds)
        },
        [ids, seeds] as const,
      ),
      60_000 + seeds.length * 120_000,
      '봇의 기록',
    )
  } finally {
    await browser.close()
  }
}

// ── 잴 구간 ────────────────────────────────────────────────

/** 처음부터 끝까지를 이웃과 겹치는 조각으로 나눈다 */
export function wholeSpans(end: number, start = 0): Span[] {
  const count = Math.max(1, Math.round((end - start) / WHOLE_SPAN))
  const size = Math.ceil((end - start) / count)
  return Array.from({ length: count }, (_, i) => ({
    from: start + i * size,
    to: Math.min(start + (i + 1) * size + OVERLAP, end),
  }))
}

/**
 * 60틱 안에 겹칠수록 무거운 사건. 걸은 거리(m)의 두 배를 더하고 열기의 제곱을 곱한다. 바닥이 밝고 넓으면
 * 때리지 않고 걷기만 해도 기둥의 그림자와 바닥의 무늬가 지나가며 센 섬광이 셋에 이른다
 */
const WEIGHTS: Partial<Record<SimEvent['type'], number>> = {
  quenched: 3,
  // 울림쇠는 고리가 잇달아 번지고 담금이 곧 뒤따른다
  skillStruck: 2,
  boilOpened: 2,
  enemyDied: 1,
  hitLanded: 1,
  playerHurt: 1,
}
/** 고르는 자리의 수(시드 1~8을 통째로 잰 최댓값이 이 안에 든다)와, 무거운 60틱의 앞뒤로 더 재는 틱 */
const PICKS = 9
/** 부활처럼 옮겨진 틱을 걸은 것으로 보지 않는다(m) */
const MAX_STEP = 0.5
const AROUND = { before: 60, after: 90 }

/** 싸움이 가장 겹친 60틱들을 무거운 차례로 골라 그 둘레를 잰다. 겹치면 하나로 잇는다 */
export function heavySpans(
  { events, trail, start, end }: Pick<PondRecord, 'events' | 'trail' | 'start' | 'end'>,
  picks = PICKS,
): Span[] {
  const loads = new Float64Array(end + FLASH_LIMITS.windowTicks + 1)
  // 한 틱에 여럿을 맞혀도 한 번의 빛이다
  for (const key of new Set(events.map(({ type, tick }) => `${tick} ${type}`))) {
    const [tick, type] = key.split(' ')
    if (Number(tick) <= end) loads[Number(tick)] += WEIGHTS[type as SimEvent['type']] ?? 0
  }
  // trail[n]은 n + 1틱을 마친 값이다. 담금은 열기를 비우므로 그 틱의 앞을 본다
  for (let tick = Math.max(start, 2); tick <= end; tick++) {
    const { [tick - 2]: before, [tick - 1]: after } = trail
    const step = Math.hypot(after.x - before.x, after.z - before.z)
    loads[tick] = (loads[tick] + 2 * Math.min(step, MAX_STEP)) * before.heat ** 2
  }
  const windows: { from: number; weight: number }[] = []
  let weight = 0
  for (let from = end; from > start; from--) {
    weight += loads[from] - loads[from + FLASH_LIMITS.windowTicks]
    if (weight > 0) windows.push({ from, weight })
  }
  windows.sort((a, b) => b.weight - a.weight || a.from - b.from)
  const chosen: Span[] = []
  for (const { from } of windows) {
    if (chosen.length >= picks) break
    if (chosen.some((each) => from + FLASH_LIMITS.windowTicks > each.from && from < each.to))
      continue
    const to = Math.min(from + FLASH_LIMITS.windowTicks + AROUND.after, end)
    chosen.push({ from: Math.max(from - AROUND.before, start), to })
  }
  chosen.sort((a, b) => a.from - b.from)
  return chosen.reduce<Span[]>((joined, span) => {
    const last = joined.at(-1)
    if (last && span.from - LEAD_TICKS / 2 <= last.to) last.to = Math.max(last.to, span.to)
    else joined.push({ ...span })
    return joined
  }, [])
}

// ── 화면 ──────────────────────────────────────────────────

interface PondHandle extends GameHandle {
  view(): { time: { tick: number }; player: Spot & { health: number } }
  exec(command: ReplayEntry['cmd']): void
}
type PondPage = {
  __game: PondHandle
  __cssClock(tick: number): void
  __pond: {
    load(entries: ReplayEntry[]): void
    /** 끄면 상태만 나아가고 그리지 않는다 */
    draw(isOn: boolean): void
    frame(): void
    /** 기록의 한 틱을 넣고 그린다. 땅을 기다리는 프레임도 화면이므로 그대로 둔다. 지금의 틱을 준다 */
    step(): Promise<number>
  }
}

/**
 * rAF를 손으로 넘긴다. 도구가 부를 때만 게임의 프레임이 돌고 한 프레임이 한 틱이다.
 * 게임의 코드는 손대지 않으므로 사람이 하는 판과 같은 화면이 나온다
 */
function installStepper(): void {
  // 창이 열린 채로 오래 재므로 사람의 마우스가 지나가거나 초점이 옮겨 가면 조준과 멈춤이 끼어든다
  const real = ['blur', 'pointermove', 'pointerdown', 'pointerup', 'pointercancel']
  for (const type of [...real, 'mousedown', 'mouseup', 'auxclick', 'keydown', 'keyup']) {
    const block = (event: Event) => event.isTrusted && event.stopImmediatePropagation()
    window.addEventListener(type, block, true)
  }
  let waiting: { id: number; run: FrameRequestCallback }[] = []
  let serial = 0
  let now = 1000
  window.requestAnimationFrame = (run) => {
    serial += 1
    waiting.push({ id: serial, run })
    return serial
  }
  window.cancelAnimationFrame = (gone) => {
    waiting = waiting.filter(({ id }) => id !== gone)
  }
  const { prototype } = WebGL2RenderingContext
  // 지우고 옮기는 것까지 막아야 캔버스가 그대로라 화면의 주사율을 기다리지 않는다
  const names = [
    ...(['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const),
    ...(['clear', 'blitFramebuffer', 'invalidateFramebuffer'] as const),
  ]
  const kept = names.map((name) => prototype[name])
  let entries: ReplayEntry[] = []
  let next = 0
  let fed = -1
  let isDrawing = true
  const channel = new MessageChannel()
  /** 밀린 일을 비운다. 타이머는 4 ms씩 걸리므로 그리지 않고 지나가는 동안에는 쪽지로 대신한다 */
  const turn = () =>
    new Promise((done) => {
      if (isDrawing) setTimeout(done, 0)
      else {
        channel.port1.onmessage = done
        channel.port2.postMessage(0)
      }
    })
  const frame = () => {
    // 1/60초보다 아주 조금 길어 누적기가 틱 하나를 빠뜨리지 않는다
    now += 16.666667
    const due = waiting
    waiting = []
    for (const { run } of due) run(now)
  }
  ;(window as unknown as PondPage).__pond = {
    load(all) {
      entries = all
    },
    draw(isOn) {
      isDrawing = isOn
      names.forEach((name, i) => {
        Object.assign(prototype, { [name]: isOn ? kept[i] : () => {} })
      })
    },
    frame,
    async step() {
      const { __game: game } = window as unknown as PondPage
      const { tick } = game.view().time
      if (fed !== tick) {
        fed = tick
        for (; next < entries.length && entries[next].tick <= tick; next++) {
          game.exec(entries[next].cmd)
        }
      }
      frame()
      // 계기는 시그널이 바뀐 뒤 따로 그려진다
      await turn()
      // 시렁의 고르기는 '나중에'로 닫는다. 고른 방울은 기록의 명령이 가져간다
      // 쓰러졌으면 결과 화면이고 그 단추는 페이지를 다시 연다
      const buttons = document.querySelectorAll<HTMLElement>('.menu button')
      if (buttons.length > 0 && game.view().player.health > 0) {
        buttons[buttons.length - 1].click()
        await turn()
      }
      const after = game.view().time.tick
      // 땅을 만드는 스레드에 시간을 준다
      if (after === tick) await new Promise((done) => setTimeout(done, 20))
      return after
    },
  }
}

async function openGame(page: Page, origin: string, query: string): Promise<void> {
  await page.goto(`${origin}/${query}`, { waitUntil: 'load', timeout: 30_000 })
  // 기본은 rAF마다 살피는데, 여기서는 rAF가 저절로 돌지 않는다
  const often = { timeout: 60_000, polling: 100 }
  await page.waitForFunction(() => '__game' in window, undefined, often)
  await withDeadline(
    page.evaluate(() => (window as unknown as PondPage).__game.ready()),
    60_000,
    `${query} 셰이더와 청크 준비(ready())`,
  )
}

/** 청크가 늦었다는 게임의 알림 */
const SKIPPED_LATE = /\[스트리밍\] 청크 \d+가 .* 늦었다/
/** 땅이 끝내 준비되지 않으면 그만둔다 */
const MAX_HELD_FRAMES = 3000

function requireSame(tick: number, { x, z, heat }: Spot, trail: readonly Spot[]): void {
  const { [tick - 1]: known } = trail
  if (!known) return
  if (Math.hypot(x - known.x, z - known.z) <= DRIFT && heat === known.heat) return
  throw new DriftError(`${tick}틱의 싸움이 기록과 다르다. 빌드가 지금 코드와 다르거나 낡았다`)
}

async function advance(page: Page, stop: number, trail: readonly Spot[]): Promise<void> {
  for (let held = 0, tick = -1; tick < stop; ) {
    const [now, spot] = await page.evaluate(async (stop) => {
      const { __game: game, __pond: pond, __cssClock: clock } = window as unknown as PondPage
      const until = Math.min(stop, game.view().time.tick + 100)
      for (let i = 0; i < 200 && game.view().time.tick < until; i++) await pond.step()
      const { time, player } = game.view()
      clock(time.tick)
      return [time.tick, { x: player.x, z: player.z, heat: player.heat }] as const
    }, stop)
    requireSame(now, spot, trail)
    held = now === tick ? held + 200 : 0
    if (held > MAX_HELD_FRAMES) throw new Error(`${now}틱: 땅이 준비되지 않는다`)
    tick = now
  }
}

/** 구간 하나를 창 하나에서 센다. 앞의 `LEAD_TICKS`도 세지만 판정에는 넣지 않는다 */
async function countSpan(
  page: Page,
  { id, seed, replay, trail }: PondRecord,
  { from, to }: Span,
  /** 빨리 감기를 마치고 세기 바로 앞에서 부른다 */
  onReady: () => void,
): Promise<TickCount[]> {
  const start = Math.max(from - LEAD_TICKS, 0)
  await page.evaluate(async (entries) => {
    const { __pond: pond } = window as unknown as PondPage
    const rest = () => new Promise((done) => setTimeout(done, 20))
    pond.load(entries)
    pond.frame()
    await rest()
    document.querySelector<HTMLElement>('.menu button')?.click()
    for (let i = 0; i < 500 && document.querySelector('.screen.title'); i++) {
      pond.frame()
      await rest()
    }
  }, replay.entries)
  if (start > WARM_TICKS) {
    await page.evaluate(() => (window as unknown as PondPage).__pond.draw(false))
    await advance(page, start - WARM_TICKS, trail)
    await page.evaluate(() => (window as unknown as PondPage).__pond.draw(true))
  }
  await advance(page, start, trail)
  await page.evaluate(() => (window as unknown as PondPage).__game.ready())
  onReady()
  const label = `${id} 시드 ${seed} ${start}틱부터`
  const step = async (index: number) => {
    const want = start + index + 1
    for (let held = 0; ; held++) {
      const { tick, x, z, heat } = await page.evaluate(async (want) => {
        const { __game: game, __pond: pond, __cssClock: clock } = window as unknown as PondPage
        const tick = await pond.step()
        clock(want)
        const { x, z, heat } = game.view().player
        return { tick, x, z, heat }
      }, want)
      if (tick > want || held > MAX_HELD_FRAMES) throw new Error(`${want}틱 대신 ${tick}틱이다`)
      if (tick < want) continue
      requireSame(tick, { x, z, heat }, trail)
      return
    }
  }
  const counts = await countScreens(page, label, to - start, step)
  return counts.slice(from - start)
}

// ── 판정 ──────────────────────────────────────────────────

/** 조각들의 결과를 장면과 시드 하나로 합친다. 횟수는 가장 많은 조각의 것이다 */
export function mergeParts(parts: readonly PhaseResult[]): PhaseResult {
  const [first] = parts
  const most = (name: 'up' | 'down' | 'fine' | 'red') =>
    parts.map((each) => each[name]).reduce((a, b) => (b.flashes > a.flashes ? b : a))
  const max = (of: (each: PhaseResult) => number) => Math.max(...parts.map(of))
  return {
    ...first,
    ticks: parts.reduce((sum, { ticks }) => sum + ticks, 0),
    ...{ up: most('up'), down: most('down'), fine: most('fine'), red: most('red') },
    sameTick: { up: max((each) => each.sameTick.up), down: max((each) => each.sameTick.down) },
    mostPixels: max((each) => each.mostPixels),
    mostRedPixels: max((each) => each.mostRedPixels),
    smallRepeatTicks: max((each) => each.smallRepeatTicks),
    mostRepeated: max((each) => each.mostRepeated),
    counts: parts.flatMap(({ counts }) => counts),
  }
}

export async function runPondFlash(
  origin: string,
  ids: readonly RecordedId[],
  seeds: readonly number[],
  /** 처음부터 끝까지 잰다. 아니면 무거운 구간만 고른다 */
  isWhole: boolean,
  results: PhaseResult[],
  fail: (failure: Failure) => void,
): Promise<void> {
  const jobs = (await recordPonds(ids, seeds)).flatMap((record) => {
    const { id, seed, start, end } = record
    if (end - start < FLASH_LIMITS.windowTicks) {
      const message = `${id} 시드 ${seed} 그 장면에 이르기 전에 쓰러진다. 다른 시드로 잰다`
      fail({ check: 'flash', kind: 'invalid', message })
      return []
    }
    const spans = isWhole ? wholeSpans(end, start) : heavySpans(record)
    return spans.map((span) => ({ record, span, tries: 1 }))
  })
  const parts = new Map<string, { from: number; result: PhaseResult }[]>()
  const measure = async (browser: Browser, { record, span, tries }: (typeof jobs)[number]) => {
    const { id, seed, replay } = record
    const key = `${id}${seed}`
    const query = `?quality=high&seed=${replay.seeds.run}`
    const add = (kind: Failure['kind'], text: string) =>
      fail({
        check: 'flash',
        kind,
        message: `${id} 시드 ${seed} ${text} | 기록 ${span.from}~${span.to}틱`,
      })
    const opened = await openPage(browser, origin)
    try {
      // 첫 실행의 빛 안내와 밝기 맞춤을 이미 본 것으로 둔다
      await opened.page.addInitScript(() => {
        const seen = { light: true, brightness: true }
        localStorage.setItem('soedureum.settings', JSON.stringify({ version: 1, seen }))
      })
      await opened.page.addInitScript(installStepper)
      await opened.page.addInitScript(installCssClock)
      await openGame(opened.page, origin, query)
      const counts = await withDeadline(
        countSpan(opened.page, record, span, () => {
          // 빨리 감는 동안에는 사람보다 몇 배 빨리 걸어 땅이 늦는다. 세지 않는 화면이므로 그 알림만 버린다
          const known = opened.takeProblems().filter((text) => !SKIPPED_LATE.test(text))
          for (const text of known) add('invalid', text)
        }),
        PART_LIMIT_MS,
        '구간 하나',
      )
      const { result, over, warnings } = judgePhase(id, seed, 'screen', counts, span.from)
      parts.set(key, [...(parts.get(key) ?? []), { from: span.from, result }])
      for (const text of over) add('limit', text)
      for (const text of warnings) console.warn(`[섬광] 경고: ${id} 시드 ${seed} ${text}`)
      for (const text of opened.takeProblems()) add('invalid', text)
    } catch (error) {
      if (error instanceof DriftError && tries < MAX_TRIES) {
        jobs.push({ record, span, tries: tries + 1 })
        return
      }
      add('invalid', (error as Error).message.split('\n')[0])
    } finally {
      if (browser.isConnected()) await opened.close()
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(WINDOWS, jobs.length) }, async () => {
      const browser = await launchChrome()
      try {
        for (let job = jobs.shift(); job; job = jobs.shift()) await measure(browser, job)
      } finally {
        await browser.close()
      }
    }),
  )
  for (const key of ids.flatMap((id) => seeds.map((seed) => `${id}${seed}`))) {
    const done = parts.get(key)?.sort((a, b) => a.from - b.from)
    if (!done) continue
    const merged = mergeParts(done.map(({ result }) => result))
    results.push(merged)
    console.log(lineOf(merged))
  }
}
