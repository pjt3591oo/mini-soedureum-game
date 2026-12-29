// 지도의 땅(spec/growth.md의 6.1절). 큰 지도와 작은 지도가 함께 쓴다. 배치만 읽고 월드 좌표(m)로 그린다.
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import type { RegionId } from '../../shared/ids.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { RunView, SimView } from '../../sim/view.ts'
import { createFog, type Fog, paintFog } from './mapFog.ts'
import { type MapView, scaleBar, turnToScreen, worldTransform } from './mapSpace.ts'

const { size, cornerCut, regions, roads, banks, windZones, districts, courtyard, pois } =
  VALLEY_LAYOUT
export const WORLD_SIZE = size

const GROUND = '#0b0a09'
/** 황동 실로 박은 경계 */
const LINE = '#8f7850'
/** 골짜기 바깥으로 겹겹이 옅어지는 둘레선. [둘레에서의 거리(px), 불투명도(%)] */
const RIPPLES = [
  [22, 5],
  [14, 9],
  [7, 16],
] as const
/** 지역마다 흐린 면의 색. 짙기만 조금씩 달라 이름 없이도 경계가 보인다 */
const REGION_FILL: Readonly<Record<RegionId, string>> = {
  'region.pondVillage': '#2a3a42',
  'region.charWood': '#37352a',
  'region.slagFlat': '#4c3829',
  'region.coldRidge': '#363d48',
  'region.greatFoundry': '#3d3a41',
  'region.sunkenStreet': '#43352c',
}

const polygonOf = (points: readonly Readonly<Vec2>[], closed = true): Path2D => {
  const path = new Path2D()
  points.forEach(({ x, z }, i) => {
    if (i === 0) path.moveTo(x, z)
    else path.lineTo(x, z)
  })
  if (closed) path.closePath()
  return path
}
const CHUNK = 64

/** 구역의 칸들 바깥 둘레만 잇는 선. 이웃한 칸 사이의 변은 긋지 않는다 */
function borderOf(chunks: readonly number[]): Path2D {
  const path = new Path2D()
  const has = new Set(chunks)
  for (const chunk of chunks) {
    const column = chunk % 16
    const [x, z] = [column * CHUNK, Math.floor(chunk / 16) * CHUNK]
    const edges: [boolean, number, number, number, number][] = [
      [has.has(chunk - 16), x, z, x + CHUNK, z],
      [has.has(chunk + 16), x, z + CHUNK, x + CHUNK, z + CHUNK],
      [column > 0 && has.has(chunk - 1), x, z, x, z + CHUNK],
      [column < 15 && has.has(chunk + 1), x + CHUNK, z, x + CHUNK, z + CHUNK],
    ]
    for (const [inner, x0, z0, x1, z1] of edges) {
      if (inner) continue
      path.moveTo(x0, z0)
      path.lineTo(x1, z1)
    }
  }
  return path
}

const GRAIN = 192
/** 그을린 가죽의 결. 성긴 얼룩과 잔 결을 겹쳐 땅에 두께를 준다. 자리로 정해져 늘 같고 이어 붙는다 */
function createGrain(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = GRAIN
  canvas.height = GRAIN
  const ink = canvas.getContext('2d')
  if (!ink) return canvas
  const roll = (x: number, y: number, seed: number) => {
    const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
    return value - Math.floor(value)
  }
  /** `cell` px마다 정한 값을 부드럽게 잇는다 */
  const noise = (x: number, y: number, cell: number) => {
    const count = GRAIN / cell
    const [column, row] = [Math.floor(x / cell), Math.floor(y / cell)]
    const ease = (t: number) => t * t * (3 - 2 * t)
    const [u, v] = [ease(x / cell - column), ease(y / cell - row)]
    const at = (i: number, j: number) => roll((column + i) % count, (row + j) % count, cell)
    const top = at(0, 0) * (1 - u) + at(1, 0) * u
    return top * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v
  }
  const height = (x: number, y: number) =>
    noise(x % GRAIN, y % GRAIN, 48) * 0.5 +
    noise(x % GRAIN, y % GRAIN, 16) * 0.3 +
    noise(x % GRAIN, y % GRAIN, 4) * 0.2
  const image = ink.createImageData(GRAIN, GRAIN)
  for (let y = 0; y < GRAIN; y++) {
    for (let x = 0; x < GRAIN; x++) {
      // 왼쪽 위에서 비춘 빛. 오르막은 밝고 내리막은 어둡다
      const slope = height(x + 2, y + 2) - height(x, y)
      const at = (y * GRAIN + x) * 4
      image.data.fill(slope > 0 ? 235 : 0, at, at + 3)
      image.data[at + 3] = Math.min(110, Math.abs(slope) * (slope > 0 ? 330 : 900))
    }
  }
  ink.putImageData(image, 0, 0)
  return canvas
}

