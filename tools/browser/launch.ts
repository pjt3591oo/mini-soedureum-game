import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { cpus, release, totalmem } from 'node:os'
import { extname, resolve, sep } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright-core'

/** 캡처와 측정의 화면 크기. 기기 픽셀 비율은 1로 고정한다 */
export const VIEW = { width: 1920, height: 1080 }

/** 검사를 더 이어 갈 수 없는 오류. 변형 하나의 실패와 구분한다 */
export class FatalError extends Error {}

/** 하니스가 부르는 디버그 API(06의 17.1절). 계약의 일부만 적는다 */
export interface GameHandle {
  step(n: number): void
  snapshot(): unknown
  ready(): Promise<void>
  perf(): { frames: number[]; cpu: number[]; sim: number[] }
  lookReport(): Promise<unknown>
}

export interface Failure {
  check: 'look' | 'flash' | 'perf' | 'run'
  /** limit: 기준을 벗어났다. invalid: 재지 못했거나 잰 값을 믿을 수 없다 */
  kind: 'limit' | 'invalid'
  message: string
}

export async function withDeadline<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label}: 제한 시간 ${Math.round(ms / 1000)}초를 넘겼다`)),
      ms,
    )
  })
  try {
    return await Promise.race([work, late])
  } finally {
    clearTimeout(timer)
  }
}

// ── 정적 서버 ──────────────────────────────────────────────

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

export interface StaticServer {
  origin: string
  close(): Promise<void>
}

/** 폴더 하나를 127.0.0.1의 빈 포트로 내보낸다 */
export async function serveStatic(root: string): Promise<StaticServer> {
  const base = resolve(root)
  const reply = async (url: string, res: ServerResponse) => {
    let path: string
    try {
      path = decodeURIComponent(new URL(url, 'http://127.0.0.1').pathname)
    } catch {
      res.writeHead(400).end()
      return
    }
    const file = resolve(base, `.${path.endsWith('/') ? `${path}index.html` : path}`)
    if (!file.startsWith(base + sep) || file.includes('\0')) {
      res.writeHead(403).end()
      return
    }
    try {
      const body = await readFile(file)
      const type = MIME[extname(file)] ?? 'application/octet-stream'
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body)
    } catch {
      res.writeHead(404).end()
    }
  }
  const server = createServer((req, res) => {
    if (req.method === 'GET') void reply(req.url ?? '/', res)
    else res.writeHead(405).end()
  })
  await new Promise<void>((done, fail) => {
    server.once('error', fail)
    server.listen(0, '127.0.0.1', done)
  })
  const { port } = server.address() as AddressInfo
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((done) => {
        server.close(() => done())
        server.closeAllConnections()
      }),
  }
}

// ── Chrome ────────────────────────────────────────────────

/** 설치된 Chrome을 임시 프로필로, 창이 보이게 띄운다. 프로필은 닫을 때 playwright가 지운다 */
export function launchChrome(): Promise<Browser> {
  return chromium.launch({
    channel: 'chrome',
    headless: false,
    timeout: 30_000,
    args: ['--window-position=0,0', '--mute-audio'],
  })
}

export interface OpenedPage {
  page: Page
  /** 콘솔 오류, 잡히지 않은 예외, 같은 출처 밖의 요청. 읽으면 비운다 */
  takeProblems(): string[]
  close(): Promise<void>
}

export async function openPage(browser: Browser, origin: string): Promise<OpenedPage> {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 })
  const page = await context.newPage()
  let problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`콘솔 오류: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`잡히지 않은 예외: ${error.message}`))
  page.on('crash', () => problems.push('페이지가 죽었다'))
  page.on('request', (request) => {
    const url = request.url()
    if (/^(https?|wss?):/.test(url) && new URL(url).origin !== origin) {
      problems.push(`같은 출처 밖의 요청: ${url}`)
    }
  })
  return {
    page,
    takeProblems() {
      const taken = [...new Set(problems.map((text) => text.replace(/\s+/g, ' ')))]
      problems = []
      return taken
    },
    close: () => context.close(),
  }
}

/** 장면을 열고 ready()까지 기다린다. __game은 준비가 끝나기 전에 생기므로 둘을 따로 잰다 */
export async function openScene(opened: OpenedPage, origin: string, query: string): Promise<void> {
  const { page } = opened
  await page.goto(`${origin}/${query}`, { waitUntil: 'load', timeout: 30_000 })
  try {
    await page.waitForFunction(() => '__game' in window, undefined, { timeout: 20_000 })
  } catch {
    const seen = opened.takeProblems()
    const detail = seen.length > 0 ? ` (${seen.join(' / ')})` : ''
    throw new FatalError(`${query}: 20초 안에 window.__game이 생기지 않았다${detail}`)
  }
  await withDeadline(
    page.evaluate(() => (window as unknown as { __game: GameHandle }).__game.ready()),
    60_000,
    `${query} 셰이더와 청크 준비(ready())`,
  )
}

