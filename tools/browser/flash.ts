// 섬광 검사(06의 18.6절, 규칙은 01의 17.6절). 장면을 한 틱씩 넘기며 화면의 휘도가 몇 번 크게 바뀌는지 센다.
import { parentPort, Worker, workerData } from 'node:worker_threads'
import { inflateSync } from 'node:zlib'
import type { Browser, CDPSession, Page } from 'playwright-core'
import {
  type Failure,
  type GameHandle,
  launchChrome,
  type OpenedPage,
  openPage,
  openScene,
  VIEW,
  withDeadline,
} from './launch.ts'

export const FLASH_LIMITS = {
  /** 어느 60틱에서도 섬광은 이만큼까지다 */
  perWindow: 3,
  windowTicks: 60,
  /** 휘도(0~1)의 변화와 어두운 쪽의 상한 */
  change: 0.1,
  darkBelow: 0.8,
  /** 480×270에서 동시에 변한 화소. 21,824 ÷ 16 */
  pixels: 1364,
  /**
   * 이 틱 안에 같은 방향으로 바뀐 칸은 동시에 바뀐 것으로 친다(0.1초).
   * 번지거나 가장자리가 흐린 빛은 칸마다 문턱을 넘는 틱이 다르다
   */
  groupTicks: 6,
  /**
   * 칸마다 둘레 이만큼(9×9칸, 36 px, WCAG의 자로 시야 약 1°)을 고른 휘도로 판정한다.
   * 빛이 켜지면 둘레가 함께 밝아지지만, 몸이나 줄눈이 움직이면 밝아진 칸 옆에 어두워진 칸이 있다.
   * 고르지 않고 세면 빛을 모두 끈 싸움도 60틱에 4~5회가 된다. 그 값은 `fine`으로 함께 적는다
   */
  blur: 4,
  /** 이보다 오래 이어지는 작은 반복 변화는 경고다 */
  smallTicks: 300,
}
/**
 * 0.10 미만의 반복 변화로 볼 가장 작은 변화 `[가설·M1]`. 문서에 없는 값이다.
 * 이보다 작으면 그림자와 안개의 움직임까지 세게 된다
 */
export const SMALL_CHANGE = 0.05

/** 한 변을 이만큼 줄인다. 16화소의 평균이다 */
const SHRINK = 4

/** src/app/battle.ts의 `FLASH_PHASES`와 같다(scenarios.test.ts가 견준다) */
export const PHASES = [
  { id: 'chain', ticks: 3600, label: '쌍메 연속 타격' },
  { id: 'pick', ticks: 1200, label: '뾰족메 연속 타격' },
  { id: 'quench', ticks: 300, label: '완전 담금 5번' },
  { id: 'melee', ticks: 3600, label: '뒤엉킨 싸움' },
] as const
export const PHASE_GAP = 60
export type PhaseId = (typeof PHASES)[number]['id']
/**
 * 완주 봇의 기록에서 재는 장면. `forest`는 숲의 첫 종부터 숯어미를 만나기 전까지, `charMother`는 숯어미전이다
 */
export const RECORDED = ['pond', 'forest', 'charMother'] as const
export type RecordedId = (typeof RECORDED)[number]
/** 실제 게임의 전투. 장면 주소가 달라 따로 잰다(flashPond.ts) */
export type FlashId = PhaseId | RecordedId
export const FLASH_IDS: readonly FlashId[] = [...PHASES.map(({ id }) => id), ...RECORDED]
/**
 * `melee`를 재는 시드. 싸움은 시드마다 달라, 하나만 재면 다른 시드의 넘침을 놓친다.
 * 나머지 구간은 대본이 화면을 정하므로 첫 시드로 한 번만 잰다
 */
export const SEEDS: readonly number[] = [1, 2, 3, 4, 5]

/** 구간이 시작하는 틱 */
export function phaseStart(id: PhaseId): number {
  let from = PHASE_GAP
  for (const phase of PHASES) {
    if (phase.id === id) return from
    from += phase.ticks + PHASE_GAP
  }
  throw new Error(`모르는 구간 ${id}`)
}

// ── 세기. 페이지 안에서도 돌므로 바깥 이름을 쓰면 안 된다 ────────────────

