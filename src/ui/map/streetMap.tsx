// 가라앉은 거리의 지도. 걷는 바닥의 네모를 도면으로 그린다. 작은 지도와 정비 화면의 지도 탭이 함께 쓴다.
import { useEffect, useRef, useState } from 'preact/hooks'
import type { StreetLook } from '../../data/world/streetTypes.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { PlayerView, StreetView } from '../../sim/view.ts'
import { Art } from '../art.tsx'
import { HoldButton } from '../holdButton.tsx'
import { type PondKey, say } from '../pondStrings.ko.ts'
import { type FrameSize, useSheetSize } from '../tidy/frameSize.ts'
import type { MapTabProps } from '../tidyTypes.ts'
import { drawBearings } from './mapDraw.ts'
import { facingOnMap, type MapView, toScreen, worldTransform } from './mapSpace.ts'
import { sayMap } from './mapStrings.ko.ts'
import {
  drawArrow,
  drawGoal,
  drawPoi,
  drawQuest,
  drawSight,
  type SymbolId,
  symbolPaths,
} from './mapSymbols.ts'
import { questMarks } from './questMarks.ts'

const GROUND = '#0b0a09'
const FLOOR: Readonly<Record<StreetLook, string>> = {
  ...{ road: '#38342f', lane: '#2b2825', plaza: '#4b4337' },
  ...{ canal: '#273034', court: '#3a332b', belfry: '#574534' },
}
const EDGE = '#8f7850'

/** 바닥만 그린다. 뒤이어 `setTransform(ratio…)`로 되돌려 기호를 얹는다 */
export function paintStreet(
  ink: CanvasRenderingContext2D,
  view: MapView,
  { map }: StreetView,
  ratio: number,
): void {
  ink.setTransform(1, 0, 0, 1, 0, 0)
  ink.fillStyle = GROUND
  ink.fillRect(0, 0, ink.canvas.width, ink.canvas.height)
  ink.setTransform(...worldTransform(view, ratio))
  // 겹치는 네모라 테를 먼저 모두 긋고 그 위를 바닥으로 덮으면 바깥 윤곽만 남는다
  ink.strokeStyle = EDGE
  ink.lineWidth = 3.2 * view.scale * Math.SQRT2
  for (const { x, z, halfX, halfZ } of map.floors) {
    ink.strokeRect(x - halfX, z - halfZ, halfX * 2, halfZ * 2)
  }
  for (const { x, z, halfX, halfZ, look } of map.floors) {
    ink.fillStyle = FLOOR[look]
    ink.fillRect(x - halfX, z - halfZ, halfX * 2, halfZ * 2)
  }
  ink.beginPath()
  ink.arc(map.yard.x, map.yard.z, map.yard.radius, 0, 2 * Math.PI)
  ink.strokeStyle = 'rgb(255 154 92 / 55%)'
  ink.lineWidth = 1.6 * view.scale * Math.SQRT2
  ink.stroke()
}

export type StreetTask = 'toBell' | 'toRinger' | 'toChests' | 'toExit'
export const streetTask = ({ bell, ringer, chests }: StreetView): StreetTask =>
  !bell
    ? 'toBell'
    : ringer === 'wait' || ringer === 'fight'
      ? 'toRinger'
      : chests.includes(false)
        ? 'toChests'
        : 'toExit'
/** 지금 갈 자리. 상자의 자리는 일러 주지 않는다 */
export function streetSpot(street: StreetView): Readonly<Vec2> | null {
  const task = streetTask(street)
  if (task === 'toBell') return street.map.bell
  if (task === 'toRinger') return street.map.yard
  return task === 'toExit' ? street.map.exit : null
}

/** 종, 비문, 계단, 연 상자. 아직인 상자는 나와 이만큼 가까워야 찍힌다(m) */
const CHEST_SEEN = 30
export function paintStreetMarks(
  ink: CanvasRenderingContext2D,
  view: MapView,
  { map, bell, chests, read, ringer }: StreetView,
  from: Readonly<Vec2>,
  size: number,
): void {
  const put = (
    at: Readonly<Vec2>,
    kind: 'sideBell' | 'inscription' | 'foremanYard',
    done: boolean,
  ) => {
    const { x, y } = toScreen(view, at)
    drawPoi(ink, { kind, done, rung: kind === 'sideBell' && done, opened: false }, x, y, size)
  }
  put(map.yard, 'foremanYard', ringer === 'down')
  put(map.plate, 'inscription', read)
  put(map.bell, 'sideBell', bell)
  const exit = toScreen(view, map.exit)
  ink.beginPath()
  ink.arc(exit.x, exit.y, size * 0.4, Math.PI, 2 * Math.PI)
  ink.lineTo(exit.x + size * 0.4, exit.y + size * 0.45)
  ink.lineTo(exit.x - size * 0.4, exit.y + size * 0.45)
  ink.closePath()
  ink.lineWidth = 2
  ink.fillStyle = GROUND
  ink.fill()
  ink.strokeStyle = '#a5c4b6'
  ink.stroke()
  map.chests.forEach((chest, i) => {
    const isOpen = chests[i]
    if (!isOpen && Math.hypot(chest.x - from.x, chest.z - from.z) > CHEST_SEEN) return
    const { x, y } = toScreen(view, chest)
    ink.fillStyle = isOpen ? '#5f4f35' : '#cdb78a'
    ink.strokeStyle = GROUND
    ink.lineWidth = 2
    ink.beginPath()
    ink.rect(x - size * 0.36, y - size * 0.27, size * 0.72, size * 0.54)
    ink.stroke()
    ink.fill()
  })
}