// ── 창 상태와 rAF 제한 ──────────────────────────────────────

/** 빈 화면에서도 이보다 느리면 장면 탓이 아니라 창이나 화면이 갱신을 막는 것이다 */
const PROBE_LIMIT_MS = 20

export interface WindowProbe {
  windowState: string
  visibility: string
  /** 빈 페이지의 rAF 간격 중앙값. 화면 주사율을 함께 알려 준다 */
  rafMedianMs: number
  rafCount: number
}

/**
 * 빈 페이지를 열어 창이 화면을 제때 갱신하는지 1초 동안 본다.
 * playwright는 페이지를 늘 보이는 것으로 흉내 내서, 창을 가리거나 최소화해도 visibilityState가
 * 바뀌지 않고 rAF도 느려지지 않는다(Chrome 159, macOS에서 확인). 그래서 최소화는 창 상태로,
 * 제한은 rAF 간격으로 알아낸다. 제한 없이 가려지기만 한 창은 알아내지 못한다.
 */
export async function probeWindow(page: Page): Promise<WindowProbe> {
  await page.goto('about:blank')
  const session = await page.context().newCDPSession(page)
  const { bounds } = await session.send('Browser.getWindowForTarget')
  await session.detach()
  const raf = await withDeadline(
    page.evaluate(
      () =>
        new Promise<{ gaps: number[]; visibility: string }>((done) => {
          const gaps: number[] = []
          let last = performance.now()
          const tick = (now: number) => {
            gaps.push(now - last)
            last = now
            requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
          // rAF가 아예 멈춰도 끝나도록 시계로 끝낸다
          setTimeout(() => done({ gaps, visibility: document.visibilityState }), 1000)
        }),
    ),
    15_000,
    '창 상태 확인',
  )
  const sorted = raf.gaps.toSorted((a, b) => a - b)
  return {
    windowState: bounds.windowState ?? 'unknown',
    visibility: raf.visibility,
    rafMedianMs: sorted[sorted.length >> 1] ?? Number.POSITIVE_INFINITY,
    rafCount: sorted.length,
  }
}

export function probeProblems(probe: WindowProbe): string[] {
  const problems: string[] = []
  if (probe.windowState === 'minimized') problems.push('창이 최소화돼 있다')
  if (probe.visibility !== 'visible') problems.push(`페이지가 ${probe.visibility} 상태다`)
  if (probe.rafMedianMs > PROBE_LIMIT_MS) {
    problems.push(
      `빈 화면의 rAF 간격 중앙값이 ${probe.rafMedianMs.toFixed(1)} ms다(${PROBE_LIMIT_MS} ms 이하여야 한다). 창이 가려졌거나 화면이 꺼졌을 수 있다`,
    )
  }
  return problems
}

// ── 장비 기록 ──────────────────────────────────────────────

export interface Machine {
  model: string
  cpu: string
  memoryGb: number
  os: string
  node: string
  chrome: string
  gpu: string
  power: 'ac' | 'battery' | 'unknown'
  batteryPct: number | null
  lowPowerMode: boolean | null
}

function capture(command: string, args: string[]): string {
  try {
    return execFileSync(command, args, { encoding: 'utf8', timeout: 5000, stdio: 'pipe' }).trim()
  } catch {
    return ''
  }
}

export async function describeMachine(browser: Browser, page: Page): Promise<Machine> {
  const battery = capture('pmset', ['-g', 'batt'])
  // 새 macOS는 powermode(0 보통, 1 저전력, 2 고성능), 옛것은 lowpowermode로 적는다
  const lowPower = /^\s*(?:low)?powermode\s+(\d)/m.exec(capture('pmset', ['-g']))
  const pct = /(\d+)%/.exec(battery)
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return ''
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return name
  })
  return {
    model: capture('sysctl', ['-n', 'hw.model']) || 'unknown',
    cpu: cpus()[0]?.model ?? 'unknown',
    memoryGb: Math.round(totalmem() / 2 ** 30),
    os: `${process.platform} ${capture('sw_vers', ['-productVersion']) || release()}`,
    node: process.version,
    chrome: browser.version(),
    gpu,
    power: battery.includes("'AC Power'")
      ? 'ac'
      : battery.includes("'Battery Power'")
        ? 'battery'
        : 'unknown',
    batteryPct: pct ? Number(pct[1]) : null,
    lowPowerMode: lowPower ? lowPower[1] === '1' : null,
  }
}

export function gpuProblem(machine: Machine): string | null {
  if (machine.gpu === '') return 'WebGL2를 쓸 수 없다'
  if (/swiftshader|llvmpipe|software/i.test(machine.gpu)) {
    return `GPU가 아니라 소프트웨어로 그린다(${machine.gpu})`
  }
  return null
}
