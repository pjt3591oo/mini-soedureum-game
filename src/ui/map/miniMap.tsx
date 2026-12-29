// 오른쪽 위의 작은 지도(spec/growth.md의 6.2절). 땅은 멀리 걸었을 때만 다시 그리고, 그 위는 초당 10번 그린다.
import { type ReadonlySignal, signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import { stageNo } from '../../data/stages.ts'
import { delveGatesHere } from '../../data/world/stages/here.ts'
import { stageHere } from '../../data/world/stages/index.ts'
import { STREET_REGION } from '../../shared/street.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { DelveView, RunView, SimView, StreetView } from '../../sim/view.ts'
import { lookOf } from '../gear.ts'
import { say } from '../pondStrings.ko.ts'
import './map.css'
import { paintDelve, paintDelveMarks } from './delveMap.tsx'
import { createLandPainter, type LandPainter, landKey, landOf } from './mapDraw.ts'
import { facingOnMap, type MapView, pullToEdge, toScreen, turnToScreen } from './mapSpace.ts'
import { placeName, sayMap } from './mapStrings.ko.ts'
import {
  drawArrow,
  drawDrop,
  drawFolk,
  drawGate,
  drawGoal,
  drawMark,
  drawPoi,
  drawQuest,
  drawSight,
  isDelveOpen,
  isOnMap,
  mapPois,
} from './mapSymbols.ts'
import { questMarks } from './questMarks.ts'
import { streetGateOf } from './streetGate.ts'
import { paintStreet, paintStreetMarks } from './streetMap.tsx'

export type MiniMapSize = 'off' | 'small' | 'large'
/** 한 변(CSS px)과 1 px의 거리(m) */
const LOOKS = { small: { side: 168, scale: 1 }, large: { side: 240, scale: 0.8 } } as const
/** 위 층을 그리는 간격(ms) */
const EVERY = 100
/** 바탕은 보이는 것보다 이만큼 넓게 그려 두고, 벗어나기 전까지 그대로 옮겨 쓴다(m) */
const SPARE = 48

const NEXT: Readonly<Record<MiniMapSize, MiniMapSize>> = {
  off: 'small',
  small: 'large',
  large: 'off',
}
/** 끔에서 작게, 크게를 지나 다시 끔이다 */
export const nextMiniMap = (now: MiniMapSize): MiniMapSize => NEXT[now]

/** 굴은 좁다. 방 둘이 들어오게 가까이 본다(m/px) */
const DELVE_SCALE = 0.42

function drawFoes(
  ink: CanvasRenderingContext2D,
  enemies: SimView['enemies'],
  at: MapView,
  isIn: (spot: { x: number; y: number }) => boolean,
): void {
  ink.fillStyle = '#b59b6c'
  ink.strokeStyle = '#060605'
  ink.lineWidth = 1.5
  for (const foe of enemies) {
    // 나를 알아챈 적만 보인다. 아직 모르는 무리의 자리는 지도가 일러 주지 않는다
    if (!foe.alive || !foe.aware) continue
    const { x, y } = toScreen(at, foe)
    if (!isIn({ x, y })) continue
    ink.beginPath()
    ink.arc(x, y, foe.elite || foe.id.startsWith('boss.') ? 3 : 1.9, 0, 2 * Math.PI)
    ink.stroke()
    ink.fill()
  }
}

/** 바닥의 빛기둥(render/materials/tierColors.ts)과 같은 색 */
const LOOT_INK = { named: '#bf94ad', set: '#9cb36e', quenchSteel: '#86a5b8' } as const

/** 이름쇠와 벌은 지도 밖이면 가장자리에 붙고, 담금강은 안에 있을 때만 작게 찍힌다. 흔한 것은 없다 */
function drawLoot(ink: CanvasRenderingContext2D, at: MapView, { drops }: SimView, side: number) {
  for (const drop of drops) {
    if (!drop.alive || drop.hidden || !drop.item) continue
    const look = lookOf(drop.item)
    if (look !== 'named' && look !== 'set' && look !== 'quenchSteel') continue
    const { x, y } = toScreen(at, drop)
    const out = pullToEdge({ x: x - side / 2, y: y - side / 2 }, side / 2 - 9)
    if (out && look === 'quenchSteel') continue
    const spot = out ? { x: side / 2 + out.x, y: side / 2 + out.y } : { x, y }
    drawDrop(ink, look, spot.x, spot.y, look === 'quenchSteel' ? 7 : 13, LOOT_INK[look])
  }
}

function drawAim(ink: CanvasRenderingContext2D, at: MapView, goal: Readonly<Vec2>, side: number) {
  const { x, y } = toScreen(at, goal)
  const out = pullToEdge({ x: x - side / 2, y: y - side / 2 }, side / 2 - 11)
  if (out) drawArrow(ink, side / 2 + out.x, side / 2 + out.y, 13, out.angle, '#c3cad0')
  else drawGoal(ink, x, y, 14)
}

/** 가운데의 나. 보는 쪽에 옅은 부채꼴을 깐다 */
function drawMe(ink: CanvasRenderingContext2D, side: number, facing: number): void {
  const angle = facingOnMap(facing)
  drawSight(ink, side / 2, side / 2, 38, angle)
  drawArrow(ink, side / 2, side / 2, 14, angle)
}

function drawDelve(
  ink: CanvasRenderingContext2D,
  delve: DelveView,
  view: SimView,
  { side, ratio, scale }: { side: number; ratio: number; scale: number },
  goal: Readonly<Vec2> | null,
): void {
  const { player, enemies } = view
  const at: MapView = { center: player, scale, width: side, height: side }
  paintDelve(ink, at, delve, ratio)
  ink.setTransform(ratio, 0, 0, ratio, 0, 0)
  paintDelveMarks(ink, at, delve, 15)
  drawFoes(ink, enemies, at, ({ x, y }) => x > 2 && y > 2 && x < side - 2 && y < side - 2)
  drawLoot(ink, at, view, side)
  if (goal) drawAim(ink, at, goal, side)
  drawMe(ink, side, player.facing)
}

/** 맡은 일. 지도 밖이면 가장자리에 붙는다. 다 온 뒤에는 기호가 나를 가리지 않게 비킨다 */
function drawQuests(ink: CanvasRenderingContext2D, at: MapView, run: RunView, side: number) {
  for (const { x, z, kind, radius } of questMarks(run)) {
    const spot = toScreen(at, { x, z })
    const out = pullToEdge({ x: spot.x - side / 2, y: spot.y - side / 2 }, side / 2 - 10)
    if (out) drawQuest(ink, kind, side / 2 + out.x, side / 2 + out.y, 12)
    else drawQuest(ink, kind, spot.x, spot.y, 14, radius / at.scale)
  }
}

/** 거리도 좁다. 길 두 줄이 들어오게 본다(m/px) */
const STREET_SCALE = 0.6
function drawStreet(
  ink: CanvasRenderingContext2D,
  street: StreetView,
  run: RunView,
  view: SimView,
  { side, ratio }: { side: number; ratio: number },
  goal: Readonly<Vec2> | null,
): void {
  const { player, enemies } = view
  const at: MapView = { center: player, scale: STREET_SCALE, width: side, height: side }
  paintStreet(ink, at, street, ratio)
  ink.setTransform(ratio, 0, 0, ratio, 0, 0)
  paintStreetMarks(ink, at, street, player, 13)
  drawFoes(ink, enemies, at, ({ x, y }) => x > 2 && y > 2 && x < side - 2 && y < side - 2)
  drawLoot(ink, at, view, side)
  drawQuests(ink, at, run, side)
  if (goal) drawAim(ink, at, goal, side)
  drawMe(ink, side, player.facing)
}

export interface MiniMap {
  /** 프레임마다 부른다. 그릴 때가 아니면 바로 돌아온다 */
  update(view: SimView, goal: Readonly<Vec2> | null, now: number): void
  View(): preact.JSX.Element | null
}

export function createMiniMap(size: ReadonlySignal<MiniMapSize>): MiniMap {
  const inStreet = signal(false)
  const inDelve = signal(false)
  const inEndless = signal(false)
  /** 보스전과 회차가 없는 방에서는 없다. 게임을 시작하면 바로 보인다(2026-12-27 사용자 요청) */
  const isOpen = signal(false)
  let canvas: HTMLCanvasElement | null = null
  let painter: LandPainter | null = null
  let ground: HTMLCanvasElement | null = null
  let drawn = { key: '', x: Number.NaN, z: Number.NaN }
  let last = Number.NEGATIVE_INFINITY

  const draw = (view: SimView, goal: Readonly<Vec2> | null) => {
    const { run, player, enemies } = view
    const ink = canvas?.getContext('2d')
    if (!run?.growth || !canvas || !ink || size.value === 'off') return
    const { scale } = LOOKS[size.value]
    // 배율을 키운 낮은 창에서는 CSS가 더 작게 놓는다
    const side = canvas.clientWidth || LOOKS[size.value].side
    const shown = canvas.getBoundingClientRect().width / side || 1
    const ratio = Math.min(shown * window.devicePixelRatio, 3)
    const pixels = Math.round(side * ratio)
    if (canvas.width !== pixels) {
      canvas.width = pixels
      canvas.height = pixels
    }

    if (run.delve) {
      drawDelve(ink, run.delve, view, { side, ratio, scale: DELVE_SCALE }, goal)
      return
    }
    if (run.street) {
      drawStreet(ink, run.street, run, view, { side, ratio }, goal)
      return
    }
    painter ??= createLandPainter()
    ground ??= document.createElement('canvas')
    const isNew = painter.explore(run.growth.trail)
    const land = landOf(run, view)
    const key = `${landKey(land)}|${pixels}|${scale}`
    const wide = side + (2 * SPARE) / scale
    const strayed = turnToScreen(player.x - drawn.x, player.z - drawn.z)
    const near = Math.max(Math.abs(strayed.x), Math.abs(strayed.y)) < SPARE
    if (isNew || key !== drawn.key || !near) {
      ground.width = Math.round(wide * ratio)
      ground.height = ground.width
      const under = ground.getContext('2d')
      if (!under) return
      const center = { x: player.x, z: player.z }
      painter.paint(under, { center, scale, width: wide, height: wide }, land, ratio)
      drawn = { key, ...center }
    }

    const moved = turnToScreen(player.x - drawn.x, player.z - drawn.z)
    const spare = SPARE / scale
    ink.setTransform(1, 0, 0, 1, 0, 0)
    ink.drawImage(
      ground,
      Math.round(-(spare + moved.x / scale) * ratio),
      Math.round(-(spare + moved.y / scale) * ratio),
    )
    ink.setTransform(ratio, 0, 0, ratio, 0, 0)

    const at: MapView = { center: player, scale, width: side, height: side }
    const isIn = ({ x, y }: { x: number; y: number }, edge = 8) =>
      x > -edge && y > -edge && x < side + edge && y < side + edge
    for (const poi of mapPois()) {
      const { id, kind, boss, at: spot } = poi
      if (!isOnMap(poi, run)) continue
      const { x, y } = toScreen(at, spot)
      if (!isIn({ x, y })) continue
      const done = run.done.includes(id) || Boolean(boss && run.echo?.beaten.includes(boss))
      const rung = run.bells.includes(id)
      drawPoi(ink, { kind, done, rung, opened: false }, x, y, 12)
    }
    const { folk, board } = stageHere().village
    const isOpenGate = isDelveOpen(run)
    for (const gate of delveGatesHere()) {
      if (!painter.isShown(gate)) continue
      const { x, y } = toScreen(at, gate)
      if (isIn({ x, y })) drawGate(ink, isOpenGate, x, y, 13)
    }
    for (const each of folk) {
      if (!painter.isShown(each)) continue
      const { x, y } = toScreen(at, each)
      // 서로 8~9 m 떨어져 서 있다. 이보다 크면 겹친다
      if (isIn({ x, y })) drawFolk(ink, each.id, x, y, 9 * scale)
    }
    for (const mark of run.growth.marks) {
      const { x, y } = toScreen(at, mark)
      if (isIn({ x, y })) drawMark(ink, mark.kind, x, y, 9)
    }
    const gate = streetGateOf(run)
    if (gate) {
      const { x, y } = toScreen(at, gate)
      if (isIn({ x, y })) drawGate(ink, true, x, y, 14)
    }
    if (run.quests) {
      const { x, y } = toScreen(at, board)
      if (isIn({ x, y })) drawQuest(ink, 'quest', x, y, 11)
    }
    drawFoes(ink, enemies, at, (spot) => isIn(spot, -2))
    drawLoot(ink, at, view, side)
    drawQuests(ink, at, run, side)
    if (goal) drawAim(ink, at, goal, side)
    drawMe(ink, side, player.facing)
  }

  return {
    update(view, goal, now) {
      const { run, boss } = view
      isOpen.value = size.value !== 'off' && !boss && run?.growth !== undefined
      if (!isOpen.value) return
      // 시계가 되돌아가도 멎지 않게 벌어진 크기만 본다
      if (Math.abs(now - last) < EVERY) return
      last = now
      inDelve.value = Boolean(run?.delve)
      inEndless.value = Boolean(run?.delve?.endless)
      inStreet.value = Boolean(run?.street)
      draw(view, goal)
    },
    View() {
      const own = useRef<HTMLCanvasElement>(null)
      const open = isOpen.value
      const look = size.value
      // biome-ignore lint/correctness/useExhaustiveDependencies: 크기나 여닫음이 바뀌면 캔버스가 새것이다
      useEffect(() => {
        canvas = own.current
        last = Number.NEGATIVE_INFINITY
        return () => {
          canvas = null
        }
      }, [open, look])
      if (!open || look === 'off') return null
      const { side } = LOOKS[look]
      return (
        <figure
          aria-hidden="true"
          class={`mini-map ${look}`}
          style={{ '--side': `min(${side}px, 36cqh)` }}
        >
          {/* 스테이지의 이름은 지도 위에 선다 */}
          <figcaption>
            {inDelve.value ? (
              say(inEndless.value ? 'endless.name' : 'delve.title')
            ) : (
              <>
                <small>{stageNo(stageHere().id)}</small>
                {placeName(inStreet.value ? STREET_REGION : stageHere().id)}
              </>
            )}
          </figcaption>
          <div class="mini-frame">
            <canvas ref={own} />
            {/* 지도는 북동이 위라 북쪽은 왼쪽 위 모서리다 */}
            <i class="mini-north">{sayMap('map.north')}</i>
          </div>
        </figure>
      )
    },
  }
}
