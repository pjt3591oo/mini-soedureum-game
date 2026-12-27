// 땅이 막은 자리의 경계(06의 10.1절). 물, 절벽, 급경사, 담장 띠, 산비탈이 모두 이 선 하나다.
// 막힌 칸은 1 m 눈금이라 그대로 벽으로 쓰면 비스듬한 물가가 계단이 되고, 몸이 단마다 걸린다.
// 그래서 막힘을 0~255의 값으로 번지게 한 뒤, 칸의 가운데 넷을 잇는 사각형마다 가운데 값의 선을 그어 벽으로 쓴다.
// 번져도 막힌 칸은 늘 가운데 값보다 크고 걷는 칸은 작다. 그래서 선은 두 칸의 가운데 사이만 지나고,
// 격자에서 막힌 길이 열리거나 열린 길이 막히지 않는다.
import type { Vec2 } from '../../shared/types.ts'
import { GROUND } from './ground.ts'

/** 땅의 경계에 닿는 몸의 반경(m). 누구나 같다. 한 칸 폭의 길에서 칸의 가운데는 경계에서 0.354 m 떨어져 있다 */
export const FOOT = 0.35

/** 경계의 값 */
const LEVEL = 127.5
/** 걷는 칸의 가장 큰 값과 막힌 칸의 가장 작은 값. 경계가 칸의 가운데에서 0.1 m 안으로 들지 않는다 */
const OPEN_MOST = 113
const SHUT_LEAST = 142
/** 번지게 하는 비중(합 64). 세 칸 밖까지 보므로 완만하게 비스듬한 경계의 단도 여러 칸에 나뉜다 */
const BLUR = [1, 6, 15, 20, 15, 6, 1]
const REACH = 3

export interface ShoreGrid {
  readonly size: number
  /** 칸의 가운데마다의 값. 128 이상이면 땅이 막은 칸이다 */
  readonly shore: Uint8Array
  /** 가장 가까운 막힘까지의 칸 수. 먼 자리를 빨리 거른다 */
  readonly clearance: Uint8Array
}

/** `clearance`는 구조물까지 넣어 잰 여유 거리다 */
export function buildShore(blocked: Uint8Array, clearance: Uint8Array, size: number): Uint8Array {
  const shore = new Uint8Array(blocked.length)
  // 격자 밖은 막힌 것으로 본다
  const across = new Uint16Array(blocked.length)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let sum = 0
      for (let k = -REACH; k <= REACH; k++) {
        const at = i + k
        if (at < 0 || at >= size || (blocked[j * size + at] & GROUND) !== 0) sum += BLUR[k + REACH]
      }
      across[j * size + i] = sum
    }
  }
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const cell = j * size + i
      let sum = 0
      for (let k = -REACH; k <= REACH; k++) {
        const at = j + k
        sum += BLUR[k + REACH] * (at < 0 || at >= size ? 64 : across[at * size + i])
      }
      const value = Math.round((sum * 255) / 4096)
      if ((blocked[cell] & GROUND) !== 0) shore[cell] = Math.max(value, SHUT_LEAST)
      else shore[cell] = isRoomy(blocked, clearance, size, i, j) ? Math.min(value, OPEN_MOST) : 0
    }
  }
  return shore
}

/**
 * 경계가 이 칸의 안쪽으로 들어와도 길이 좁아지지 않는가. 둘레 여덟 칸이 모두 빈 칸 하나가 이웃해 있고,
 * 이 칸과 이어진 칸이 모두 그 둘레에 들면 몸은 그리로 돌아간다. 아니면 값이 0이라 경계가 칸 밖에 머문다
 */
function isRoomy(
  blocked: Uint8Array,
  clearance: Uint8Array,
  size: number,
  i: number,
  j: number,
): boolean {
  if (clearance[j * size + i] !== 1) return clearance[j * size + i] > 1
  if (i < 2 || j < 2 || i >= size - 2 || j >= size - 2) return false
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      if (clearance[(j + dj) * size + i + di] < 2) continue
      const reaches = (ei: number, ej: number) =>
        blocked[(j + ej) * size + i + ei] !== 0 ||
        Math.max(Math.abs(ei - di), Math.abs(ej - dj)) < 2
      if (reaches(1, 0) && reaches(-1, 0) && reaches(0, 1) && reaches(0, -1)) return true
    }
  }
  return false
}

// ── 경계의 선 ──
// 사각형 (i, j)의 네 귀는 칸 (i, j), (i+1, j), (i, j+1), (i+1, j+1)의 가운데다.