/** 한 번 만들면 바뀌지 않는 길들. 처음 지도를 그릴 때 만든다 */
function createPaths() {
  const cut = cornerCut ?? 0
  const valley = polygonOf([
    ...[
      { x: cut, z: 0 },
      { x: size - cut, z: 0 },
      { x: size, z: cut },
      { x: size, z: size - cut },
    ],
    ...[
      { x: size - cut, z: size },
      { x: cut, z: size },
      { x: 0, z: size - cut },
      { x: 0, z: cut },
    ],
  ])
  const grid = new Path2D()
  for (let at = 0; at <= size; at += CHUNK) {
    grid.moveTo(at, 0)
    grid.lineTo(at, size)
    grid.moveTo(0, at)
    grid.lineTo(size, at)
  }
  const hatches = [new Path2D(), new Path2D()]
  for (let at = -size; at <= size * 2; at += 9) {
    // 화면에서 45°로 보이는 빗금은 월드의 축을 따른다
    hatches[0].moveTo(at, 0)
    hatches[0].lineTo(at, size)
    hatches[1].moveTo(0, at)
    hatches[1].lineTo(size, at)
  }
  const yard = new Path2D()
  if (courtyard) yard.arc(courtyard.center.x, courtyard.center.z, courtyard.radius, 0, 2 * Math.PI)
  return {
    ...{ valley, grid, hatches, yard },
    regions: regions.map(({ id, area }) => {
      let path = new Path2D()
      if ('polygon' in area) path = polygonOf(area.polygon)
      else path.arc(area.circle.x, area.circle.z, area.radius, 0, 2 * Math.PI)
      return { id, path }
    }),
    roads: roads.map((road) => ({ ...road, path: polygonOf(road.points, road.closed === true) })),
    banks: banks.map((bank) => ({ ...bank, path: polygonOf(bank.polygon) })),
    winds: (windZones ?? []).map((zone) => polygonOf(zone)),
    districts: districts.map(({ id, bell, chunks }) => ({
      ...{ id, bell, border: borderOf(chunks) },
      fill: chunks.map((chunk) => [(chunk % 16) * CHUNK, Math.floor(chunk / 16) * CHUNK] as const),
    })),
  }
}

/** 가 본 지역. 그 지역에서 찾은 곳이 하나라도 있거나 지금 그 안에 있으면 가 본 것이다 */
export function visitedRegions(found: readonly string[], here: RegionId | null): RegionId[] {
  const seen = new Set(pois.filter(({ id }) => found.includes(id)).map(({ region }) => region))
  if (here) seen.add(here)
  // 시작한 곳은 언제나 안다
  seen.add('region.pondVillage')
  return regions.map(({ id }) => id).filter((id) => seen.has(id))
}

