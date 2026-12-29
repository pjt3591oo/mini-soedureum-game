// 정비 화면의 지도 탭(spec/growth.md의 6.1·7.3절). 끌고, 확대하고, 표식을 찍고, 울린 곁종으로 간다.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { isDeepBoss } from '../../data/bosses.ts'
import { STORY_BOSSES } from '../../data/journey.ts'
import { STAGES } from '../../data/stages.ts'
import { delveGatesHere, isDeepHere, villageShare } from '../../data/world/stages/here.ts'
import { findPoi, perStage, stageHere } from '../../data/world/stages/index.ts'
import type { PoiDef, PoiKind } from '../../data/world/worldDef.ts'
import type { DelveGateId } from '../../shared/delve.ts'
import type { MapMarkKind } from '../../shared/growthIds.ts'
import { MARKS_MAX } from '../../shared/growthLimits.ts'
import type { PoiId } from '../../shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../shared/stages.ts'
import type { Vec2 } from '../../shared/types.ts'
import { HoldButton } from '../holdButton.tsx'
import { say } from '../pondStrings.ko.ts'
import { useSheetSize } from '../tidy/frameSize.ts'
import { useKept } from '../tidy/kept.ts'
import type { MapTabProps } from '../tidyTypes.ts'
import './map.css'
import { DelveMapTab } from './delveMap.tsx'
import { createLandPainter, drawBearings, type LandNow, WORLD_SIZE, wayBetween } from './mapDraw.ts'
import {
  FIRST_SCALE,
  facingOnMap,
  type LabelBox,
  type MapView,
  NAMES_FROM,
  nearestAt,
  panBy,
  placeLabel,
  SCALES,
  toScreen,
  toWorld,
  zoomAt,
} from './mapSpace.ts'
import { type MapKey, placeName, sayMap } from './mapStrings.ko.ts'
import {
  DEEP_FROM_TIER,
  drawArrow,
  drawFolk,
  drawGate,
  drawGoal,
  drawMark,
  drawPoi,
  drawQuest,
  drawSight,
  GROUND_INK,
  isDelveOpen,
  isOnMap,
  mapPois,
  type SymbolId,
  symbolPaths,
} from './mapSymbols.ts'
import { questMarks } from './questMarks.ts'
import { StagePane, StagePath, villageName } from './stagePath.tsx'
import { streetGateOf } from './streetGate.ts'
import { StreetMapTab } from './streetMap.tsx'

/** 화살표 한 번에 옮기는 거리(px) */
const KEY_PAN = 80
/** 이만큼 끌어야 옮긴 것으로 본다. 그 안이면 고른 것이다 */
const DRAG_FROM = 4
const PICK_REACH = 16
/** 이 안이면 이미 그 종 곁이다(m). 종에 닿는 거리보다 조금 넓다 */
const BESIDE = 8

const MARK_KINDS: readonly MapMarkKind[] = ['cross', 'ring', 'square', 'wedge', 'star', 'flag']
const POI_KINDS: readonly PoiKind[] = [
  ...(['sideBell', 'camp', 'anvilAltar', 'quenchVat'] as const),
  ...(['moldPit', 'inscription', 'foremanYard', 'greatBell'] as const),
]
/** 되울림에서 단계마다 돌아오는 도편수의 터 */
const ECHO_YARDS = STORY_BOSSES.map(({ boss, yard }) => ({ boss, poi: yard }))
const WITH_CHEST: readonly PoiKind[] = ['camp', 'moldPit']

type Spots = (half: number) => { x: number; y: number }[]
type Picked =
  | { is: 'poi'; id: PoiId }
  | { is: 'gate'; id: DelveGateId }
  | { is: 'mark'; index: number }
  | { is: 'goal' }
  | { is: 'street' }
  | { is: 'board' }
  | { is: 'quest'; key: string }
  | { is: 'stage'; id: StageId }
  | null

const PANS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -KEY_PAN],
  ArrowDown: [0, KEY_PAN],
  ArrowLeft: [-KEY_PAN, 0],
  ArrowRight: [KEY_PAN, 0],
}

/** 굴 안에서는 방의 도면이 땅을 갈음한다 */
export function MapTab(props: MapTabProps) {
  const { delve, street } = props.run
  if (delve) return <DelveMapTab {...props} delve={delve} />
  return street ? <StreetMapTab {...props} street={street} /> : <StageMapTab {...props} />
}