/** 한 틱에 바뀐 화소의 수와, 그 틱에 섬광으로 센 횟수(0이나 1) */
export interface TickCount {
  up: number
  down: number
  upFlash: number
  downFlash: number
  /** 작은 변화(0.05 이상)까지 센 섬광 */
  smallUpFlash: number
  smallDownFlash: number
  /** 짙은 빨강의 변화(WCAG 2.3.1의 red flash). 규칙에 없어 기록만 한다 */
  redUp: number
  redDown: number
  redUpFlash: number
  redDownFlash: number
  /** 고르지 않은 칸으로 센 것. 움직임까지 든다. 판정에 쓰지 않고 넘치면 경고한다 */
  fineUp: number
  fineDown: number
  fineUpFlash: number
  fineDownFlash: number
  /** 화면의 평균 휘도 */
  mean: number
  /** 이 틱까지 60틱 동안 한자리에서 네 번 이상 밝아진 화소의 가장 큰 한 덩이 */
  repeated: number
}

/**
 * 한 방향의 변화를 섬광으로 묶어 센다. 바뀐 칸을 틱마다 받아, 그 틱에 새 섬광이 섰으면 1을 돌려준다.
 * - `group`틱 안에 바뀐 서로 다른 칸이 `pixels`개에 이르면 섬광 하나다.
 * - 변화가 끊기지 않고 이어지는 동안 아직 바뀌지 않은 칸이 마저 바뀌는 것은 같은 섬광이다.
 * - 이미 바뀐 칸이 또 바뀌면(그 사이에 반대로 바뀌었다는 뜻이다) 다음 섬광의 몫이다.
 */
export function createFlashCounter(
  cells: number,
  pixels: number,
  group: number,
): (changed: readonly number[]) => number {
  /** 이만큼은 바뀌어야 이어진 것으로 본다. 두 틱을 넘게 끊기면 끝난 것이다 */
  const alive = pixels / group
  /** 칸이 든 마지막 섬광 */
  const member = new Int32Array(cells)
  /** 다음 섬광의 몫으로 기다리는 칸과 그 틱 */
  const waitingAt = new Int32Array(cells).fill(-1e6)
  let waiting: number[] = []
  let flash = 0
  let isOpen = false
  let lastAlive = -1e6
  let tick = 0
  return (changed) => {
    tick++
    if (changed.length >= alive) lastAlive = tick
    else if (tick - lastAlive > 2) isOpen = false
    waiting = waiting.filter((cell) => tick - waitingAt[cell] < group)
    for (const cell of changed) {
      if (isOpen && member[cell] !== flash) member[cell] = flash
      else {
        if (tick - waitingAt[cell] >= group) waiting.push(cell)
        waitingAt[cell] = tick
      }
    }
    if (waiting.length < pixels) return 0
    flash++
    isOpen = true
    lastAlive = tick
    for (const cell of waiting) {
      member[cell] = flash
      waitingAt[cell] = -1e6
    }
    waiting = []
    return 1
  }
}

/**
 * RGBA8 화면을 받아 `shrink`² 화소마다 평균한 뒤, 화소마다 최근 극값에서 크게 바뀐 것을 센다.
 * 휘도는 sRGB를 선형으로 푼 WCAG의 상대 휘도이고 평균도 선형에서 낸다.
 */