const insidePolygon = (points: readonly Readonly<Vec2>[], { x, z }: Readonly<Vec2>) => {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = [points[i], points[j]]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}
/** 원으로 정한 대주조당이 먼저고 나머지는 다각형이다 */
export function regionAt(at: Readonly<Vec2>): RegionId | null {
  for (const { id, area } of [...regions].reverse()) {
    if (
      'polygon' in area
        ? insidePolygon(area.polygon, at)
        : Math.hypot(at.x - area.circle.x, at.z - area.circle.z) <= area.radius
    ) {
      return id
    }
  }
  return null
}

/** 이름을 놓을 자리 */
export const REGION_SPOTS: Readonly<Record<RegionId, Vec2>> = {
  'region.pondVillage': { x: 512, z: 930 },
  'region.charWood': { x: 60, z: 560 },
  'region.slagFlat': { x: 960, z: 600 },
  'region.coldRidge': { x: 512, z: 40 },
  'region.greatFoundry': { x: 512, z: 470 },
  'region.sunkenStreet': { x: 512, z: 512 },
}

export interface LandNow {
  /** 밝힌 구역의 곁종 */
  bells: readonly string[]
  sootStage: number
  banksOpen: Readonly<Record<string, boolean>>
  visited: readonly RegionId[]
}
export const landOf = (run: RunView, { world, player }: SimView): LandNow => ({
  ...{ bells: run.bells, sootStage: world.sootStage, banksOpen: world.banks },
  visited: visitedRegions(run.found, regionAt(player)),
})
/** 이 글이 같으면 땅을 다시 그리지 않아도 된다 */
export const landKey = ({ bells, sootStage, banksOpen, visited }: LandNow): string =>
  [bells.join(), sootStage, Object.values(banksOpen).map(Number).join(''), visited.length].join('|')

export interface LandPainter {
  /** 새로 드러난 것이 있으면 true */
  explore(trail: readonly number[]): boolean
  isShown: Fog['isShown']
  /** 바탕부터 드러남 가림까지. `ratio`는 캔버스 화소 ÷ CSS px이다 */
  paint(ink: CanvasRenderingContext2D, view: MapView, now: LandNow, ratio: number): void
}

