// 화면이 주물 도면으로 물러나는 그림(04의 15.1절 6~9번). 엔딩과 쐐기 의식이 함께 쓴다.
// 땅은 지도의 것을 그대로 읽는다. 물러나는 동안만 매 프레임 새로 그리고, 그 뒤에는 그려 둔 두 장을 고리로 가른다.
import { SIDE_BELLS } from '../../data/bellNotes.ts'
import { STAGES } from '../../data/stages.ts'
import { findPoi, STAGE_MAPS, stageHere } from '../../data/world/stages/index.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import type { PoiId } from '../../shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../shared/stages.ts'
import type { Vec2 } from '../../shared/types.ts'
import { CAMERA } from '../bridge.ts'
import { createLandPainter, type LandNow } from '../map/mapDraw.ts'
import { type MapView, toScreen, toWorld, worldTransform } from '../map/mapSpace.ts'
import { drawPoi } from '../map/mapSymbols.ts'
import {
  createRing,
  dawnOf,
  during,
  ENDING_TIMES,
  litBells,
  onPlan,
  PASSED,
  PLAN_CORNERS,
  PLAN_REACH,
  RITUAL_TIMES,
  smooth,
} from './drawingTime.ts'

export interface DrawingPlan {
  kind: 'ending' | 'ritual'
  /** 고리가 퍼지는 자리. 먼동종이나 쐐기문이다 */
  origin: Readonly<Vec2>
  land: LandNow
  /** 고리가 지나기 전에 열려 있던 둑 */
  banksBefore: Readonly<Record<string, boolean>>
  trail: readonly number[]
  rung: readonly PoiId[]
  /** 연 뒤로 흐른 초. 화면이 다시 열려도 이어지게 여기에 둔다 */
  clock: { seconds: number }
}

export interface Drawing {
  resize(width: number, height: number, dpr: number): void
  paint(seconds: number): void
}

const { size } = WORLD_DEF
const MIDDLE = { x: size / 2, z: size / 2 }
const DAWN = '232 183 154'
const PLATE = '27 30 36'
const WARM = '217 176 140'
/** 이보다 큰 화면은 화소를 줄여 그린다 */
const MOST_PIXELS = 3_700_000
/** 자취의 모든 칸. 고리가 지난 자리는 가 보지 않은 데까지 드러난다 */
const EVERYWHERE: readonly number[] = Array(2048).fill(255)
/** 새벽빛이 번지는 앞 가장자리의 몫 */
const DAWN_SOFT = 0.4

/** 결과 화면이 도면 곁에 놓일 수 없을 만큼 좁은 창의 가로세로비. ending.css의 것과 같다 */
const NARROW = 1.15

/** 땅의 지름과, 결과 화면이 놓일 때 도면이 왼쪽으로 비켜 줄 너비(px). 좁은 창에서는 비키지 않는다 */
export function fitOf(width: number, height: number): { across: number; slide: number } {
  const full = Math.min(width, height) * 0.92
  if (width / height < NARROW) return { across: full, slide: 0 }
  // 판은 창의 높이를 따라 커진다(ui.css의 배율)
  const panel = (height * 400) / 720
  return { across: Math.min(full, width * 0.97 - panel), slide: panel / 2 }
}

/** `origin`이 화면의 (x, y)에 놓이는 뷰 */
const viewWith = (
  origin: Readonly<Vec2>,
  { x, y }: { x: number; y: number },
  scale: number,
  width: number,
  height: number,
): MapView => {
  const center = toWorld({ center: origin, scale, width, height }, width - x, height - y)
  return { center, scale, width, height }
}

/** 모서리를 깎은 땅의 둘레 */
const outlineOf = (cut: number): Vec2[] =>
  [
    ...([
      [cut, 0],
      [size - cut, 0],
      [size, cut],
      [size, size - cut],
    ] as const),
    ...([
      [size - cut, size],
      [cut, size],
      [0, size - cut],
      [0, cut],
    ] as const),
  ].map(([x, z]) => ({ x, z }))

