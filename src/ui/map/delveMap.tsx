// 굴의 지도. 방과 이음 길을 도면으로 그린다. 작은 지도와 정비 화면의 지도 탭이 함께 쓴다. 땅의 지도와 같은 방향이다.
import { useEffect, useRef, useState } from 'preact/hooks'
import { DELVE_PIECES, type DelveRoom } from '../../data/world/delvePieces.ts'
import type { DelveView, PlayerView } from '../../sim/view.ts'
import { Art } from '../art.tsx'
import { delveNow, delveSpot, endName } from '../delve/delveNow.ts'
import { Boons } from '../endless/blessingScreen.tsx'
import { HoldButton } from '../holdButton.tsx'
import { say } from '../pondStrings.ko.ts'
import { type FrameSize, useSheetSize } from '../tidy/frameSize.ts'
import type { MapTabProps } from '../tidyTypes.ts'
import { drawBearings } from './mapDraw.ts'
import { facingOnMap, type MapView, toScreen, worldTransform } from './mapSpace.ts'
import { sayMap } from './mapStrings.ko.ts'
import { drawArrow, drawGoal, drawSight } from './mapSymbols.ts'

const GROUND = '#0b0a09'
const LINE = '#8f7850'
type RoomState = DelveView['rooms'][number]
/** 방의 상태마다의 바닥과 테 */
const LOOKS: Readonly<Record<RoomState, readonly [string, string]>> = {
  shut: ['#191816', 'rgb(143 120 80 / 45%)'],
  open: ['#2c2a27', '#c3cad0'],
  fight: ['#4f2b18', '#d9935a'],
  done: ['#2a2318', '#b59b6c'],
}
const DOOR_OPEN = '#c3cad0'
const DOOR_SHUT = '#8a4a26'
const SOLIDS: Readonly<Record<string, number>> = {
  ...{ castPillar: 0.7, crucible: 1.2, meltVat: 2.5, moldRow: 1.5, chainHoist: 1.4 },
}

const floorOf = ({ x, z, floor: { halfX, halfZ, cut } }: DelveRoom): Path2D => {
  const path = new Path2D()
  const corners = [
    ...[
      [-halfX + cut, -halfZ],
      [halfX - cut, -halfZ],
      [halfX, -halfZ + cut],
      [halfX, halfZ - cut],
    ],
    ...[
      [halfX - cut, halfZ],
      [-halfX + cut, halfZ],
      [-halfX, halfZ - cut],
      [-halfX, -halfZ + cut],
    ],
  ]
  corners.forEach(([dx, dz], i) => {
    if (i === 0) path.moveTo(x + dx, z + dz)
    else path.lineTo(x + dx, z + dz)
  })
  path.closePath()
  return path
}

/** 바탕부터 문까지. 뒤이어 `setTransform(ratio…)`로 되돌려 기호를 얹는다 */
export function paintDelve(
  ink: CanvasRenderingContext2D,
  view: MapView,
  { map, rooms, doors }: DelveView,
  ratio: number,
): void {
  ink.setTransform(1, 0, 0, 1, 0, 0)
  ink.fillStyle = GROUND
  ink.fillRect(0, 0, ink.canvas.width, ink.canvas.height)
  ink.setTransform(...worldTransform(view, ratio))
  const px = view.scale * Math.SQRT2
  ink.lineJoin = 'round'
  ink.lineCap = 'butt'
  map.passages.forEach(({ x, z, halfX, halfZ }, i) => {
    const isKnown = rooms[i] === 'done'
    ink.fillStyle = isKnown ? '#2a2318' : '#121110'
    ink.fillRect(x - halfX, z - halfZ, halfX * 2, halfZ * 2)
    ink.strokeStyle = isKnown ? LINE : 'rgb(143 116 73 / 40%)'
    ink.lineWidth = 1.2 * px
    ink.strokeRect(x - halfX, z - halfZ, halfX * 2, halfZ * 2)
  })
  map.rooms.forEach((room, i) => {
    const [fill, stroke] = LOOKS[rooms[i]]
    const path = floorOf(room)
    ink.fillStyle = fill
    ink.fill(path)
    ink.strokeStyle = stroke
    ink.lineWidth = (rooms[i] === 'fight' ? 2.4 : 1.6) * px
    ink.stroke(path)
    if (rooms[i] === 'shut') return
    ink.fillStyle = 'rgb(10 9 9 / 60%)'
    for (const { kind, x, z } of DELVE_PIECES[room.piece].inside) {
      const radius = SOLIDS[kind]
      if (!radius) continue
      ink.beginPath()
      ink.arc(room.x + x, room.z + z, radius, 0, 2 * Math.PI)
      ink.fill()
    }
  })
  ink.lineWidth = 2.6 * px
  for (const { id, x, z, facing } of map.doors) {
    const [dx, dz] = [Math.cos(facing) * 2.2, Math.sin(facing) * 2.2]
    ink.strokeStyle = doors[id] ? DOOR_OPEN : DOOR_SHUT
    ink.beginPath()
    if (doors[id]) {
      // 열린 문은 문설주만 남는다
      ink.moveTo(x - dx, z - dz)
      ink.lineTo(x - dx * 0.55, z - dz * 0.55)
      ink.moveTo(x + dx * 0.55, z + dz * 0.55)
      ink.lineTo(x + dx, z + dz)
    } else {
      ink.moveTo(x - dx, z - dz)
      ink.lineTo(x + dx, z + dz)
    }
    ink.stroke()
  }
}