export function createLandPainter(): LandPainter {
  const paths = createPaths()
  const fog = createFog()
  const mask = document.createElement('canvas')
  const layer = document.createElement('canvas')
  let isMasked = false
  let grain: HTMLCanvasElement | null = null

  const paintKnown = (ink: CanvasRenderingContext2D, now: LandNow, scale: number) => {
    /** 화면의 px을 월드의 길이로 */
    const px = scale
    ink.lineCap = 'butt'
    ink.lineJoin = 'round'
    ink.save()
    ink.clip(paths.valley)
    for (const { id, path } of paths.regions) {
      ink.fillStyle = REGION_FILL[id]
      ink.fill(path)
    }
    ink.save()
    // 안뜰의 원은 빼고 채운다
    const outside = new Path2D()
    outside.rect(0, 0, size, size)
    outside.addPath(paths.yard)
    ink.clip(outside, 'evenodd')
    ink.fillStyle = 'rgb(217 176 140 / 18%)'
    for (const { bell, fill } of paths.districts) {
      if (!now.bells.includes(bell)) continue
      for (const [x, z] of fill) ink.fillRect(x, z, CHUNK + 0.4, CHUNK + 0.4)
    }
    ink.restore()

    ink.strokeStyle = LINE
    ink.lineWidth = 2 * px
    for (const { path } of paths.regions) ink.stroke(path)
    ink.stroke(paths.yard)
    ink.restore()

    // 길. 겹줄은 굵은 선을 긋고 속을 비워 만든다. 좁은 길부터 그려 갈림에서 큰길이 이어져 보인다
    const order = ['sidePath', 'outerRing', 'innerRing', 'runner'] as const
    const wide = Math.max(4 * px, 5)
    for (const kind of order) {
      const those = paths.roads.filter((road) => road.kind === kind)
      ink.strokeStyle = '#8f7850'
      ink.lineWidth = kind === 'sidePath' ? Math.max(1.6 * px, 2) : wide + 2 * px
      for (const { path } of those) ink.stroke(path)
      if (kind === 'sidePath') continue
      ink.strokeStyle = kind === 'runner' ? '#57534d' : GROUND
      ink.lineWidth = wide - 0.6 * px
      for (const { path } of those) ink.stroke(path)
    }

    ink.save()
    ink.setLineDash([2 * px, 5 * px])
    ink.lineCap = 'round'
    ink.lineWidth = 2 * px
    ink.strokeStyle = '#6f9e92'
    for (const path of paths.winds) ink.stroke(path)
    ink.restore()

    for (const { id, clearsAt, path } of paths.banks) {
      if (now.banksOpen[id]) continue
      ink.fillStyle = 'rgb(58 64 76 / 85%)'
      ink.fill(path)
      ink.save()
      ink.clip(path)
      ink.strokeStyle = '#8a857b'
      ink.lineWidth = px
      ink.stroke(paths.hatches[0])
      if (clearsAt < 2) ink.stroke(paths.hatches[1])
      ink.restore()
      if (clearsAt === 0) {
        ink.strokeStyle = '#8a857b'
        ink.lineWidth = 2 * px
        ink.stroke(path)
      }
    }

    ink.save()
    ink.setLineDash([6 * px, 5 * px])
    ink.strokeStyle = 'rgb(217 176 140 / 55%)'
    ink.lineWidth = px
    for (const { border } of paths.districts) ink.stroke(border)
    ink.restore()
  }

  return {
    explore(trail) {
      const changed = fog.update(trail)
      if (changed || !isMasked) paintFog(mask, fog)
      isMasked = true
      return changed
    },
    isShown: fog.isShown,
    paint(ink, view, now, ratio) {
      const { canvas } = ink
      const turn = worldTransform(view, ratio)
      ink.setTransform(1, 0, 0, 1, 0, 0)
      ink.fillStyle = GROUND
      ink.fillRect(0, 0, canvas.width, canvas.height)

      ink.setTransform(...turn)
      // 골짜기의 둘레. 바깥선을 넓은 것부터 긋고 안을 바탕으로 덮어 겹선만 남긴다
      ink.lineJoin = 'round'
      for (const [away, dark] of RIPPLES) {
        ink.strokeStyle = GROUND
        ink.lineWidth = 2 * (away + 1.4) * view.scale
        ink.stroke(paths.valley)
        ink.strokeStyle = `rgb(143 120 80 / ${dark}%)`
        ink.stroke(paths.valley)
        ink.strokeStyle = GROUND
        ink.lineWidth = 2 * away * view.scale
        ink.stroke(paths.valley)
      }
      ink.fillStyle = '#100e0c'
      ink.fill(paths.valley)
      ink.strokeStyle = 'rgb(143 120 80 / 60%)'
      ink.lineWidth = 1.4 * view.scale
      ink.stroke(paths.valley)
      // 가 본 지역은 안 간 데까지 옅은 윤곽이 보인다
      ink.save()
      ink.clip(paths.valley)
      ink.strokeStyle = 'rgb(143 116 73 / 11%)'
      ink.lineWidth = view.scale
      ink.stroke(paths.grid)
      for (const { id, path } of paths.regions) {
        if (!now.visited.includes(id)) continue
        ink.fillStyle = 'rgb(143 116 73 / 12%)'
        ink.fill(path)
        ink.strokeStyle = 'rgb(143 116 73 / 42%)'
        ink.lineWidth = 2 * view.scale
        ink.stroke(path)
      }
      ink.restore()

      if (layer.width !== canvas.width || layer.height !== canvas.height) {
        layer.width = canvas.width
        layer.height = canvas.height
      }
      const over = layer.getContext('2d')
      if (!over) return
      over.setTransform(1, 0, 0, 1, 0, 0)
      over.globalCompositeOperation = 'source-over'
      over.clearRect(0, 0, layer.width, layer.height)
      over.setTransform(...turn)
      paintKnown(over, now, view.scale)
      // 결은 땅에 붙어 함께 움직이고, 그려진 데에만 앉는다
      grain ??= createGrain()
      const pattern = over.createPattern(grain, 'repeat')
      if (pattern) {
        over.globalCompositeOperation = 'source-atop'
        over.fillStyle = pattern
        over.fillRect(0, 0, size, size)
      }
      over.globalCompositeOperation = 'destination-in'
      over.imageSmoothingEnabled = true
      over.drawImage(mask, 0, 0, size, size)
      ink.setTransform(1, 0, 0, 1, 0, 0)
      ink.drawImage(layer, 0, 0)
    },
  }
}