export function createFlashMeter(
  width: number,
  height: number,
  shrink: number,
  change: number,
  darkBelow: number,
  smallChange: number,
  pixels: number,
  group: number,
  blur: number,
): (rgba: Uint8Array | Uint8ClampedArray) => TickCount {
  const linear = Float64Array.from({ length: 256 }, (_, v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const columns = Math.floor(width / shrink)
  const rows = Math.floor(height / shrink)
  const cells = columns * rows
  const red = new Float64Array(cells)
  const green = new Float64Array(cells)
  const blue = new Float64Array(cells)

  /** 마지막으로 크게 바뀐 방향과 그 뒤의 극값. 방향이 정해지기 전에는 양쪽을 다 본다 */
  const createTracker = (step: number, below: number) => {
    const low = new Float64Array(cells)
    const high = new Float64Array(cells)
    const direction = new Int8Array(cells)
    const countUp = createFlashCounter(cells, pixels, group)
    const countDown = createFlashCounter(cells, pixels, group)
    const ups: number[] = []
    const downs: number[] = []
    return {
      ups,
      downs,
      start(cell: number, value: number) {
        low[cell] = value
        high[cell] = value
      },
      begin() {
        ups.length = 0
        downs.length = 0
      },
      /** 이 틱의 칸을 다 넣은 뒤 부른다 */
      end: () => ({ up: countUp(ups), down: countDown(downs) }),
      push(cell: number, value: number) {
        const way = direction[cell]
        if (way !== 1) {
          if (value < low[cell]) low[cell] = value
          else if (value - low[cell] >= step && low[cell] < below) {
            ups.push(cell)
            direction[cell] = 1
            high[cell] = value
            return
          }
        }
        if (way !== -1) {
          if (value > high[cell]) high[cell] = value
          else if (high[cell] - value >= step && value < below) {
            downs.push(cell)
            direction[cell] = -1
            low[cell] = value
          }
        }
      },
    }
  }
  const large = createTracker(change, darkBelow)
  const small = createTracker(smallChange, darkBelow)
  const fine = createTracker(change, darkBelow)
  // (R − G − B) × 320이 20 넘게 바뀌고 밝은 쪽이 짙은 빨강(R이 0.8 이상)인 변화
  const reds = createTracker(20, Number.POSITIVE_INFINITY)
  const light = new Float64Array(cells)
  /** 왼쪽 위 모서리부터의 합. 네모 하나의 합을 네 번 읽어 구한다 */
  const sums = new Float64Array((columns + 1) * (rows + 1))
  const blurred = (cell: number) => {
    const column = cell % columns
    const row = (cell - column) / columns
    const left = Math.max(column - blur, 0)
    const right = Math.min(column + blur + 1, columns)
    const top = Math.max(row - blur, 0) * (columns + 1)
    const bottom = Math.min(row + blur + 1, rows) * (columns + 1)
    const total = sums[bottom + right] - sums[bottom + left] - sums[top + right] + sums[top + left]
    return (total * (columns + 1)) / ((right - left) * (bottom - top))
  }
  /** 칸마다 마지막으로 밝아진 네 틱. 창은 규칙의 60틱이다 */
  const rises = new Int32Array(cells * 4).fill(-1e6)
  let tick = 0
  /** 네 번 이상 밝아진 칸이 붙어 있는 가장 큰 덩이 */
  const largestRepeated = () => {
    for (const cell of large.ups) {
      rises.copyWithin(cell * 4, cell * 4 + 1, cell * 4 + 4)
      rises[cell * 4 + 3] = tick
    }
    const open = new Uint8Array(cells)
    for (let cell = 0; cell < cells; cell++) if (tick - rises[cell * 4] < 60) open[cell] = 1
    let largest = 0
    for (let from = 0; from < cells; from++) {
      if (open[from] === 0) continue
      open[from] = 0
      const queue = [from]
      let size = 0
      for (let cell = queue.pop(); cell !== undefined; cell = queue.pop()) {
        size++
        const column = cell % columns
        for (const next of [
          column > 0 ? cell - 1 : -1,
          column < columns - 1 ? cell + 1 : -1,
          cell - columns,
          cell + columns,
        ]) {
          if (next < 0 || next >= cells || open[next] === 0) continue
          open[next] = 0
          queue.push(next)
        }
      }
      if (size > largest) largest = size
    }
    return largest
  }

  return (rgba) => {
    if (rgba.length !== width * height * 4) {
      throw new Error(`화소의 수가 다르다(${rgba.length / 4} ≠ ${width * height})`)
    }
    red.fill(0)
    green.fill(0)
    blue.fill(0)
    for (let y = 0; y < rows * shrink; y++) {
      const row = Math.floor(y / shrink) * columns
      let at = y * width * 4
      for (let column = 0; column < columns; column++) {
        const cell = row + column
        for (let i = 0; i < shrink; i++, at += 4) {
          red[cell] += linear[rgba[at]]
          green[cell] += linear[rgba[at + 1]]
          blue[cell] += linear[rgba[at + 2]]
        }
      }
    }
    const share = 1 / (shrink * shrink)
    const trackers = [large, small, reds, fine]
    tick++
    const first = tick === 1
    for (const each of trackers) each.begin()
    let sum = 0
    for (let cell = 0; cell < cells; cell++) {
      const r = red[cell] * share
      const g = green[cell] * share
      const b = blue[cell] * share
      light[cell] = 0.2126 * r + 0.7152 * g + 0.0722 * b
      sum += light[cell]
      const redness = r >= 0.8 * (r + g + b) ? Math.max(0, r - g - b) * 320 : 0
      if (first) reds.start(cell, redness)
      else reds.push(cell, redness)
    }
    for (let row = 0; row < rows; row++) {
      let line = 0
      for (let column = 0; column < columns; column++) {
        line += light[row * columns + column]
        const at = (row + 1) * (columns + 1) + column + 1
        sums[at] = sums[at - columns - 1] + line
      }
    }
    for (let cell = 0; cell < cells; cell++) {
      const wide = blurred(cell)
      if (first) {
        large.start(cell, wide)
        small.start(cell, wide)
        fine.start(cell, light[cell])
      } else {
        large.push(cell, wide)
        small.push(cell, wide)
        fine.push(cell, light[cell])
      }
    }
    const [flashes, smallFlashes, redFlashes, fineFlashes] = trackers.map((each) => each.end())
    return {
      up: large.ups.length,
      down: large.downs.length,
      upFlash: flashes.up,
      downFlash: flashes.down,
      smallUpFlash: smallFlashes.up,
      smallDownFlash: smallFlashes.down,
      redUp: reds.ups.length,
      redDown: reds.downs.length,
      redUpFlash: redFlashes.up,
      redDownFlash: redFlashes.down,
      fineUp: fine.ups.length,
      fineDown: fine.downs.length,
      fineUpFlash: fineFlashes.up,
      fineDownFlash: fineFlashes.down,
      mean: sum / cells,
      repeated: largestRepeated(),
    }
  }
}

// ── 판정 ──────────────────────────────────────────────────

/** 틱마다 센 섬광(0이나 1)을 받아, 어느 `span`틱 구간에 든 최댓값과 그 구간의 첫 섬광을 낸다 */
export function busiestWindow(
  counts: readonly number[],
  span = FLASH_LIMITS.windowTicks,
): { flashes: number; from: number } {
  const ticks = counts.flatMap((count, tick) => (count > 0 ? [tick] : []))
  let best = { flashes: 0, from: -1 }
  let first = 0
  ticks.forEach((tick, i) => {
    while (tick - ticks[first] >= span) first++
    if (i - first + 1 > best.flashes) best = { flashes: i - first + 1, from: ticks[first] }
  })
  return best
}

/** 규칙의 횟수(60틱에 3회)를 넘는 되풀이가 끊기지 않고 이어진 가장 긴 틱 */
export function longestRepeat(counts: readonly number[]): number {
  const { windowTicks, perWindow } = FLASH_LIMITS
  const ticks = counts.flatMap((count, tick) => (count > 0 ? [tick] : []))
  let longest = 0
  let from = -1
  for (let i = perWindow; i < ticks.length; i++) {
    const start = ticks[i - perWindow]
    if (ticks[i] - start >= windowTicks) {
      from = -1
      continue
    }
    if (from < 0) from = start
    longest = Math.max(longest, ticks[i] - from)
  }
  return longest
}

export interface PhaseResult {
  id: FlashId
  seed: number
  ticks: number
  /** 화면을 읽은 방법. canvas는 게임 화면만, screen은 계기까지 합친 창이다 */
  read: 'canvas' | 'screen'
  up: { flashes: number; from: number }
  down: { flashes: number; from: number }
  /** 움직임까지 센 횟수. 밝아짐과 어두워짐 가운데 많은 쪽이다 */
  fine: { flashes: number; from: number }
  /** 한 틱에 바뀐 (고르지 않은) 칸이 넓이를 넘은 틱의 수. 2026-12-25까지의 방식이라 견주려고 남긴다 */
  sameTick: { up: number; down: number }
  /** 규칙에 없는 짙은 빨강의 변화. 기록만 한다 */
  red: { flashes: number; from: number }
  /** 한 틱에 바뀐 화소의 최댓값(480×270) */
  mostPixels: number
  mostRedPixels: number
  smallRepeatTicks: number
  /** 60틱 동안 한자리에서 네 번 이상 밝아진 화소의 가장 큰 덩이. 섬광의 넓이에 이르면 경고다 */
  mostRepeated: number
  counts: TickCount[]
}

/** `start`는 `counts`의 첫 틱이다. 결과의 틱은 모두 여기에 더한 값이다 */
export function judgePhase(
  id: FlashId,
  seed: number,
  read: PhaseResult['read'],
  counts: TickCount[],
  start = 0,
): { result: PhaseResult; over: string[]; warnings: string[] } {
  const column = (name: keyof TickCount) => counts.map((each) => each[name])
  const busiest = (name: keyof TickCount) => {
    const { flashes, from } = busiestWindow(column(name))
    return { flashes, from: from < 0 ? from : start + from }
  }
  const reds = [busiest('redUpFlash'), busiest('redDownFlash')]
  const fines = [busiest('fineUpFlash'), busiest('fineDownFlash')]
  const sameTick = (name: 'fineUp' | 'fineDown') =>
    busiestWindow(column(name).map((count) => (count >= FLASH_LIMITS.pixels ? 1 : 0))).flashes
  const result: PhaseResult = {
    id,
    seed,
    ticks: counts.length,
    read,
    up: busiest('upFlash'),
    down: busiest('downFlash'),
    fine: fines[0].flashes >= fines[1].flashes ? fines[0] : fines[1],
    sameTick: { up: sameTick('fineUp'), down: sameTick('fineDown') },
    red: reds[0].flashes >= reds[1].flashes ? reds[0] : reds[1],
    mostPixels: Math.max(...column('up'), ...column('down')),
    mostRepeated: Math.max(...column('repeated')),
    mostRedPixels: Math.max(...column('redUp'), ...column('redDown')),
    smallRepeatTicks: Math.max(
      longestRepeat(column('smallUpFlash')),
      longestRepeat(column('smallDownFlash')),
    ),
    counts,
  }
  const over = (['up', 'down'] as const).flatMap((way) => {
    const { flashes, from } = result[way]
    if (flashes <= FLASH_LIMITS.perWindow) return []
    const name = way === 'up' ? '밝아지는' : '어두워지는'
    return [
      `${name} 섬광 = ${flashes}회/60틱, 기준 ${FLASH_LIMITS.perWindow}회 이하, ${flashes - FLASH_LIMITS.perWindow}회 넘침(${from}틱부터)`,
    ]
  })
  const warnings: string[] = []
  if (result.smallRepeatTicks > FLASH_LIMITS.smallTicks) {
    warnings.push(
      `휘도 ${SMALL_CHANGE} 이상의 되풀이가 ${result.smallRepeatTicks}틱 이어진다. 사람이 본다`,
    )
  }
  if (result.mostRepeated >= FLASH_LIMITS.pixels) {
    warnings.push(
      `한자리에서 60틱에 네 번 이상 밝아진 덩이가 ${result.mostRepeated}화소다(${FLASH_LIMITS.pixels} 이상). 사람이 본다`,
    )
  }
  if (result.fine.flashes > FLASH_LIMITS.perWindow) {
    warnings.push(
      `움직임까지 세면 60틱에 ${result.fine.flashes}회다(${result.fine.from}틱부터). 촘촘한 무늬가 뒤집히는 것이 아닌지 사람이 본다`,
    )
  }
  if (result.red.flashes > FLASH_LIMITS.perWindow) {
    warnings.push(`짙은 빨강의 변화가 60틱에 ${result.red.flashes}회다(${result.red.from}틱부터)`)
  }
  return { result, over, warnings }
}

// ── 화면 읽기 ──────────────────────────────────────────────

/** 8비트 RGB나 RGBA의 PNG를 RGBA로 푼다. Chrome의 캡처가 내는 꼴만 다룬다 */
export function decodePng(file: Buffer): { width: number; height: number; rgba: Uint8Array } {
  let width = 0
  let height = 0
  let channels = 0
  const packed: Buffer[] = []
  for (let at = 8; at < file.length; ) {
    const size = file.readUInt32BE(at)
    const type = file.toString('latin1', at + 4, at + 8)
    const body = file.subarray(at + 8, at + 8 + size)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      channels = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0
      if (body[8] !== 8 || channels === 0 || body[12] !== 0) throw new Error('다루지 않는 PNG다')
    } else if (type === 'IDAT') packed.push(body)
    at += size + 12
  }
  const raw = inflateSync(Buffer.concat(packed))
  const stride = width * channels
  const rgba = new Uint8Array(width * height * 4).fill(255)
  let above = new Uint8Array(stride)
  for (let y = 0; y < height; y++) {
    const from = y * (stride + 1)
    const filter = raw[from]
    const line = new Uint8Array(raw.subarray(from + 1, from + 1 + stride))
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? line[i - channels] : 0
      const up = above[i]
      if (filter === 1) line[i] += left
      else if (filter === 2) line[i] += up
      else if (filter === 3) line[i] += (left + up) >> 1
      else if (filter === 4) {
        const corner = i >= channels ? above[i - channels] : 0
        const guess = left + up - corner
        const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)]
        line[i] += a <= b && a <= c ? left : b <= c ? up : corner
      }
    }
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < channels; c++) rgba[(y * width + x) * 4 + c] = line[x * channels + c]
    }
    above = line
  }
  return { width, height, rgba }
}

