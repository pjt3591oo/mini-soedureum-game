// 윗동네의 집과 담. 걷는 땅의 변을 따라 막힌 쪽에 세운다. 카메라가 남서에서 북동을 보므로 높은 집은 화면 위쪽(북과 동)의
// 변에만 서고, 아래쪽 변에는 낮은 지붕과 굳은 턱만 놓는다. 자리는 시드로 정해 늘 같다.
import { hash } from '../../../shared/hash.ts'
import type { Vec2 } from '../../../shared/types.ts'
import type { Strip } from '../landStrips.ts'
import { moduleAt, type Structure } from '../structures.ts'
import {
  EXIT_GATE,
  LAMP_TOWN,
  riverDepth,
  SUNKEN_LOOKS,
  type SunkenLook,
  sunkenLand,
} from './sunkenStreetTerrain.ts'

type Kind = Parameters<typeof moduleAt>[0]
/** 변의 한 자리. (nx, nz)는 걷는 땅에서 밖으로 나가는 쪽이다 */
interface Spot extends Vec2 {
  nx: number
  nz: number
  look: SunkenLook
}

const cm = (value: number) => Math.round(value * 100) / 100
const chance = (x: number, z: number, salt: number) =>
  (hash('sunkenHouse', Math.round(x * 4), Math.round(z * 4), salt) % 4096) / 4096

/** 선분의 양옆과 양 끝의 반원을 `gap` m마다 짚는다. 다른 바닥에 덮인 자리는 버린다 */
function rimOf({ from, to, half }: Strip, look: SunkenLook, gap: number): Spot[] {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.sqrt(dx * dx + dz * dz)
  const spots: Spot[] = []
  const add = (x: number, z: number, nx: number, nz: number) => {
    const spot = { x: x + nx * half, z: z + nz * half, nx, nz, look }
    if (Math.abs(sunkenLand(spot.x, spot.z)) < 0.05) spots.push(spot)
  }
  const turn = long === 0 ? 0 : Math.atan2(dz, dx)
  if (long > 0) {
    const [ux, uz] = [dx / long, dz / long]
    const count = Math.max(Math.round(long / gap), 1)
    for (const side of [-1, 1])
      for (let i = 0; i < count; i++) {
        const along = ((i + 0.5) * long) / count
        add(from[0] + ux * along, from[1] + uz * along, -uz * side, ux * side)
      }
  }
  const arcs = Math.max(Math.round((Math.PI * half) / gap), 3)
  for (const [end, base] of [
    [to, turn - Math.PI / 2],
    [from, turn + Math.PI / 2],
  ] as const)
    for (let i = 0; i < arcs; i++) {
      const angle = base + ((i + 0.5) * Math.PI) / arcs
      add(end[0], end[1], Math.cos(angle), Math.sin(angle))
    }
  return spots
}

const placed: Structure[] = []
/** 놓인 것의 바닥을 덮는 원들. 새것이 겹치는지 본다 */
const taken: { x: number; z: number; radius: number }[] = []
const GRID = 16
const near = new Map<number, number[]>()
const keyOf = (x: number, z: number) => Math.floor(z / GRID) * 128 + Math.floor(x / GRID)

/** 폭을 따라 늘어선 원으로 네모를 어림한다 */
function discsOf({ x, z, facing, width, depth }: Structure) {
  const radius = depth / 2
  const count = Math.max(Math.ceil(width / depth), 1)
  const step = count === 1 ? 0 : (width - depth) / (count - 1)
  return Array.from({ length: count }, (_, i) => {
    const along = count === 1 ? 0 : i * step - (width - depth) / 2
    return { x: x + along * Math.cos(facing), z: z + along * Math.sin(facing), radius }
  })
}
function isFree(discs: ReturnType<typeof discsOf>, apart: number): boolean {
  return discs.every(({ x, z, radius }) => {
    for (const dj of [-1, 0, 1])
      for (const di of [-1, 0, 1])
        for (const index of near.get(keyOf(x + di * GRID, z + dj * GRID)) ?? []) {
          const each = taken[index]
          if (Math.hypot(each.x - x, each.z - z) < each.radius + radius + apart) return false
        }
    return true
  })
}