/** 두 점의 거리(m)와 화면에서의 방위 이름을 정할 각도(0이 위, 시계 방향) */
export function wayBetween(from: Readonly<Vec2>, to: Readonly<Vec2>) {
  const { x, y } = turnToScreen(to.x - from.x, to.z - from.z)
  return { far: Math.hypot(x, y), angle: Math.atan2(x, -y) }
}

/** 도면의 모서리에 적는 것. 오른쪽 위에 북쪽, 오른쪽 아래에 축척 자. 지도는 북동이 위라 바늘이 왼쪽 위로 기운다 */
export function drawBearings(
  ink: CanvasRenderingContext2D,
  { scale, width, height }: Pick<MapView, 'scale' | 'width' | 'height'>,
  north: string,
): void {
  const reach = 22
  ink.save()
  ink.textAlign = 'center'
  ink.textBaseline = 'middle'
  ink.lineJoin = 'round'
  ink.translate(width - 56, 54)
  ink.beginPath()
  ink.arc(0, 0, reach, 0, 2 * Math.PI)
  ink.fillStyle = 'rgb(11 10 9 / 72%)'
  ink.fill()
  ink.strokeStyle = LINE
  ink.lineWidth = 1.2
  ink.stroke()
  ink.rotate(-Math.PI / 4)
  ink.beginPath()
  for (let i = 0; i < 4; i++) {
    const turn = (i * Math.PI) / 2
    ink.moveTo(Math.sin(turn) * (reach - 5), -Math.cos(turn) * (reach - 5))
    ink.lineTo(Math.sin(turn) * reach, -Math.cos(turn) * reach)
  }
  ink.stroke()
  // 북쪽 반만 채운 바늘
  for (const [way, color] of [
    [-1, '#ebe2cf'],
    [1, '#57534d'],
  ] as const) {
    ink.beginPath()
    ink.moveTo(0, way * (reach - 7))
    ink.lineTo(5, 0)
    ink.lineTo(-5, 0)
    ink.closePath()
    ink.fillStyle = color
    ink.fill()
  }
  ink.translate(0, -reach - 11)
  ink.rotate(Math.PI / 4)
  ink.font = '14px "Gowun Batang", serif'
  ink.fillStyle = '#cdb78a'
  ink.fillText(north, 0, 0)
  ink.restore()

  const { far, long } = scaleBar(scale, 110)
  const [right, y] = [width - 28, height - 26]
  ink.save()
  ink.beginPath()
  ink.moveTo(right - long, y - 6)
  ink.lineTo(right - long, y)
  ink.lineTo(right, y)
  ink.lineTo(right, y - 6)
  ink.moveTo(right - long / 2, y - 4)
  ink.lineTo(right - long / 2, y)
  for (const [wide, color] of [
    [4, GROUND],
    [1.4, '#b59b6c'],
  ] as const) {
    ink.lineWidth = wide
    ink.strokeStyle = color
    ink.stroke()
  }
  ink.textAlign = 'right'
  ink.textBaseline = 'alphabetic'
  ink.font = '14px "Gowun Batang", serif'
  ink.lineWidth = 4
  ink.strokeStyle = GROUND
  ink.strokeText(`${far} m`, right, y - 11)
  ink.fillStyle = '#cdb78a'
  ink.fillText(`${far} m`, right, y - 11)
  ink.restore()
}