export function createDrawing(canvas: HTMLCanvasElement, plan: DrawingPlan): Drawing {
  const { roads, pois, cornerCut = 0 } = stageHere().layout
  /** 마름모로 놓인 땅의 너비와 높이(m). 네 모서리는 깎여 있다 */
  const wide = (size * 2 - cornerCut) * Math.SQRT1_2
  const { kind, origin, land, banksBefore, trail, rung } = plan
  const isEnding = kind === 'ending'
  const here = stageHere().id
  /** 엔딩의 도면에서 대주조당을 두르는 지나온 땅 */
  const passed = isEnding ? STAGE_IDS.filter((id) => id !== here) : []
  /** 엔딩에는 여섯 땅의 곁종이 모두 제 땅 위에 놓인다 */
  const bells = isEnding
    ? SIDE_BELLS.flatMap(({ poi: id }) => {
        const found = findPoi(id)
        if (!found) return []
        const { stage, poi } = found
        return { id, at: onPlan(stage, poi.at), small: stage !== here }
      })
    : pois.flatMap(({ id, kind, at }) => (kind === 'sideBell' ? { id, at, small: false } : []))
  const times = isEnding ? ENDING_TIMES : RITUAL_TIMES
  const lit = isEnding ? litBells(rung) : []
  const reachAt = createRing(origin, times, lit, isEnding ? PLAN_CORNERS : undefined)
  const known = createLandPainter()
  known.explore(trail)
  const whole = isEnding ? createLandPainter() : known
  if (isEnding) whole.explore(EVERYWHERE)
  // 엔딩의 등은 고리가 지난 뒤 제 음과 함께 켜지므로 땅에는 켜지 않은 채로 둔다
  const before: LandNow = {
    ...{ ...land, banksOpen: banksBefore },
    bells: isEnding ? [] : land.bells,
  }
  const after: LandNow = isEnding ? { ...land, bells: [], visited: land.visited } : land

  const ink = canvas.getContext('2d')
  const sheets = [document.createElement('canvas'), document.createElement('canvas')]
  let [width, height, ratio, slide] = [0, 0, 1, 0]
  /** 다 물러난 뒤의 뷰. 비켜난 만큼 오른쪽이 넓다 */
  let last: MapView = { center: MIDDLE, scale: 2, width: 1, height: 1 }
  /** 화면 좌표로 옮긴 길과 땅의 둘레. 새벽빛 위에 먹선으로 다시 긋는다 */
  let lines = { roads: new Path2D(), valley: new Path2D() }
  let isReady = false

  const linesOf = (view: MapView) => {
    const turn = new DOMMatrix(worldTransform(view))
    const all = { roads: new Path2D(), valley: new Path2D() }
    const add = (to: Path2D, points: readonly Readonly<Vec2>[], closed: boolean) => {
      const path = new Path2D()
      points.forEach(({ x, z }, i) => {
        if (i === 0) path.moveTo(x, z)
        else path.lineTo(x, z)
      })
      if (closed) path.closePath()
      to.addPath(path, turn)
    }
    for (const { points, closed } of roads) add(all.roads, points, closed === true)
    add(all.valley, outlineOf(cornerCut), true)
    for (const id of passed) {
      const { layout } = STAGE_MAPS[id]
      const move = (points: readonly Readonly<Vec2>[]) => points.map((at) => onPlan(id, at))
      for (const { points, closed } of layout.roads) add(all.roads, move(points), closed === true)
      add(all.valley, move(outlineOf(layout.cornerCut ?? 0)), true)
    }
    return all
  }

  /** 지나온 땅 하나를 작게 그려 도면에 붙인다. 둘레 밖은 붙이지 않는다 */
  const stick = (ink: CanvasRenderingContext2D, id: StageId) => {
    const { layout } = STAGE_MAPS[id]
    const side = Math.ceil((size * Math.SQRT2 * PASSED) / last.scale)
    const small = document.createElement('canvas')
    small.width = Math.ceil(side * ratio)
    small.height = small.width
    const own = small.getContext('2d')
    if (!own) return
    const painter = createLandPainter(STAGE_MAPS[id])
    painter.explore(EVERYWHERE)
    const view = { center: MIDDLE, scale: last.scale / PASSED, width: side, height: side }
    const opened = Object.fromEntries(layout.banks.map((bank) => [bank.id, true]))
    const now = { bells: [], sootStage: 0, banksOpen: opened, visited: [STAGES[id].region] }
    painter.paint(own, view, now, ratio)
    const edge = new Path2D()
    for (const at of outlineOf(layout.cornerCut ?? 0)) {
      const { x, y } = toScreen(last, onPlan(id, at))
      edge.lineTo(x, y)
    }
    edge.closePath()
    const { x, y } = toScreen(last, onPlan(id, MIDDLE))
    ink.save()
    ink.setTransform(ratio, 0, 0, ratio, 0, 0)
    ink.clip(edge)
    ink.drawImage(small, x - side / 2, y - side / 2, side, side)
    ink.restore()
  }

  /** 다 물러난 도면 두 장. 고리가 지나기 전과 뒤다 */
  const prepare = () => {
    const pixels = Math.round((width + slide) * ratio)
    for (const sheet of sheets) {
      sheet.width = pixels
      sheet.height = canvas.height
    }
    const inks = sheets.map((sheet) => sheet.getContext('2d'))
    if (inks[0]) known.paint(inks[0], last, before, ratio)
    if (inks[1]) {
      whole.paint(inks[1], last, after, ratio)
      for (const id of passed) stick(inks[1], id)
    }
    lines = linesOf(last)
    isReady = true
  }

  /** 게임의 카메라가 보던 자리에서 도면 전체로 */
  const viewAt = (out: number): MapView => {
    const near = (2 * CAMERA.slope * CAMERA.distance) / height
    const scale = near * (last.scale / near) ** smooth(out)
    const to = toScreen(last, origin)
    // 크기가 줄어드는 만큼 자리도 옮겨 가야 종이 한 점에서 물러난 것으로 보인다
    const moved = (scale - near) / (last.scale - near)
    const x = width / 2 + (to.x - width / 2) * moved
    const y = height * 0.44 + (to.y - height * 0.44) * moved
    return viewWith(origin, { x, y }, scale, width, height)
  }

  const drawBells = (ink: CanvasRenderingContext2D, seconds: number) => {
    const large = isEnding ? Math.max(height / 46, 14) : Math.max(height / 34, 17)
    // 물러난 뒤에 서서히 놓이고, 의식에서는 돌아가기 전에 걷힌다
    const shown =
      smooth(during(seconds, times.out, times.out + 0.6)) *
      (isEnding ? 1 : 1 - during(seconds, RITUAL_TIMES.back - 0.4, RITUAL_TIMES.back))
    for (const { id, at, small } of bells) {
      const mark = small ? large * 0.75 : large
      const { x, y } = toScreen(last, at)
      const bell = lit.find(({ poi }) => poi === id)
      const isPassed = Math.hypot(at.x - origin.x, at.z - origin.z) < reachAt(seconds)
      const on = bell ? smooth((seconds - bell.seconds) / 0.9) : 0
      if (!isEnding) {
        if (land.bells.includes(id)) {
          ink.globalAlpha = shown
          drawPoi(ink, { kind: 'sideBell', done: true, rung: true, opened: false }, x, y, mark)
          ink.globalAlpha = 1
        }
        continue
      }
      // 울리지 않은 종은 점선으로 남는다. 고리가 지나야 보인다
      if (!bell && !isPassed) continue
      ink.save()
      if (bell) {
        ink.globalAlpha = shown * Math.max(on, 0.35)
        ink.beginPath()
        ink.arc(x, y, mark * 1.05, 0, 2 * Math.PI)
        ink.fillStyle = `rgb(${PLATE})`
        ink.fill()
        drawPoi(ink, { kind: 'sideBell', done: true, rung: true, opened: false }, x, y, mark)
      } else {
        const hit = during(reachAt(seconds) - Math.hypot(at.x - origin.x, at.z - origin.z), 0, 90)
        ink.globalAlpha = smooth(hit)
        ink.beginPath()
        ink.arc(x, y, mark * 1.05, 0, 2 * Math.PI)
        ink.fillStyle = `rgb(${PLATE} / 55%)`
        ink.fill()
        ink.setLineDash([mark / 4, mark / 5])
        ink.strokeStyle = '#ebe2cf'
        ink.lineWidth = Math.max(mark / 14, 1.2)
        ink.stroke()
        ink.setLineDash([])
        drawPoi(ink, { kind: 'sideBell', done: false, rung: false, opened: false }, x, y, mark)
      }
      ink.restore()
    }
    const { x, y } = toScreen(last, origin)
    if (isEnding) {
      ink.globalAlpha = shown
      drawPoi(ink, { kind: 'greatBell', done: true, rung: true, opened: false }, x, y, large * 1.3)
      ink.globalAlpha = 1
    }
  }

  const drawGlows = (ink: CanvasRenderingContext2D, seconds: number) => {
    for (const { at, seconds: own } of lit) {
      const on = smooth((seconds - own) / 1.2)
      if (on <= 0) continue
      const { x, y } = toScreen(last, at)
      const radius = (height / 13) * (0.55 + 0.45 * on)
      const glow = ink.createRadialGradient(x, y, 0, x, y, radius)
      glow.addColorStop(0, `rgb(${WARM} / ${0.5 * on})`)
      glow.addColorStop(0.45, `rgb(${WARM} / ${0.2 * on})`)
      glow.addColorStop(1, `rgb(${WARM} / 0)`)
      ink.fillStyle = glow
      ink.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  }

  /** 고리 한 줄. 앞이 또렷하고 뒤로 흐려지며, 퍼질수록 옅어진다 */
  const drawRing = (ink: CanvasRenderingContext2D, seconds: number) => {
    const swept = during(seconds, times.out, times.swept)
    if (swept <= 0 || swept >= 1) return
    const { x, y } = toScreen(last, origin)
    const radius = reachAt(seconds) / last.scale
    const alpha = smooth(swept / 0.06) * (1 - smooth((swept - 0.55) / 0.45))
    if (radius <= 0 || alpha <= 0) return
    const tail = Math.min(radius, height / 7)
    const band = ink.createRadialGradient(x, y, radius - tail, x, y, radius)
    band.addColorStop(0, `rgb(${WARM} / 0)`)
    band.addColorStop(1, `rgb(${WARM} / ${0.2 * alpha})`)
    ink.beginPath()
    ink.arc(x, y, radius, 0, 2 * Math.PI)
    ink.fillStyle = band
    ink.fill()
    ink.strokeStyle = `rgb(${WARM} / ${0.85 * alpha})`
    ink.lineWidth = Math.max(height / 360, 1.5)
    ink.stroke()
  }

  /** 아래쪽부터 오르는 새벽빛. 밝아진 데의 선은 먹색으로 바뀐다 */
  const drawDawn = (ink: CanvasRenderingContext2D, seconds: number) => {
    if (!isEnding) return
    const risen = smooth(during(seconds, ENDING_TIMES.swept, ENDING_TIMES.dawned))
    if (risen <= 0) return
    const front = height * (1 - risen * (1 + DAWN_SOFT))
    const veil = (color: string, alpha: number) => {
      const fill = ink.createLinearGradient(0, front, 0, front + height * DAWN_SOFT)
      fill.addColorStop(0, `rgb(${color} / 0)`)
      fill.addColorStop(0.5, `rgb(${color} / ${alpha / 2})`)
      fill.addColorStop(1, `rgb(${color} / ${alpha})`)
      return fill
    }
    const dawn = dawnOf(rung.length)
    ink.fillStyle = veil(DAWN, dawn)
    ink.fillRect(0, 0, width + slide, height)
    const wet = smooth((dawn - 0.2) / 0.6)
    if (wet <= 0) return
    ink.lineJoin = 'round'
    ink.strokeStyle = veil(PLATE, 0.8 * wet)
    ink.lineWidth = Math.max(height / 450, 1.4)
    ink.stroke(lines.roads)
    ink.lineWidth = Math.max(height / 900, 0.8)
    ink.stroke(lines.valley)
  }

  return {
    resize(nextWidth, nextHeight, dpr) {
      width = Math.max(nextWidth, 1)
      height = Math.max(nextHeight, 1)
      ratio = Math.min(dpr, 2, Math.max(Math.sqrt(MOST_PIXELS / (width * height)), 0.5))
      const fit = fitOf(width, height)
      slide = isEnding ? fit.slide : 0
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const scale = isEnding
        ? (PLAN_REACH * 2) / fit.across
        : wide / (Math.min(width, height) * 0.92)
      const middle = { x: width / 2, y: height / 2 }
      last = viewWith(MIDDLE, middle, scale, width + slide, height)
      isReady = false
    },
    paint(seconds) {
      if (!ink) return
      const back = isEnding ? 0 : during(seconds, RITUAL_TIMES.back, RITUAL_TIMES.end)
      const out = Math.min(during(seconds, 0, times.out), 1 - back)
      // 물러나기 시작할 때는 게임의 화면이 비치고, 반쯤 물러나면 도면만 남는다
      canvas.style.opacity = String(smooth(out / 0.55))
      if (out < 1) {
        known.paint(ink, viewAt(out), back > 0 ? after : before, ratio)
        return
      }
      if (!isReady) prepare()
      const aside = isEnding
        ? slide * smooth(during(seconds, ENDING_TIMES.dawned - 1.6, ENDING_TIMES.dawned))
        : 0
      ink.setTransform(ratio, 0, 0, ratio, -aside * ratio, 0)
      ink.drawImage(sheets[0], 0, 0, width + slide, height)
      const { x, y } = toScreen(last, origin)
      ink.save()
      ink.beginPath()
      ink.arc(x, y, Math.max(reachAt(seconds) / last.scale, 0), 0, 2 * Math.PI)
      ink.clip()
      ink.drawImage(sheets[1], 0, 0, width + slide, height)
      ink.restore()
      drawGlows(ink, seconds)
      drawRing(ink, seconds)
      drawDawn(ink, seconds)
      drawBells(ink, seconds)
    },
  }
}