/** 앞면이 길을 보게 변에 세운다. 걷는 땅을 침범하거나 다른 것과 겹치면 거짓이다 */
function stand(
  spot: Spot,
  kind: Kind,
  given: { state?: string; back?: number; tilt?: number; apart?: number; deep?: number } = {},
): boolean {
  const { state, back = 0, tilt = 0, apart = -0.15, deep = 0.35 } = given
  const module = moduleAt(kind, spot, 0)
  const out = module.depth / 2 + back
  const each: Structure = {
    ...module,
    x: cm(spot.x + spot.nx * out),
    z: cm(spot.z + spot.nz * out),
    facing: Math.atan2(-spot.nz, -spot.nx) - Math.PI / 2 + tilt,
    ...(state && { state }),
  }
  const [c, s] = [Math.cos(each.facing), Math.sin(each.facing)]
  for (const u of [-0.5, -0.25, 0, 0.25, 0.5])
    for (const v of [-0.5, 0.5]) {
      const [along, across] = [u * each.width, v * each.depth]
      const land = sunkenLand(each.x + along * c - across * s, each.z + along * s + across * c)
      // 곧은 변에 붙은 앞면은 조금 걸쳐도 된다. 뒤는 반드시 막힌 땅이다
      if (land > (v > 0 ? deep : -0.5)) return false
    }
  const discs = discsOf(each)
  if (!isFree(discs, apart)) return false
  for (const disc of discs) {
    const key = keyOf(disc.x, disc.z)
    near.set(key, [...(near.get(key) ?? []), taken.length])
    taken.push(disc)
  }
  placed.push(each)
  return true
}

/** 화면 위쪽(북동)을 향한 정도 −1~1 */
const upOf = ({ nx, nz }: Spot) => (nx - nz) * Math.SQRT1_2
/** `away` m 너머가 강인가 */
const overRiver = ({ x, z, nx, nz }: Spot) => riverDepth(x + nx * 5, z + nz * 5) > 1
/** 뒤로 북동쪽 가까이에 다른 길이 있어 높은 집이 그 길을 가리는가 */
const covers = ({ x, z, nx, nz }: Spot) =>
  [3, 5, 7].some((away) => {
    const [px, pz] = [x + nx * 1.5 + away * Math.SQRT1_2, z + nz * 1.5 - away * Math.SQRT1_2]
    return sunkenLand(px, pz) > 0
  })

const HOUSES = ['dark', 'drowned', 'shut', 'drowned', 'lit', 'dark'] as const
const SHOPS = ['baker', 'cooper', 'smith', 'founder'] as const
const pick = <T>(rows: readonly T[], at: number): T => rows[Math.floor(at * rows.length)]
/** 가라앉으며 기운 각도(라디안) */
const LEAN = 0.13

/** 변의 한 자리에 큰 것 하나를 세워 본다 */
function build(spot: Spot): void {
  const { x, z, look } = spot
  if (Math.hypot(x - EXIT_GATE.x, z - EXIT_GATE.z) < 8) return
  const up = upOf(spot)
  const [a, b] = [chance(x, z, 1), chance(x, z, 2)]
  const tilt = LEAN * (chance(x, z, 3) - 0.5) * (look === 'alley' ? 2 : 1)
  if (look === 'bridge' || overRiver(spot)) {
    stand(spot, a < 0.6 ? 'railing' : 'flowCurb', { back: 0.1 })
    return
  }
  if (up > 0.2 && !covers(spot)) {
    if (look === 'dike') {
      if (a < 0.5) stand(spot, pick(['brokenWallEnd', 'plainWall', 'gableRubble'], b), { tilt })
      else stand(spot, 'houseFront', { state: 'drowned', tilt })
      return
    }
    if (look === 'canal') {
      if (a < 0.45) stand(spot, 'plainWall')
      else stand(spot, 'houseFront', { state: pick(['drowned', 'dark'], b) })
      return
    }
    if (look === 'hill' && a < 0.5) {
      stand(spot, pick(['lancetWall', 'brokenWallEnd', 'lancetWall', 'plainWall'], b), { tilt })
      return
    }
    if (look === 'town' && Math.hypot(x - LAMP_TOWN.x, z - LAMP_TOWN.z) < 33) return
    if ((look === 'market' && a < 0.6) || (look === 'alley' && a < 0.14)) {
      if (stand(spot, 'shopFront', { state: pick(SHOPS, b), tilt })) return
    }
    stand(spot, 'houseFront', { state: pick(HOUSES, b), tilt })
    return
  }
  if (up > 0.2) {
    stand(spot, a < 0.5 ? 'brokenWallEnd' : 'gableRubble', { tilt })
    return
  }
  if (a < 0.3 && stand(spot, 'coldFlow', { state: b < 0.4 ? 'warm' : 'still', tilt })) return
  if (stand(spot, 'houseRoof', { state: b < 0.5 ? 'slate' : 'caved', tilt })) return
  stand(spot, 'flowCurb', { tilt })
}