type Meter = ReturnType<typeof createFlashMeter>
type PageGlobals = { __game: GameHandle; __flashMeter: Meter; __cssClock: (tick: number) => void }

/** `step(1)`과 같은 자리에서 그리기 버퍼를 바로 읽는다. 프레임이 넘어가기 전이라 그 틱의 화면이다 */
function countInPage(ticks: number): TickCount[] {
  const { __game: game, __flashMeter: meter } = window as unknown as PageGlobals
  const gl = document.querySelector('canvas')?.getContext('webgl2')
  if (!gl) throw new Error('그리기 버퍼가 없다')
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
  const pixels = new Uint8Array(width * height * 4)
  return Array.from({ length: ticks }, () => {
    game.step(1)
    const bound = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bound)
    return meter(pixels)
  })
}

/** CSS 움직임은 벽시계로 돈다. 틱을 한 장씩 넘기는 동안에는 처음 본 틱에서 센 시각에 세워 둔다 */
export function installCssClock(): void {
  const born = new WeakMap<Animation, number>()
  ;(window as unknown as PageGlobals).__cssClock = (tick) => {
    for (const each of document.getAnimations()) {
      const from = born.get(each) ?? tick
      born.set(each, from)
      const at = ((tick - from) * 1000) / 60
      const end = Number(each.effect?.getComputedTiming().endTime ?? 0)
      if (at >= end) {
        each.finish()
        continue
      }
      each.pause()
      each.currentTime = at
    }
  }
}