const valueAt = ({ shore, size }: ShoreGrid, i: number, j: number): number =>
  i < 0 || j < 0 || i >= size || j >= size ? 255 : shore[j * size + i]

/** 값이 `from`과 `to`인 두 귀 사이에서 경계가 지나는 자리 */
const crossing = (from: number, to: number): number => (LEVEL - from) / (to - from)

/** (atX, atZ)에서 가장 가까운 경계. `scan`이 채운다. 모듈 변수에 소수를 적으면 적을 때마다 객체가 생겨 한데 모은다 */
const nearest = { atX: 0.5, atZ: 0.5, away: 0.5, x: 0.5, z: 0.5, outX: 0.5, outZ: 0.5 }

/** 선분 하나를 견준다. (openX, openZ)는 걸을 수 있는 쪽의 점이다 */
function weigh(ax: number, az: number, bx: number, bz: number, openX: number, openZ: number): void {
  const { atX, atZ } = nearest
  const dx = bx - ax
  const dz = bz - az
  const length2 = dx * dx + dz * dz
  const t = Math.min(Math.max(((atX - ax) * dx + (atZ - az) * dz) / length2, 0), 1)
  const x = ax + dx * t
  const z = az + dz * t
  const away = Math.sqrt((atX - x) ** 2 + (atZ - z) ** 2)
  if (away >= nearest.away) return
  const length = Math.sqrt(length2)
  const side = (openX - ax) * -dz + (openZ - az) * dx > 0 ? 1 : -1
  nearest.away = away
  nearest.x = x
  nearest.z = z
  nearest.outX = (-dz / length) * side
  nearest.outZ = (dx / length) * side
}

/** 사각형 하나의 경계를 모두 견준다. 마주 보는 두 귀만 막혔으면 막힌 쪽이 이어진 것으로 본다 */
function weighSquare(grid: ShoreGrid, i: number, j: number): void {
  const nw = valueAt(grid, i, j)
  const ne = valueAt(grid, i + 1, j)
  const sw = valueAt(grid, i, j + 1)
  const se = valueAt(grid, i + 1, j + 1)
  const shutNw = nw > LEVEL
  const shutNe = ne > LEVEL
  const shutSw = sw > LEVEL
  const shutSe = se > LEVEL
  const shut = Number(shutNw) + Number(shutNe) + Number(shutSw) + Number(shutSe)
  if (shut === 0 || shut === 4) return
  const x = i + 0.5
  const z = j + 0.5
  const north = x + crossing(nw, ne)
  const south = x + crossing(sw, se)
  const west = z + crossing(nw, sw)
  const east = z + crossing(ne, se)
  if (shut === 2 && shutNw === shutNe) {
    weigh(x, west, x + 1, east, x, shutNw ? z + 1 : z)
    return
  }
  if (shut === 2 && shutNw === shutSw) {
    weigh(north, z, south, z + 1, shutNw ? x + 1 : x, z)
    return
  }
  // 귀 하나만 다르면 그 귀를, 마주 보는 둘이면 걷는 귀 둘을 저마다 자른다. 사각형의 가운데는 늘 잘린 귀의 바깥이다
  const rest = shut !== 1
  const middleX = x + 0.5
  const middleZ = z + 0.5
  if (shutNw !== rest) weigh(north, z, x, west, rest ? x : middleX, rest ? z : middleZ)
  if (shutNe !== rest) weigh(north, z, x + 1, east, rest ? x + 1 : middleX, rest ? z : middleZ)
  if (shutSw !== rest) weigh(south, z + 1, x, west, rest ? x : middleX, rest ? z + 1 : middleZ)
  if (shutSe !== rest) {
    weigh(south, z + 1, x + 1, east, rest ? x + 1 : middleX, rest ? z + 1 : middleZ)
  }
}

/** (x, z)에서 `reach` 안의 가장 가까운 경계를 `nearest`에 적고 거리를 돌려준다. 없으면 `reach`다 */
function scan(grid: ShoreGrid, x: number, z: number, reach: number): number {
  nearest.atX = x
  nearest.atZ = z
  nearest.away = reach
  for (let j = Math.floor(z - reach - 0.5); j <= z + reach - 0.5; j++) {
    for (let i = Math.floor(x - reach - 0.5); i <= x + reach - 0.5; i++) weighSquare(grid, i, j)
  }
  return nearest.away
}