const fitOf = ({ map: { area } }: StreetView, { width, height }: FrameSize): MapView => {
  const wide = (area.halfX + area.halfZ) * Math.SQRT2
  const scale = Math.max(wide / (width - 40), wide / (height - 40), 0.12)
  return { center: { x: area.x, z: area.z }, scale, width, height }
}

/** 정비 화면의 지도 탭을 거리 안에서 갈음한다 */
export function StreetMapTab({
  street,
  run,
  player,
  send,
  revision,
}: Pick<MapTabProps, 'run' | 'send' | 'revision'> & { street: StreetView; player: PlayerView }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [asked, ask] = useState(false)
  const { width, height } = useSheetSize()
  useEffect(() => {
    const target = canvas.current
    const ink = target?.getContext('2d')
    if (!target || !ink) return
    const paint = () => {
      const shown = target.getBoundingClientRect().width / width || 1
      const ratio = Math.min(shown * window.devicePixelRatio, 3)
      target.width = Math.round(width * ratio)
      target.height = Math.round(height * ratio)
      const view = fitOf(street, { width, height })
      paintStreet(ink, view, street, ratio)
      ink.setTransform(ratio, 0, 0, ratio, 0, 0)
      paintStreetMarks(ink, view, street, player, 20)
      for (const mark of questMarks(run)) {
        const { x, y } = toScreen(view, mark)
        drawQuest(ink, mark.kind, x, y, 20, mark.radius / view.scale)
      }
      const goal = streetSpot(street)
      if (goal) {
        const at = toScreen(view, goal)
        drawGoal(ink, at.x, at.y - 24, 18)
      }
      const me = toScreen(view, player)
      drawSight(ink, me.x, me.y, 52, facingOnMap(player.facing))
      drawArrow(ink, me.x, me.y, 19, facingOnMap(player.facing))
      drawBearings(ink, view, sayMap('map.north'))
    }
    paint()
    window.addEventListener('resize', paint)
    return () => window.removeEventListener('resize', paint)
  })
  const open = street.chests.filter(Boolean).length
  return (
    <div class="map-tab" data-revision={revision}>
      <div class="map-sheet">
        <canvas ref={canvas} role="img" aria-label={say('region.sunkenStreet')} />
      </div>
      <aside class="map-side">
        <section class="map-now delve-now">
          <h3>{say('region.sunkenStreet')}</h3>
          <p>{say(`street.${streetTask(street)}`)}</p>
          <div class="cond">
            <Art id="boss.oldRinger" />
            <p>
              <b>{say('poi.ringerYard')}</b>
              <small>{say(`street.ringer.${street.ringer}`)}</small>
            </p>
          </div>
          <p>{say('street.chests', open, street.chests.length)}</p>
          <p>{say('street.elites', street.elites, street.elitesTotal)}</p>
          <p class="dim">{say(street.bell ? 'street.bellDone' : 'street.bell')}</p>
          <div class="map-travel">
            <p class="dim">{say('street.leaveNote')}</p>
            <HoldButton
              ms={600}
              locked={asked || street.ringer === 'fight'}
              onHold={() => {
                ask(true)
                send({ type: 'leaveStreet' })
              }}
            >
              {say('street.leaveHold')}
            </HoldButton>
          </div>
        </section>
        <section class="delve-legend">
          <ul>
            {LEGEND.map(([key, color, path]) => (
              <li key={key}>
                <svg viewBox="0 0 48 48" style={{ color }} aria-hidden="true">
                  <path d={path} />
                </svg>
                {say(key)}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}
const glyph = (id: SymbolId) => {
  const { outline, lines } = symbolPaths(id)
  return [outline, ...lines].join('')
}
/** 지도에 찍는 것과 같은 모양 */
const LEGEND = [
  ['street.legend.bell', '#b59b6c', glyph('sideBell')],
  ['street.legend.chest', '#cdb78a', 'M7 11H41V37H7Z'],
  ['street.legend.plate', '#6f9e92', glyph('inscription')],
  ['street.legend.exit', '#a5c4b6', 'M6 44V24A18 18 0 0 1 42 24V44Z'],
  ['street.legend.yard', '#c8743a', glyph('foremanYard')],
] as const satisfies readonly (readonly [PondKey, string, string])[]