/** 한 틱을 넘기고 계기까지 그려지기를 기다린다 */
async function stepOnScreen(tick: number): Promise<void> {
  const { __game: game, __cssClock: clock } = window as unknown as PageGlobals
  game.step(1)
  // 계기는 시그널이 바뀐 뒤 따로 그려진다
  await new Promise((done) => setTimeout(done, 0))
  clock(tick)
}

type MeterReply = { count: TickCount } | { problem: string }
export interface ScreenMeter {
  /** 캡처 한 장을 센다. 넣은 차례대로 센다 */
  push(png: Buffer): Promise<TickCount>
  close(): Promise<unknown>
}

/** 캡처를 풀고 세는 스레드의 표지. 이 파일을 그대로 다시 연다(맨 아래) */
const METER_THREAD = 'flash-meter'

/** 풀고 세는 일이 캡처만큼 걸린다. 여러 시드를 함께 재려면 창마다 스레드가 있어야 한다 */
export function startScreenMeter(): ScreenMeter {
  const worker = new Worker(new URL(import.meta.url), { workerData: METER_THREAD })
  const waiting: { done(count: TickCount): void; stop(error: Error): void }[] = []
  let broken: Error | null = null
  const stopAll = (error: Error) => {
    broken ??= error
    for (const { stop } of waiting.splice(0)) stop(broken)
  }
  worker.on('message', (reply: MeterReply) => {
    if ('problem' in reply) stopAll(new Error(reply.problem))
    else waiting.shift()?.done(reply.count)
  })
  worker.on('error', stopAll)
  worker.on('exit', () => stopAll(new Error('화면을 세는 스레드가 끝났다')))
  return {
    push: (png) =>
      new Promise((done, stop) => {
        if (broken) return stop(broken)
        waiting.push({ done, stop })
        worker.postMessage(png)
      }),
    close: () => worker.terminate(),
  }
}