/** 경계의 막힌 쪽인가 */
function isShut(grid: ShoreGrid, x: number, z: number): boolean {
  const i = Math.floor(x - 0.5)
  const j = Math.floor(z - 0.5)
  const nw = valueAt(grid, i, j)
  const ne = valueAt(grid, i + 1, j)
  const sw = valueAt(grid, i, j + 1)
  const se = valueAt(grid, i + 1, j + 1)
  const shutNw = nw > LEVEL
  const shutNe = ne > LEVEL
  const shutSw = sw > LEVEL
  const shutSe = se > LEVEL
  const shut = Number(shutNw) + Number(shutNe) + Number(shutSw) + Number(shutSe)
  if (shut === 0 || shut === 4) return shut === 4
  const u = x - 0.5 - i
  const v = z - 0.5 - j
  const north = crossing(nw, ne)
  const south = crossing(sw, se)
  const west = crossing(nw, sw)
  const east = crossing(ne, se)
  if (shut === 2 && shutNw === shutNe) return v < west + (east - west) * u === shutNw
  if (shut === 2 && shutNw === shutSw) return u < north + (south - north) * v === shutNw
  const rest = shut !== 1
  if (shutNw !== rest && u / north + v / west < 1) return shutNw
  if (shutNe !== rest && (1 - u) / (1 - north) + v / east < 1) return shutNe
  if (shutSw !== rest && u / south + (1 - v) / (1 - west) < 1) return shutSw
  if (shutSe !== rest && (1 - u) / (1 - south) + (1 - v) / (1 - east) < 1) return shutSe
  return rest
}

const clearanceOf = ({ clearance, size }: ShoreGrid, x: number, z: number): number => {
  const i = Math.floor(x)
  const j = Math.floor(z)
  return i < 0 || j < 0 || i >= size || j >= size ? 0 : clearance[j * size + i]
}

/** 여유 거리가 이만큼인 칸 안의 어느 점에서나 경계까지의 거리는 이보다 크다 */
const leastGap = (clearance: number): number => clearance - 1.4

const PASSES = 4
/** 막힌 쪽에 든 몸이 나갈 경계를 찾는 거리(m) */
const SEARCH = 2.5

/** 경계에서 `FOOT`만큼 떼어 놓는다. 비스듬히 닿은 몸은 경계를 따라 미끄러진다. 옮겼으면 true다 */
export function pushFromShore(grid: ShoreGrid, body: Vec2): boolean {
  if (leastGap(clearanceOf(grid, body.x, body.z)) > FOOT) return false
  let moved = false
  for (let pass = 0; pass < PASSES; pass++) {
    const shut = isShut(grid, body.x, body.z)
    const reach = shut ? SEARCH : FOOT
    const away = scan(grid, body.x, body.z, reach)
    if (away >= reach - 1e-9) return moved
    const straight = shut || away < 1e-6
    const outX = straight ? nearest.outX : (body.x - nearest.x) / away
    const outZ = straight ? nearest.outZ : (body.z - nearest.z) / away
    body.x = nearest.x + outX * FOOT
    body.z = nearest.z + outZ * FOOT
    moved = true
  }
  return moved
}

/** 경계까지의 거리. 막힌 쪽이면 음수다. `SEARCH`보다 멀면 `SEARCH`다 */
export function shoreDistance(grid: ShoreGrid, x: number, z: number): number {
  if (leastGap(clearanceOf(grid, x, z)) >= SEARCH) return SEARCH
  return scan(grid, x, z, SEARCH) * (isShut(grid, x, z) ? -1 : 1)
}

/** 나란히 가는 길에서도 이만큼은 나아간다(m) */
const LEAST_STRIDE = 0.05

/** 반경 `radius`인 원이 (dx, dz)만큼 가는 동안 경계에 닿지 않는가 */
export function clearsShore(
  grid: ShoreGrid,
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
): boolean {
  const length = Math.hypot(dx, dz)
  for (let gone = 0; ; ) {
    const atX = x + (length > 0 ? (dx * gone) / length : 0)
    const atZ = z + (length > 0 ? (dz * gone) / length : 0)
    let gap = leastGap(clearanceOf(grid, atX, atZ)) - radius
    if (gap <= LEAST_STRIDE) {
      if (isShut(grid, atX, atZ)) return false
      gap = scan(grid, atX, atZ, radius + 1) - radius
      if (gap <= 1e-3) return false
    }
    if (gone >= length) return true
    gone = Math.min(gone + Math.max(gap, LEAST_STRIDE), length)
  }
}