/** 끝 방의 표, 상자, 나가는 자리. 화면 좌표다 */
export function paintDelveMarks(
  ink: CanvasRenderingContext2D,
  view: MapView,
  delve: DelveView,
  size: number,
): void {
  const diamond = (x: number, y: number, half: number, fill: string) => {
    ink.beginPath()
    ink.moveTo(x, y - half)
    ink.lineTo(x + half, y)
    ink.lineTo(x, y + half)
    ink.lineTo(x - half, y)
    ink.closePath()
    ink.lineWidth = 2
    ink.strokeStyle = GROUND
    ink.stroke()
    ink.fillStyle = fill
    ink.fill()
  }
  const last = delve.map.rooms[delve.map.rooms.length - 1]
  if (!delve.won) {
    const { x, y } = toScreen(view, last)
    diamond(x, y, size * 0.62, '#c8743a')
    diamond(x, y, size * 0.26, GROUND)
  }
  for (const exit of delve.exits) {
    const { x, y } = toScreen(view, exit)
    ink.beginPath()
    ink.arc(x, y, size * 0.38, Math.PI, 2 * Math.PI)
    ink.lineTo(x + size * 0.38, y + size * 0.42)
    ink.lineTo(x - size * 0.38, y + size * 0.42)
    ink.closePath()
    ink.lineWidth = 2
    ink.fillStyle = GROUND
    ink.fill()
    ink.strokeStyle = '#a5c4b6'
    ink.stroke()
  }
  for (const chest of delve.chests) {
    const { x, y } = toScreen(view, chest)
    ink.fillStyle = chest.open ? '#5f4f35' : '#cdb78a'
    ink.strokeStyle = GROUND
    ink.lineWidth = 2
    ink.beginPath()
    ink.rect(x - size * 0.4, y - size * 0.3, size * 0.8, size * 0.6)
    ink.stroke()
    ink.fill()
  }
}

/** 굴이 틀에 들어오는 배율. 방 이름이 놓일 자리를 남긴다 */
const fitOf = ({ map: { area } }: DelveView, { width, height }: FrameSize): MapView => {
  const wide = (area.halfX + area.halfZ) * Math.SQRT2
  const scale = Math.max(wide / (width - 60), wide / (height - 60), 0.12)
  return { center: { x: area.x, z: area.z }, scale, width, height }
}

/** 정비 화면의 지도 탭을 굴 안에서 갈음한다 */
export function DelveMapTab({
  delve,
  player,
  send,
  revision,
}: Pick<MapTabProps, 'send' | 'revision'> & { delve: DelveView; player: PlayerView }) {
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
      const view = fitOf(delve, { width, height })
      paintDelve(ink, view, delve, ratio)
      ink.setTransform(ratio, 0, 0, ratio, 0, 0)
      paintDelveMarks(ink, view, delve, 20)
      const goal = delveSpot(delve, player)
      if (goal) {
        const at = toScreen(view, goal)
        drawGoal(ink, at.x, at.y, 20)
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
  const { hard, help, end, rooms, room, task, left } = delveNow(delve)
  const { endless } = delve
  return (
    <div class="map-tab" data-revision={revision}>
      <div class="map-sheet">
        <canvas ref={canvas} role="img" aria-label={say('delve.title')} />
      </div>
      <aside class="map-side">
        <section class="map-now delve-now">
          <h3>{say(endless ? 'endless.name' : 'delve.title')}</h3>
          <p class="dim">
            {say(delve.gate)} · {say('delve.foeLevel', delve.level)}
          </p>
          {endless && (
            <p>
              {say('endless.floor', endless.floor)} · {say('endless.bestNow', endless.best)}
            </p>
          )}
          {!endless && (
            <>
              <p>{say('delve.room', Math.min(room + 1, rooms.length), rooms.length)}</p>
              <p>{say('delve.endIs', say(endName(end)))}</p>
            </>
          )}
          {task === 'fight' && <p>{say('delve.foesLeft', left)}</p>}
          {[hard, help].map((id) => (
            <div key={id} class={`cond ${id === hard ? 'hard' : 'help'}`}>
              <Art id={id} />
              <p>
                <b>{say(id)}</b>
                <small>{say(`${id}.effect`)}</small>
              </p>
            </div>
          ))}
          {endless && <Boons blessings={endless.blessings} />}
          <div class="map-travel">
            <p class="dim">
              {say(
                endless ? 'endless.leaveNote' : delve.won ? 'delve.leaveDone' : 'delve.leaveWarn',
              )}
            </p>
            {/* 눌러 보낸 뒤 화면이 덮이는 동안 다시 보내지 않는다 */}
            <HoldButton
              ms={600}
              locked={asked}
              onHold={() => {
                ask(true)
                send({ type: 'leaveDelve' })
              }}
            >
              {say(endless ? 'endless.leave' : 'delve.leaveHold')}
            </HoldButton>
          </div>
        </section>
        <section class="delve-legend">
          <ul>
            {(['fight', 'open', 'done', 'shut'] as const).map((state) => (
              <li key={state}>
                <i style={{ background: LOOKS[state][0], borderColor: LOOKS[state][1] }} />
                {say(LEGEND[state])}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}
const LEGEND = {
  fight: 'delve.map.here',
  open: 'delve.map.next',
  done: 'delve.map.done',
  shut: 'delve.map.shut',
} as const