function serveMeter(port: NonNullable<typeof parentPort>): void {
  const meter = createFlashMeter(...meterArgs)
  port.on('message', (png: Uint8Array) => {
    let reply: MeterReply
    try {
      const { width, height, rgba } = decodePng(Buffer.from(png))
      if (width !== VIEW.width || height !== VIEW.height) {
        throw new Error(`캡처가 ${width}×${height}다(기대 ${VIEW.width}×${VIEW.height})`)
      }
      reply = { count: meter(rgba) }
    } catch (error) {
      reply = { problem: (error as Error).message }
    }
    port.postMessage(reply)
  })
}

async function countOnScreen(
  cdp: CDPSession,
  meter: ScreenMeter,
  scale: number,
  from: number,
  ticks: number,
  step: (tick: number) => Promise<unknown>,
): Promise<TickCount[]> {
  const counts: TickCount[] = []
  let last: Promise<TickCount> | null = null
  for (let tick = 0; tick < ticks; tick++) {
    await step(from + tick)
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      optimizeForSpeed: true,
      clip: { x: 0, y: 0, ...VIEW, scale },
    })
    // 앞 장을 세는 동안 다음 장을 찍는다. 두 장 넘게 밀리지 않는다
    if (last) counts.push(await last)
    last = meter.push(Buffer.from(data, 'base64'))
    // 다음 틱에서 막히면 기다리는 이가 없다. 그 오류는 다음에 넣을 때 다시 나온다
    last.catch(() => {})
  }
  if (last) counts.push(await last)
  return counts
}

