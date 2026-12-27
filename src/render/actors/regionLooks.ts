// 지역이 바꾸는 겉모습(04의 10.7절): 비틀쇠의 색과 등의 조각, 개체마다의 크기, 새 적의 팔 색.
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import type { RegionId } from '../../shared/ids.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { ShapeId } from '../build/partMesh.ts'
import { FOE_PAINTS } from '../materials/palette.ts'
import type { Rgb } from '../post/toneMap.ts'

const times = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k]

/** 비틀쇠의 껍데기 색과, 등의 혹 대신 붙는 조각 */
export const SHAMBLER_REGIONS: Readonly<Record<RegionId, { shell: Rgb; hump: ShapeId }>> = {
  'region.pondVillage': { shell: [0.13, 0.095, 0.065], hump: 'regionWeed' },
  'region.charWood': { shell: [0.05, 0.042, 0.038], hump: 'regionStake' },
  'region.slagFlat': { shell: [0.11, 0.082, 0.07], hump: 'regionSlab' },
  'region.coldRidge': { shell: [0.24, 0.28, 0.32], hump: 'regionRime' },
  'region.greatFoundry': { shell: [0.12, 0.128, 0.138], hump: 'regionMold' },
  'region.sunkenStreet': { shell: [0.058, 0.074, 0.094], hump: 'regionCinder' },
}
/** 새 적의 팔과 주먹. 다리는 다른 적처럼 매질의 색이다 */
export const FOE_ARMS: Readonly<Record<string, Rgb>> = {
  'enemy.mudHopper': times(FOE_PAINTS.mud, 0.9),
  'enemy.gaffer': times(FOE_PAINTS.reed, 0.8),
  'enemy.charHound': times(FOE_PAINTS.char, 1.6),
  'enemy.logThrower': times(FOE_PAINTS.bark, 1.5),
  'enemy.slagCrab': FOE_PAINTS.crab,
  'enemy.spewer': times(FOE_PAINTS.copper, 0.8),
  'enemy.castGuard': FOE_PAINTS.cast,
  'enemy.sledger': times(FOE_PAINTS.blued, 1.2),
  'enemy.crucibleRat': times(FOE_PAINTS.char, 1.4),
  'enemy.lampBearer': FOE_PAINTS.coat,
  'enemy.sootSweep': times(FOE_PAINTS.char, 1.7),
  'boss.oldRinger': times(FOE_PAINTS.coat, 1.1),
}

function isInside(points: readonly Readonly<Vec2>[], x: number, z: number): boolean {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = [points[i], points[j]]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}
/** 골짜기의 (x, z)가 든 지역. 거리와 굴의 좌표로는 묻지 않는다. 원으로 정한 대주조당이 먼저다 */
export function regionAt(x: number, z: number): RegionId | null {
  const { regions } = VALLEY_LAYOUT
  for (let i = regions.length - 1; i >= 0; i--) {
    const { id, area } = regions[i]
    const isIn =
      'polygon' in area
        ? isInside(area.polygon, x, z)
        : Math.hypot(x - area.circle.x, z - area.circle.z) <= area.radius
    if (isIn) return id
  }
  return null
}

/** 비틀쇠의 크기 0.9~1.12. 칸과 세대로만 정해져 저장을 다시 열어도 흔들리지 않는다. 판정은 그대로다 */
export function shamblerSize(index: number, gen: number): number {
  const v = Math.sin(index * 127.1 + gen * 311.7) * 43758.5453
  return 0.9 + 0.22 * (v - Math.floor(v))
}