/** 큰 것 사이의 틈을 메운다 */
function fill(spot: Spot): void {
  const { x, z, look } = spot
  if (Math.hypot(x - EXIT_GATE.x, z - EXIT_GATE.z) < 6.5) return
  if (look === 'bridge' || overRiver(spot)) return
  const up = upOf(spot)
  const a = chance(x, z, 5)
  if (up > 0.2 && look !== 'town' && !covers(spot)) {
    if (a < 0.4) stand(spot, 'flowPillar', { state: a < 0.1 ? 'warm' : 'still', apart: -0.3 })
    else if (a < 0.7) stand(spot, 'brokenWallEnd', { apart: -0.05 })
    return
  }
  if (a < 0.7) stand(spot, 'flowCurb', { apart: -0.1 })
}

/** 앞줄 너머로 쇳물 위에 남은 지붕과 첨탑과 굴뚝. 도시가 뒤로 이어져 보인다 */
function skyline(spot: Spot): void {
  const { x, z, nx, nz, look } = spot
  if (look === 'bridge' || upOf(spot) < 0.35) return
  const back = 5 + 5 * chance(x, z, 6)
  const [px, pz] = [x + nx * back, z + nz * back]
  // 지붕의 북동쪽에 길이 있으면 그 길을 가린다
  const hides = [4, 7, 10].some(
    (away) => sunkenLand(px + away * Math.SQRT1_2, pz - away * Math.SQRT1_2) > 0,
  )
  if (hides || sunkenLand(px, pz) > -4 || riverDepth(px, pz) > -3) return
  const a = chance(x, z, 7)
  const tilt = 0.5 * (chance(x, z, 8) - 0.5)
  if (a < 0.5) stand(spot, 'houseRoof', { state: a < 0.25 ? 'slate' : 'caved', back, tilt })
  else if (a < 0.62) stand(spot, 'spireTip', { back })
  else if (a < 0.7) stand(spot, 'chimney', { back })
}

/** 거리 등. 화면 위쪽 변의 안쪽에 선다 */
const LAMP = { gap: 17, in: 1.1 }
function lamps(rims: readonly Spot[]): Structure[] {
  const found: Structure[] = []
  for (const spot of rims) {
    const { x, z, nx, nz, look } = spot
    if (look === 'bridge' || look === 'town' || upOf(spot) < 0.3) continue
    const at = { x: cm(x - nx * LAMP.in), z: cm(z - nz * LAMP.in) }
    if (Math.hypot(at.x - EXIT_GATE.x, at.z - EXIT_GATE.z) < 9) continue
    if (found.some((each) => Math.hypot(each.x - at.x, each.z - at.z) < LAMP.gap)) continue
    const often = look === 'canal' || look === 'dike' ? 0.35 : 0.7
    const state = chance(at.x, at.z, 9) < often ? 'lit' : 'out'
    found.push({ ...moduleAt('streetLamp', at, 0), state })
  }
  return found
}

const rims = (gap: number) =>
  SUNKEN_LOOKS.flatMap(([look, strips]) => strips.flatMap((each) => rimOf(each, look, gap)))

/** 이미 선 것(지점의 건물, 문)을 피해 도시의 집을 모두 세운다. 한 번만 부른다 */
export function sunkenHouses(built: readonly Structure[]): Structure[] {
  for (const each of built)
    for (const disc of discsOf(each)) {
      const key = keyOf(disc.x, disc.z)
      near.set(key, [...(near.get(key) ?? []), taken.length])
      taken.push(disc)
    }
  for (const spot of rims(6.1)) build(spot)
  const fine = rims(1.5)
  for (const spot of fine) fill(spot)
  for (const spot of rims(5)) skyline(spot)
  const posts = lamps(fine).filter((each) => isFree(discsOf(each), 1.2))
  return [...placed, ...posts]
}