const meterArgs = [
  VIEW.width,
  VIEW.height,
  SHRINK,
  FLASH_LIMITS.change,
  FLASH_LIMITS.darkBelow,
  SMALL_CHANGE,
  FLASH_LIMITS.pixels,
  FLASH_LIMITS.groupTicks,
  FLASH_LIMITS.blur,
] as const

/** 페이지에 넣는 글. 두 함수가 서로를 이름으로 부른다 */
export const meterSource = (args: readonly number[]): string =>
  `(() => { ${createFlashCounter}; return (${createFlashMeter})(${args.join(', ')}) })()`

/** 메뉴가 장면을 덮으면 어두운 화면을 재고 통과한다. 덮인 측정은 버린다 */
async function requireUncovered(page: Page, label: string, tick: number): Promise<void> {
  const covered = await page.evaluate(() => document.querySelector('.menu') !== null)
  if (covered) throw new Error(`${label} ${tick}틱: 메뉴가 화면을 덮었다`)
}

/** 평가 한 번에 넘기는 틱. 끊어 불러야 멈춘 곳이 드러난다 */
const CHUNK = 60
/**
 * 묶음 하나의 제한 시간. 합격선이 아니라 멈춘 창을 알아내는 값이다. 다섯 시드를 함께 재면 묶음에
 * 15~30초가 걸리고 다른 일이 겹치면 더 걸린다. 재는 중인 창을 버리지 않게 넉넉히 둔다
 */
const CHUNK_LIMIT_MS = 600_000
/** 함께 여는 창. 못골의 창도 이만큼이다 */
export const WINDOWS = 5

/** `step`이 넘긴 화면을 계기까지 합쳐 `ticks`틱 센다 */
export async function countScreens(
  page: Page,
  label: string,
  ticks: number,
  step: (tick: number) => Promise<unknown>,
): Promise<TickCount[]> {
  const counts: TickCount[] = []
  const cdp = await page.context().newCDPSession(page)
  // 레티나 화면에서는 에뮬레이션과 상관없이 두 배로 찍힌다. 창의 크기로 줄여 받는다
  const whole = await cdp.send('Page.captureScreenshot', { format: 'png' })
  const scale = VIEW.width / Buffer.from(whole.data, 'base64').readUInt32BE(16)
  const meter = startScreenMeter()
  try {
    while (counts.length < ticks) {
      const part = Math.min(CHUNK, ticks - counts.length)
      const done = await withDeadline(
        countOnScreen(cdp, meter, scale, counts.length, part, step),
        CHUNK_LIMIT_MS,
        `${label} ${counts.length}틱`,
      )
      counts.push(...done)
      await requireUncovered(page, label, counts.length)
    }
  } finally {
    await meter.close()
  }
  await cdp.detach()
  return counts
}

async function runPhase(
  opened: OpenedPage,
  origin: string,
  id: PhaseId,
  read: PhaseResult['read'],
  query: string,
): Promise<TickCount[]> {
  const { page } = opened
  await openScene(opened, origin, query)
  const buffer = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    return canvas && [canvas.width, canvas.height]
  })
  if (buffer?.join('×') !== `${VIEW.width}×${VIEW.height}`) {
    throw new Error(`그리기 버퍼가 ${buffer?.join('×')}이다`)
  }
  const { ticks } = PHASES.find((phase) => phase.id === id) as (typeof PHASES)[number]
  // 앞 구간은 그리지 않고 지나간다. 그 끝의 쉬는 틱 안에서 화면이 가라앉는다
  await page.evaluate((skip) => {
    const { __game: game } = window as unknown as PageGlobals
    game.step(skip)
    for (let i = 0; i < 30; i++) game.step(1)
  }, phaseStart(id) - 30)
  const counts: TickCount[] = []
  if (read === 'screen') {
    return countScreens(page, id, ticks, (tick) => page.evaluate(stepOnScreen, tick))
  }
  while (counts.length < ticks) {
    const part = Math.min(CHUNK, ticks - counts.length)
    const done = await withDeadline(
      page.evaluate(countInPage, part),
      CHUNK_LIMIT_MS,
      `${id} 구간 ${counts.length}틱`,
    )
    counts.push(...done)
    await requireUncovered(page, id, counts.length)
  }
  return counts
}