function StageMapTab({ run, player, goal, revision, send, onTravel, onStage }: MapTabProps) {
  const { id: stageId, layout, village } = stageHere()
  const villagers = villagersHere()
  const { growth } = run
  const { width, height } = useSheetSize()
  const canvas = useRef<HTMLCanvasElement>(null)
  const face = useRef<HTMLButtonElement>(null)
  const painter = useMemo(() => createLandPainter(), [])
  // 다른 탭에 다녀와도 보던 자리가 남는다. 화면을 닫으면 다시 나를 가운데에 둔다
  const [first, keep] = useKept<MapView>('map.view', {
    ...{ center: { x: player.x, z: player.z }, scale: FIRST_SCALE },
    ...{ width, height },
  })
  const view = useRef(first)
  // 창의 크기가 바뀌면 보던 자리를 가운데에 둔 채 지도만 넓어진다
  view.current = { ...view.current, width, height }
  const [picked, pick] = useKept<Picked>('map.picked', null)
  const [markKind, chooseMark] = useKept<MapMarkKind>('map.mark', 'cross')
  const [legend, openLegend] = useState(false)
  /** 지도에 포커스가 있을 때만 가운데 십자를 보인다 */
  const [aiming, aim] = useState(false)

  const marks = growth?.marks ?? []
  const pois = mapPois().filter((poi) => isOnMap(poi, run))
  // 가 본 데의 입구만 찍는다. 땅의 드러남은 그리는 쪽이 안다
  const gates = delveGatesHere().filter((gate) => painter.isShown(gate))
  const gatesOpen = isDelveOpen(run)
  const quests = questMarks(run)
  /** 가라앉은 거리의 입구. 열린 뒤에만 찍는다 */
  const street = streetGateOf(run)
  const board = run.quests ? village.board : null
  const bells = pois.filter(({ id }) => run.bells.includes(id))
  const move = (next: MapView) => {
    view.current = next
    keep(next)
  }
  const goTo = (at: Readonly<Vec2>) => move({ ...view.current, center: { x: at.x, z: at.z } })

  /** 입구의 기호가 놓일 화면의 자리. 입구는 곁종 옆에 있다. 멀리 보면 겹치므로 옆으로 비킨다 */
  const gateSpot = (gate: Readonly<Vec2>) =>
    clearOf(
      toScreen(view.current, gate),
      pois.map((poi) => toScreen(view.current, poi.at)),
    )
  const pickAt = (x: number, y: number) => {
    const gate = gates.find((each) => {
      const at = gateSpot(each)
      return Math.hypot(at.x - x, at.y - y) < APART / 2
    })
    if (gate) {
      pick({ is: 'gate', id: gate.id })
      return
    }
    const isAt = (spot: { x: number; y: number }) => Math.hypot(spot.x - x, spot.y - y) < APART / 2
    const quest = quests.find((each) => isAt(toScreen(view.current, each)))
    if (quest) return pick({ is: 'quest', key: quest.key })
    if (street && isAt(gateSpot(street))) return pick({ is: 'street' })
    if (board && view.current.scale <= GATE_NAMES_FROM && isAt(toScreen(view.current, board))) {
      return pick({ is: 'board' })
    }
    const spots = [...pois.map(({ at }) => at), ...marks, ...(goal ? [goal.at] : [])]
    const at = nearestAt(view.current, spots, x, y, PICK_REACH)
    if (at < 0) pick(null)
    else if (at < pois.length) pick({ is: 'poi', id: pois[at].id })
    else if (at < pois.length + marks.length) pick({ is: 'mark', index: at - pois.length })
    else pick({ is: 'goal' })
  }
  /** 표식 위면 지우고, 빈 곳이면 찍는다 */
  const toggleMark = (x: number, y: number) => {
    const old = nearestAt(view.current, marks, x, y, PICK_REACH - 4)
    if (old >= 0) {
      send({ type: 'removeMark', index: old })
      pick(null)
      return
    }
    const at = toWorld(view.current, x, y)
    const spot = { x: Math.round(at.x), z: Math.round(at.z) }
    if (spot.x < 0 || spot.z < 0 || spot.x >= WORLD_SIZE || spot.z >= WORLD_SIZE) return
    send({ type: 'placeMark', mark: { kind: markKind, ...spot } })
  }
  const zoom = (step: 1 | -1, x = width / 2, y = height / 2) =>
    move(zoomAt(view.current, step, x, y, WORLD_SIZE))

  const latest = useRef({ move, zoom, toggleMark, pickAt, goTo })
  latest.current = { move, zoom, toggleMark, pickAt, goTo }

  useEffect(() => {
    const target = face.current
    if (!target) return
    // 틀이 방향키로 포커스를 옮기기 전에 먼저 받는다
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const { code } = event
      const now = latest.current
      const onMap = document.activeElement === target
      const pan = onMap ? PANS[code] : undefined
      if (pan) now.move(panBy(view.current, ...pan, WORLD_SIZE))
      else if (code === 'Equal' || code === 'NumpadAdd') now.zoom(1)
      else if (code === 'Minus' || code === 'NumpadSubtract') now.zoom(-1)
      else if (code === 'KeyC') now.goTo(player)
      else if (code === 'KeyX' && !event.repeat) now.toggleMark(width / 2, height / 2)
      else if (onMap && (code === 'Enter' || code === 'NumpadEnter' || code === 'Space')) {
        if (!event.repeat) now.pickAt(width / 2, height / 2)
      } else return
      event.preventDefault()
      event.stopPropagation()
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      if (event.deltaY === 0) return
      latest.current.zoom(event.deltaY < 0 ? 1 : -1, ...pointOn(target, event))
    }
    window.addEventListener('keydown', onKey, true)
    target.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKey, true)
      target.removeEventListener('wheel', onWheel)
    }
  }, [player, width, height])

  // 그릴 것이 바뀐 화면에서만 다시 그린다. 매 프레임 그리지 않는다
  useEffect(() => {
    const target = canvas.current
    const ink = target?.getContext('2d')
    if (!target || !ink || !growth) return
    const paint = () => {
      const shown = target.getBoundingClientRect().width / width || 1
      const ratio = Math.min(shown * window.devicePixelRatio, 3)
      target.width = Math.round(width * ratio)
      target.height = Math.round(height * ratio)
      painter.explore(growth.trail)
      const land = landNow()
      painter.paint(ink, view.current, land, ratio)
      ink.setTransform(ratio, 0, 0, ratio, 0, 0)
      paintOver(ink)
    }
    paint()
    // 본문 서체가 늦게 오면 이름을 한 번 더 적는다
    let alive = true
    document.fonts?.ready.then(() => alive && paint())
    window.addEventListener('resize', paint)
    return () => {
      alive = false
      window.removeEventListener('resize', paint)
    }
  })

  const landNow = (): LandNow => ({
    ...{ bells: run.bells, sootStage: 3 - run.wedgesDriven },
    // 둑은 박은 쐐기만큼 걷힌다. 규칙은 sim의 `clearsAt`과 같다
    banksOpen: Object.fromEntries(
      layout.banks.map(({ id, clearsAt }) => [id, 3 - run.wedgesDriven <= clearsAt]),
    ),
    visited: [STAGES[stageId].region],
  })

  const paintOver = (ink: CanvasRenderingContext2D) => {
    const now = view.current
    const named = now.scale <= NAMES_FROM
    const inside = ({ x, y }: { x: number; y: number }) =>
      x > -30 && y > -30 && x < width + 30 && y < height + 30
    ink.textAlign = 'center'
    ink.textBaseline = 'middle'
    const seen = pois
      .map((poi) => ({ poi, at: toScreen(now, poi.at) }))
      .filter(({ at }) => inside(at))
    // 이름이 기호나 다른 이름을 덮지 않게 빈 쪽에 놓는다. 넓은 구역의 이름이 마지막에 비켜선다
    const taken: LabelBox[] = seen.map(({ at }) => ({ ...at, width: 26, height: 26 }))
    // 고른 표시를 먼저 그리고 그 자리를 비워, 이름이 테두리 밖에 놓이게 한다
    const spot = pickedSpot()
    const chosen = spot && toScreen(now, spot)
    const me = toScreen(now, player)
    taken.push({ ...me, width: 22, height: 22 })
    // 왼쪽의 제목과 스테이지의 길과 단추, 오른쪽의 북쪽과 축척에 이름이 깔리지 않게 한다
    taken.push(
      { x: 140, y: 58, width: 280, height: 116 },
      { x: 105, y: height / 2, width: 210, height: height - 150 },
      { x: 130, y: height - 40, width: 260, height: 60 },
      { x: width - 60, y: 50, width: 90, height: 90 },
      { x: width - 85, y: height - 34, width: 150, height: 44 },
    )
    for (const { id, x, z } of village.folk) {
      if (villagers.some((each) => each.id === id) || !painter.isShown({ x, z })) continue
      taken.push({ ...toScreen(now, { x, z }), width: 16, height: 18 })
    }
    // 굴과 할 일과 표식의 자리도 이름보다 먼저 비운다
    for (const gate of gates) taken.push({ ...gateSpot(gate), width: 24, height: 24 })
    if (street) taken.push({ ...gateSpot(street), width: 26, height: 26 })
    for (const each of [...marks, ...(goal ? [goal.at] : [])]) {
      taken.push({ ...toScreen(now, each), width: 18, height: 18 })
    }
    if (chosen) {
      drawTrack(ink, me, chosen)
      drawChosen(ink, chosen.x, chosen.y)
      taken.push({ ...chosen, width: CHOSEN, height: CHOSEN })
    }
    const label = (text: string, font: string, high: number, color: string, spots: Spots) => {
      ink.font = font
      const size = { width: ink.measureText(text).width + 6, height: high }
      const { x, y } = placeLabel(taken, size, spots(size.width / 2))
      write(ink, text, x, y, font, color)
    }
    // 마을 사람은 종에서 10 m 안에 모여 있다. 겹치지 않게 종 위에 한 줄로 세운다
    const bell = named && seen.find(({ poi }) => poi.id === village.bell)
    if (bell) {
      const { x, y } = bell.at
      const wide = villagers.length * FOLK_GAP
      const row = { x, y: y - (chosen && Math.hypot(chosen.x - x, chosen.y - y) < 4 ? 31 : 25) }
      villagers.forEach(({ id }, i) => {
        drawFolk(ink, id, row.x + (i + 0.5) * FOLK_GAP - wide / 2, row.y, 13)
      })
      taken.push({ ...row, width: wide, height: 16 })
    }
    // 맡은 일의 이름이 지점의 이름보다 먼저 자리를 잡는다
    for (const mark of quests) {
      const { x, y } = toScreen(now, mark)
      if (!inside({ x, y })) continue
      taken.push({ x, y, width: 24, height: 24 })
      if (!named) continue
      label(mark.title, '14px "Gowun Batang", serif', 16, '#cdb78a', (half) => [
        { x, y: y + 25 },
        { x, y: y - 25 },
        { x: x + 18 + half, y },
      ])
    }
    for (const { poi, at } of seen) drawPoi(ink, lookOf(poi), at.x, at.y, 20)
    // 갈 수 있는 종과 보스의 터가 먼저 자리를 잡고 크게 적힌다. 나머지는 한 단 가라앉는다
    const isMain = ({ kind }: PoiDef) => MAIN_KINDS.includes(kind)
    const inOrder = [...seen].sort((a, b) => Number(isMain(b.poi)) - Number(isMain(a.poi)))
    for (const { poi, at } of inOrder) {
      const { x, y } = at
      const main = isMain(poi)
      const isChosen = chosen && Math.hypot(chosen.x - x, chosen.y - y) < CHOSEN / 2
      const away = isChosen ? 31 : poi.kind === 'greatBell' ? 30 : 24
      if (!named) continue
      const font = `${main ? 17 : 14}px "Gowun Batang", serif`
      label(placeName(poi.id), font, main ? 19 : 16, main ? '#f3ead6' : '#c6baa3', (half) => {
        const aside = away - 8 + half
        return [
          { x, y: y + away },
          { x, y: y - away },
          { x: x + aside, y },
          { x: x - aside, y },
          ...[1, -1].flatMap((side) => [
            { x: x + side * (aside - 6), y: y + away - 6 },
            { x: x + side * (aside - 6), y: y - away + 6 },
          ]),
          { x, y: y + away + 17 },
          { x, y: y - away - 17 },
        ]
      })
    }
    for (const gate of gates) {
      const { x, y } = gateSpot(gate)
      if (!inside({ x, y })) continue
      drawGate(ink, gatesOpen, x, y, named ? 21 : 17)
      if (now.scale > GATE_NAMES_FROM) continue
      label(say(gate.id), '14px "Gowun Batang", serif', 16, '#dba27a', (half) => [
        { x, y: y + 24 },
        { x, y: y - 24 },
        { x: x + 17 + half, y },
        { x: x - 17 - half, y },
      ])
    }
    if (street) {
      const { x, y } = gateSpot(street)
      if (inside({ x, y })) {
        drawGate(ink, true, x, y, named ? 23 : 18)
        label(
          placeName('region.sunkenStreet'),
          '14px "Gowun Batang", serif',
          16,
          '#dba27a',
          (half) => [
            { x, y: y + 25 },
            { x, y: y - 25 },
            { x: x + 18 + half, y },
            { x: x - 18 - half, y },
            { x, y: y + 42 },
            { x, y: y - 42 },
          ],
        )
      }
    }
    if (board && now.scale <= GATE_NAMES_FROM) {
      const { x, y } = toScreen(now, board)
      if (inside({ x, y })) drawQuest(ink, 'quest', x, y, 15)
    }
    for (const mark of quests) {
      const { x, y } = toScreen(now, mark)
      if (inside({ x, y })) drawQuest(ink, mark.kind, x, y, 22, mark.radius / now.scale)
    }
    // 스테이지의 이름은 왼쪽 위에 있다. 땅에는 마을의 이름을 크게 적는다
    if (painter.isShown(village.at)) {
      const { x, y } = toScreen(now, village.at)
      const color = 'rgb(205 183 138 / 78%)'
      if (inside({ x, y })) {
        label(villageName(stageId), '27px "Song Myung", serif', 30, color, () =>
          [0, -110, 110].flatMap((side) =>
            [-58, 58, -90, 90, 0].map((up) => ({ x: x + side, y: y + up })),
          ),
        )
      }
    }
    for (const { id, x, z } of village.folk) {
      if (villagers.some((each) => each.id === id) || !painter.isShown({ x, z })) continue
      const at = toScreen(now, { x, z })
      drawFolk(ink, id, at.x, at.y, 16)
    }
    for (const mark of marks) {
      const at = toScreen(now, mark)
      drawMark(ink, mark.kind, at.x, at.y, 14)
    }
    if (goal) {
      const at = toScreen(now, goal.at)
      drawGoal(ink, at.x, at.y, 22)
    }
    drawSight(ink, me.x, me.y, 52, facingOnMap(player.facing))
    drawArrow(ink, me.x, me.y, 19, facingOnMap(player.facing))
    drawBearings(ink, now, sayMap('map.north'))

    if (aiming) {
      const [x, y] = [width / 2, height / 2]
      ink.beginPath()
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        ink.moveTo(x + dx * 6, y + dy * 6)
        ink.lineTo(x + dx * 14, y + dy * 14)
      }
      ink.strokeStyle = '#c3cad0'
      ink.lineWidth = 1.5
      ink.stroke()
    }
  }

  const pickedSpot = (): Readonly<Vec2> | undefined => {
    if (picked?.is === 'poi') return pois.find(({ id }) => id === picked.id)?.at
    if (picked?.is === 'mark') return marks[picked.index]
    if (picked?.is === 'gate') return delveGatesHere().find(({ id }) => id === picked.id)
    if (picked?.is === 'street') return street ?? undefined
    if (picked?.is === 'board') return board ?? undefined
    if (picked?.is === 'quest') return quests.find(({ key }) => key === picked.key)
    return picked?.is === 'goal' ? goal?.at : undefined
  }
  // 되울림에서는 도편수의 터와 보상이 돌아왔는지로 적는다. 이야기에서 끝낸 것은 `run.done`에 남아 있다
  const echoing = run.echo && run.echo.tier > 0 ? run.echo : null
  /** 되울림 2단계부터 새 보스가 서는 터. 이야기의 끝 보스도 그때부터 다시 선다 */
  const isDeep = ({ boss }: Pick<PoiDef, 'boss'>) =>
    boss !== undefined &&
    isDeepBoss(boss) &&
    (isDeepHere(boss) || (echoing?.tier ?? 0) >= DEEP_FROM_TIER)
  const isLeft = ({ id, kind }: Pick<PoiDef, 'id' | 'kind'>) =>
    echoing !== null &&
    (kind === 'anvilAltar' || kind === 'moldPit'
      ? !echoing.sites.includes(id)
      : ECHO_YARDS.some(({ poi, boss }) => poi === id && !echoing.beaten.includes(boss)))
  const lookOf = ({ id, kind, boss }: PoiDef) => ({
    kind,
    done:
      boss && isDeep({ boss })
        ? (echoing?.beaten.includes(boss) ?? false)
        : run.done.includes(id) && !isLeft({ id, kind }),
    rung: run.bells.includes(id),
    opened: run.chests.includes(id),
  })

  // ── 끌기와 고르기 ──
  const drag = useRef<{ x: number; y: number; from: MapView; moved: boolean } | null>(null)
  const onDown = (event: PointerEvent) => {
    const target = face.current
    if (!target) return
    const [x, y] = pointOn(target, event)
    if (event.button === 2) toggleMark(x, y)
    if (event.button !== 0) return
    if (event.isTrusted) target.setPointerCapture(event.pointerId)
    drag.current = { x, y, from: view.current, moved: false }
  }
  const onMove = (event: PointerEvent) => {
    const now = drag.current
    if (!now || !face.current) return
    const [x, y] = pointOn(face.current, event)
    const [dx, dy] = [now.x - x, now.y - y]
    if (!now.moved && Math.hypot(dx, dy) < DRAG_FROM) return
    now.moved = true
    move(panBy(now.from, dx, dy, WORLD_SIZE))
  }
  const onUp = () => {
    const now = drag.current
    drag.current = null
    if (now && !now.moved) pickAt(now.x, now.y)
  }

  if (!growth) return <div class="map-tab" />
  const level = SCALES.indexOf(view.current.scale as (typeof SCALES)[number])
  const place = picked?.is === 'poi' ? pois.find(({ id }) => id === picked.id) : undefined
  const gate =
    picked?.is === 'gate' ? delveGatesHere().find(({ id }) => id === picked.id) : undefined
  const mark = picked?.is === 'mark' ? marks[picked.index] : undefined
  const quest = picked?.is === 'quest' ? quests.find(({ key }) => key === picked.key) : undefined
  const { stage: stages } = run
  const chosenStage = picked?.is === 'stage' && stages ? picked.id : null
  const total = layout.pois.filter(({ kind }) => kind === 'sideBell').length
  const isVillage = place?.id === village.bell

  return (
    <div class="map-tab" data-revision={revision}>
      <div class="map-sheet">
        <button
          type="button"
          class="map-face"
          ref={face}
          aria-label={sayMap('map.label')}
          data-tap="none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            drag.current = null
          }}
          onContextMenu={(event) => event.preventDefault()}
          onFocus={(event) => aim((event.target as HTMLElement).matches(':focus-visible'))}
          onBlur={() => aim(false)}
        >
          <canvas ref={canvas} />
        </button>
        <div class="map-head">
          <small>{sayMap('map.here')}</small>
          <h3>{placeName(stageId)}</h3>
          <p class="map-summary">
            {villageShare(player.x, player.z) > 0 && `${villageName(stageId)} · `}
            {sayMap(
              'map.summary',
              bells.length,
              total,
              stages?.cleared.length ?? 0,
              STAGE_IDS.length,
            )}
          </p>
        </div>
        {stages && (
          <StagePath
            stages={stages}
            picked={chosenStage}
            // 지금 있는 땅을 고르면 이 땅의 곁종 목록으로 돌아온다
            onPick={(id) => pick(id === stages.now ? null : { is: 'stage', id })}
          />
        )}
        <div class="map-tools">
          <button
            type="button"
            aria-label={sayMap('map.closer')}
            aria-disabled={level === SCALES.length - 1}
            onClick={() => zoom(1)}
          >
            +
          </button>
          <button
            type="button"
            aria-label={sayMap('map.farther')}
            aria-disabled={level === 0}
            onClick={() => zoom(-1)}
          >
            −
          </button>
          <button type="button" onClick={() => goTo(player)}>
            {sayMap('map.toMe')} <kbd>C</kbd>
          </button>
        </div>
      </div>

      <aside class="map-side">
        <section class="map-now">
          {chosenStage && stages ? (
            <StagePane
              key={chosenStage}
              id={chosenStage}
              stages={stages}
              bells={run.bells}
              onBell={onTravel}
              onEntry={() => onStage(chosenStage)}
              onBack={() => pick(null)}
            />
          ) : place ? (
            <>
              <h3>{placeName(place.id)}</h3>
              <p class="dim">
                {isDeep(place) ? say('map.deepYard') : sayMap(`kind.${place.kind}`)} ·{' '}
                {placeName(place.region)}
              </p>
              <p>
                {isDeep(place)
                  ? say(lookOf(place).done ? 'map.deepDone' : 'map.deepLeft')
                  : sayMap(stateOf(place, lookOf(place)))}
              </p>
              {isVillage && (
                <ul class="map-folk" aria-label={sayMap('map.folk')}>
                  {villagers.map(({ id }) => (
                    <li key={id}>
                      <MapGlyph id={id} filled />
                      {say(`${id}.trade`)}
                    </li>
                  ))}
                </ul>
              )}
              <Way from={player} to={place.at} />
              {run.bells.includes(place.id) && (
                <Travel
                  blocked={travelBlock(growth.travelLock, player, place.at)}
                  onGo={() => onTravel(place.id)}
                />
              )}
              <button type="button" class="map-line" onClick={() => pick(null)}>
                {sayMap('map.back')}
              </button>
            </>
          ) : mark && picked?.is === 'mark' ? (
            <>
              <h3>{sayMap('map.myMark')}</h3>
              <p class="dim">{sayMap(`mark.${mark.kind}`)}</p>
              <Way from={player} to={mark} />
              <button
                type="button"
                class="map-line"
                onClick={() => {
                  send({ type: 'removeMark', index: picked.index })
                  pick(null)
                }}
              >
                {sayMap('map.removeMark')}
              </button>
            </>
          ) : gate ? (
            <>
              <h3>{say(gate.id)}</h3>
              <p class="dim">
                {say('map.delve')} · {placeName(gate.region)}
              </p>
              <p>{say(gatesOpen ? 'map.delveOpen' : 'map.delveShut')}</p>
              <Way from={player} to={gate} />
              <button type="button" class="map-line" onClick={() => pick(null)}>
                {sayMap('map.back')}
              </button>
            </>
          ) : quest ? (
            <>
              <h3>{quest.title}</h3>
              <p class="dim">{say(QUEST_NAMES[quest.kind])}</p>
              {quest.radius > 0 && <p>{say('map.bountyNote')}</p>}
              <Way from={player} to={quest} />
              <button type="button" class="map-line" onClick={() => pick(null)}>
                {sayMap('map.back')}
              </button>
            </>
          ) : picked?.is === 'board' && board ? (
            <>
              <h3>{say('map.board')}</h3>
              <p>{say('map.boardNote')}</p>
              <Way from={player} to={board} />
              <button type="button" class="map-line" onClick={() => pick(null)}>
                {sayMap('map.back')}
              </button>
            </>
          ) : picked?.is === 'street' && street ? (
            <>
              <h3>{placeName('region.sunkenStreet')}</h3>
              <p class="dim">{say('map.street')}</p>
              <p>{say('map.streetOpen')}</p>
              <Way from={player} to={street} />
              {run.streetLog?.rung && (
                <>
                  <p>{say('map.streetTravel')}</p>
                  <Travel
                    blocked={travelBlock(growth.travelLock, player, FAR_AWAY)}
                    onGo={() => onTravel('poi.streetBell' as PoiId)}
                  />
                </>
              )}
              <button type="button" class="map-line" onClick={() => pick(null)}>
                {sayMap('map.back')}
              </button>
            </>
          ) : picked?.is === 'goal' && goal ? (
            <>
              <h3>{sayMap('map.goal')}</h3>
              <p>{goal.text}</p>
              <Way from={player} to={goal.at} />
            </>
          ) : (
            <>
              <h3>{sayMap('map.bells')}</h3>
              {bells.length === 0 && <p class="dim">{sayMap('map.noBells')}</p>}
              <div class="map-bells">
                {bells.map(({ id, at, region }) => (
                  <button
                    type="button"
                    class="map-line"
                    key={id}
                    onClick={() => {
                      goTo(at)
                      pick({ is: 'poi', id })
                    }}
                  >
                    <MapGlyph id="sideBell" filled />
                    <span>{placeName(id)}</span>
                    <small>{placeName(region)}</small>
                    <span class="dim">{Math.round(wayBetween(player, at).far)} m</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {legend ? (
          <Legend />
        ) : (
          <section class="map-marks">
            <h4>{sayMap('map.marks', marks.length, MARKS_MAX)}</h4>
            <div class="map-kinds" role="radiogroup">
              {MARK_KINDS.map((kind) => (
                // biome-ignore lint/a11y/useSemanticElements: 다른 단추와 같은 키로 옮겨 다닌다
                <button
                  type="button"
                  key={kind}
                  class={kind === markKind ? 'chosen' : undefined}
                  aria-label={sayMap(`mark.${kind}`)}
                  role="radio"
                  aria-checked={kind === markKind}
                  onClick={() => chooseMark(kind)}
                >
                  <MapGlyph id={kind} filled />
                </button>
              ))}
            </div>
            <p class="dim">{sayMap(marks.length >= MARKS_MAX ? 'map.markFull' : 'map.markHow')}</p>
            <p class="dim">{sayMap('map.keys')}</p>
          </section>
        )}
        <button type="button" class="map-line" onClick={() => openLegend(!legend)}>
          {sayMap(legend ? 'map.legendClose' : 'map.legend')}
        </button>
      </aside>
    </div>
  )
}

/** 화면의 점을 지도의 px로. 화면이 `zoom`으로 커져 있어도 맞는다 */
function pointOn(target: HTMLElement, event: MouseEvent): [number, number] {
  const box = target.getBoundingClientRect()
  return [
    ((event.clientX - box.left) / box.width) * target.offsetWidth,
    ((event.clientY - box.top) / box.height) * target.offsetHeight,
  ]
}

/** 이보다 가까이 볼 때만 굴의 이름을 적는다(m/px). 멀리서는 곁종의 이름과 겹친다 */
const GATE_NAMES_FROM = 1.4
/** 기호끼리 이만큼 떨어지게 비킨다(px) */
const APART = 25
function clearOf(spot: { x: number; y: number }, others: readonly { x: number; y: number }[]) {
  const near = others.find(({ x, y }) => Math.hypot(x - spot.x, y - spot.y) < APART)
  if (!near) return spot
  const side = spot.x < near.x ? -1 : 1
  return { x: near.x + side * APART, y: near.y }
}

const QUEST_NAMES = {
  bounty: 'map.questBounty',
  quest: 'map.quest',
  favor: 'map.questFavor',
} as const
/** 거리의 종은 이 땅 어디에서도 곁이 아니다 */
const FAR_AWAY = { x: Number.POSITIVE_INFINITY, z: 0 }

/** 이 안의 사람은 마을 종 위에 한 줄로 세운다(m). 멀리 떨어져 사는 사람은 제자리에 따로 찍는다 */
const BY_BELL = 40
const villagersHere = perStage(({ village }) => {
  const bell = findPoi(village.bell)?.poi.at ?? village.at
  return village.folk.filter(({ x, z }) => Math.hypot(x - bell.x, z - bell.z) < BY_BELL)
})
const FOLK_GAP = 17
/** 고른 표시의 한 변(px) */
const CHOSEN = 38
/** 이름을 크게 적는 곳 */
const MAIN_KINDS: readonly PoiKind[] = ['sideBell', 'foremanYard', 'greatBell']
type Spot = { x: number; y: number }
/** 나에게서 고른 곳까지의 곧은 점선. 길이 아니라 방향과 거리를 보인다 */
function drawTrack(ink: CanvasRenderingContext2D, from: Spot, to: Spot): void {
  const far = Math.hypot(to.x - from.x, to.y - from.y)
  const [head, tail] = [16, CHOSEN / 2 + 4]
  if (far < head + tail) return
  const at = (px: number) =>
    [from.x + ((to.x - from.x) * px) / far, from.y + ((to.y - from.y) * px) / far] as const
  ink.save()
  ink.setLineDash([7, 6])
  ink.beginPath()
  ink.moveTo(...at(head))
  ink.lineTo(...at(far - tail))
  for (const [width, color] of [
    [5, 'rgb(11 10 9 / 80%)'],
    [2, '#c3cad0'],
  ] as const) {
    ink.lineWidth = width
    ink.strokeStyle = color
    ink.stroke()
  }
  ink.restore()
}
/** 고른 것의 네 귀만 긋는다. 변을 비워 둘레의 길과 이름을 가리지 않는다 */
function drawChosen(ink: CanvasRenderingContext2D, x: number, y: number): void {
  const half = CHOSEN / 2
  const arm = 10
  ink.beginPath()
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    ink.moveTo(x + sx * (half - arm), y + sy * half)
    ink.lineTo(x + sx * half, y + sy * half)
    ink.lineTo(x + sx * half, y + sy * (half - arm))
  }
  ink.lineJoin = 'miter'
  for (const [width, color] of [
    [5, GROUND_INK],
    [2, '#c3cad0'],
  ] as const) {
    ink.lineWidth = width
    ink.strokeStyle = color
    ink.stroke()
  }
}

function write(
  ink: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
): void {
  ink.font = font
  ink.lineJoin = 'round'
  ink.lineWidth = 4
  ink.strokeStyle = GROUND_INK
  ink.strokeText(text, x, y)
  ink.fillStyle = color
  ink.fillText(text, x, y)
}

function stateOf(
  { kind }: PoiDef,
  look: { done: boolean; rung: boolean; opened: boolean },
): MapKey {
  if (kind === 'sideBell') return look.rung ? 'state.rung' : 'state.quiet'
  if (WITH_CHEST.includes(kind)) return look.opened ? 'state.opened' : 'state.shut'
  return look.done ? 'state.done' : 'state.left'
}

/** 지금 갈 수 없는 까닭. 갈 수 있으면 null이다 */
export function travelBlock(
  lock: 'foe' | 'calm' | 'altar' | 'boss' | null,
  from: Readonly<Vec2>,
  bell: Readonly<Vec2>,
): MapKey | null {
  if (Math.hypot(from.x - bell.x, from.z - bell.z) < BESIDE) return 'map.already'
  return lock && `map.lock.${lock}`
}

function Travel({ blocked, onGo }: { blocked: MapKey | null; onGo(): void }) {
  return (
    <div class="map-travel">
      <p class="dim">{sayMap(blocked ?? 'map.travelHold')}</p>
      <HoldButton ms={600} locked={blocked !== null} onHold={onGo}>
        {sayMap('map.travel')}
      </HoldButton>
    </div>
  )
}

/** 지금 자리에서의 거리와 방향. 화살표는 지도와 같은 쪽을 가리킨다 */
function Way({ from, to }: { from: Readonly<Vec2>; to: Readonly<Vec2> }) {
  const { far, angle } = wayBetween(from, to)
  return (
    <p class="map-way">
      <svg viewBox="-12 -12 24 24" aria-hidden="true">
        <path
          d="M0 -9 L6 7 L0 3 L-6 7 Z"
          fill="currentColor"
          transform={`rotate(${Math.round((angle * 180) / Math.PI)})`}
        />
      </svg>
      {Math.round(far)} m
    </p>
  )
}

export function MapGlyph({ id, filled }: { id: SymbolId; filled?: boolean }) {
  const { outline, lines, grooves } = symbolPaths(id)
  return (
    <svg
      class="map-glyph"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={outline} fill={filled ? 'currentColor' : 'none'} />
      {lines && <path d={lines} />}
      {grooves && <path d={grooves} stroke={filled ? GROUND_INK : 'currentColor'} />}
    </svg>
  )
}

const LANDS = ['runner', 'ring', 'side', 'bright', 'bank', 'wind', 'goal'] as const
function Legend() {
  return (
    <section class="map-legend">
      <ul>
        {POI_KINDS.map((kind) => (
          <li key={kind}>
            <MapGlyph id={kind} />
            {sayMap(`kind.${kind}`)}
          </li>
        ))}
        <li>
          <MapGlyph id="delve" />
          {say('map.delve')}
        </li>
        {(['bounty', 'quest', 'favor'] as const).map((kind) => (
          <li key={kind}>
            <MapGlyph id={kind} filled />
            {say(QUEST_NAMES[kind])}
          </li>
        ))}
        {stageHere().village.folk.map(({ id }) => (
          <li key={id} class="folk">
            <MapGlyph id={id} filled />
            {say(`${id}.trade`)}
          </li>
        ))}
        {LANDS.map((kind) => (
          <li key={kind}>
            <i class={`land ${kind}`} />
            {sayMap(`legend.${kind}`)}
          </li>
        ))}
      </ul>
      <p class="dim">{sayMap('legend.filled')}</p>
    </section>
  )
}