/** 잴 것. 기록으로 재는 것은 flashPond.ts의 몫이다. `melee`만 시드마다 재고, 오래 걸리는 그것부터 시작한다 */
export function listJobs(
  ids: readonly FlashId[],
  seeds: readonly number[],
): { id: PhaseId; seed: number }[] {
  const melee = ids.includes('melee') ? seeds.map((seed) => ({ id: 'melee' as const, seed })) : []
  const once = PHASES.flatMap(({ id }) =>
    id !== 'melee' && ids.includes(id) ? [{ id, seed: SEEDS[0] }] : [],
  )
  return [...melee, ...once]
}

export const lineOf = ({ id, seed, ticks, ...result }: PhaseResult): string =>
  `[섬광] ${id} 시드 ${seed} ${ticks}틱: 60틱에 밝아짐 ${result.up.flashes} · 어두워짐 ${result.down.flashes}회(기준 ${FLASH_LIMITS.perWindow} 이하), 한 틱에 바뀐 화소 최대 ${result.mostPixels}, 빨강 ${result.red.flashes}회 · ${result.mostRedPixels}화소, 한자리에서 네 번 이상 밝아진 덩이 ${result.mostRepeated}. 움직임까지 세면 ${result.fine.flashes}회, 한 틱씩 세던 옛 방식 ${result.sameTick.up} · ${result.sameTick.down}회`

export async function runFlash(
  browser: Browser,
  origin: string,
  ids: readonly FlashId[],
  seeds: readonly number[],
  /** 구간이 끝날 때마다 넣는다. 뒤에서 막혀도 앞의 값은 남는다 */
  results: PhaseResult[],
  fail: (failure: Failure) => void,
): Promise<void> {
  const measure = async (browser: Browser, { id, seed }: { id: PhaseId; seed: number }) => {
    const query = `?scenario=flash&paused=1&seed=${seed}`
    // 피격 때 화면 가장자리의 붉은 빛은 DOM이다. 피격이 있는 구간은 창을 통째로 찍는다
    const read = id === 'melee' ? 'screen' : 'canvas'
    const add = (kind: Failure['kind'], text: string) =>
      fail({ check: 'flash', kind, message: `${id} ${text} | ${query}` })
    let opened: OpenedPage | undefined
    try {
      opened = await openPage(browser, origin)
      await opened.page.addInitScript(`window.__flashMeter = ${meterSource(meterArgs)}`)
      await opened.page.addInitScript(installCssClock)
      const counts = await runPhase(opened, origin, id, read, query)
      const { result, over, warnings } = judgePhase(id, seed, read, counts)
      results.push(result)
      for (const text of over) add('limit', text)
      for (const text of warnings) console.warn(`[섬광] 경고: ${id} 시드 ${seed} ${text}`)
      for (const text of opened.takeProblems()) add('invalid', text)
      console.log(lineOf(result))
    } catch (error) {
      // 창 하나가 막혀도 나머지 시드는 끝까지 잰다
      add('invalid', (error as Error).message.split('\n')[0])
    } finally {
      if (opened && browser.isConnected()) await opened.close()
    }
  }
  const jobs = listJobs(ids, seeds)
  const order = jobs.map(({ id, seed }) => `${id}${seed}`)
  const waiting = [...jobs]
  await Promise.all(
    Array.from({ length: Math.min(WINDOWS, jobs.length) }, async (_, i) => {
      // 한 Chrome의 창들은 캡처를 줄 세워 찍는다. 창마다 Chrome을 따로 띄우면 서너 배 빠르다
      const own = i === 0 ? browser : await launchChrome()
      try {
        for (let job = waiting.shift(); job; job = waiting.shift()) await measure(own, job)
      } finally {
        if (own !== browser) await own.close()
      }
    }),
  )
  results.sort((a, b) => order.indexOf(`${a.id}${a.seed}`) - order.indexOf(`${b.id}${b.seed}`))
}

if (workerData === METER_THREAD && parentPort) serveMeter(parentPort)
