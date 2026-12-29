// 지역이 바꾸는 겉모습(04의 10.7절): 비틀쇠의 색과 등의 조각, 네 종의 색과 덧붙은 조각, 개체마다의 크기, 새 적의 팔 색.
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import type { RegionId } from '../../shared/ids.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { ShapeId } from '../build/partMesh.ts'
import { FOE_PAINTS } from '../materials/palette.ts'
import type { Rgb } from '../post/toneMap.ts'
import { type RigPart, turned } from './rigs/visual.ts'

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
/** 튐쇠, 바늘쇠, 뚜껑지기, 부싯돌이의 몸에 엉긴 것. 껍데기의 색은 비틀쇠와 같은 표를 쓴다 */
export const REGION_PIECES: Readonly<Record<RegionId, ShapeId>> = {
  'region.pondVillage': 'localMoss',
  'region.charWood': 'localChar',
  'region.slagFlat': 'localRust',
  'region.coldRidge': 'localRime',
  'region.greatFoundry': 'localMold',
  'region.sunkenStreet': 'localSoot',
}
interface Wear {
  /** 이 파트를 뺀다. 파트의 수를 04의 10.3절 안에 둔다 */
  drops?: (part: RigPart) => boolean
  /** 조각이 붙는 자리. 등뼈가 누운 몸은 조각의 위축을 등으로 돌린다 */
  at: readonly Omit<RigPart, 'shape' | 'tint' | 'isUpper'>[]
}
const sized = (k: number) => [k, k, k] as const
/** 지역의 옷을 입는 네 종. 뚜껑, 침 다발, 불씨 주머니처럼 예고를 읽는 것에는 붙이지 않는다 */
export const REGION_WEARS: Readonly<Record<string, Wear>> = {
  'enemy.lidbearer': {
    at: [
      { bone: 'chest', at: [-0.05, 0.44, 0.31], basis: turned(0, -0.3, 0.45), scale: sized(0.95) },
      { bone: 'chest', at: [-0.25, 0.22, -0.06], basis: turned(0, -1.1), scale: sized(1.15) },
    ],
  },
  'enemy.lunger': {
    // 등의 셋 가운데 엉덩이의 것만 남긴다. 벌이 달라도 자리로 고른다
    drops: ({ bone, at }) => at !== undefined && (bone === 'spine' || bone === 'chest'),
    at: [
      { bone: 'spine', at: [-0.17, 0.08, 0.02], basis: turned(0, -Math.PI / 2), scale: sized(1.1) },
      { bone: 'chest', at: [-0.2, 0.2, 0], basis: turned(0, -Math.PI / 2), scale: sized(0.85) },
    ],
  },
  'enemy.needler': {
    drops: ({ shape }) => shape === 'needlerCollar',
    at: [
      {
        bone: 'chest',
        at: [-0.03, 0.34, -0.15],
        basis: turned(0, -0.35, -0.55),
        scale: sized(1.05),
      },
    ],
  },
  'enemy.sparker': {
    at: [
      { bone: 'chest', at: [0.1, 0.17, 0], basis: turned(0, 0.75), scale: sized(0.7) },
      { bone: 'chest', at: [0.0, 0.05, -0.15], basis: turned(0, 0, -1), scale: sized(0.45) },
    ],
  },
}
/** 태어난 곳의 겉모습을 지니는 적인가 */
export const isRegional = (id: string): boolean => id === 'enemy.shambler' || id in REGION_WEARS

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
  'enemy.mireLurker': times(FOE_PAINTS.mud, 1.25),
  'enemy.icicleBack': times(FOE_PAINTS.hoar, 0.9),
  'enemy.crucibleRat': times(FOE_PAINTS.char, 1.4),
  'enemy.lampBearer': FOE_PAINTS.coat,
  'enemy.sootSweep': times(FOE_PAINTS.char, 1.7),
  'enemy.netCaster': times(FOE_PAINTS.coat, 1.2),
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

/** 칸과 세대로만 정해지는 난수 0~1. 저장을 다시 열어도 같다 */
function lot(index: number, gen: number, a: number, b: number): number {
  const v = Math.sin(index * a + gen * b) * 43758.5453
  return v - Math.floor(v)
}
/** 비틀쇠의 크기 0.9~1.12. 판정은 그대로다 */
export const shamblerSize = (index: number, gen: number): number =>
  0.9 + 0.22 * lot(index, gen, 127.1, 311.7)
/** 떼로 나오는 나머지 셋의 크기 0.94~1.06 */
const VARIED: ReadonlySet<string> = new Set(['enemy.lidbearer', 'enemy.lunger', 'enemy.needler'])
export const foeSize = (id: string, index: number, gen: number): number =>
  id === 'enemy.shambler'
    ? shamblerSize(index, gen)
    : VARIED.has(id)
      ? 0.94 + 0.12 * lot(index, gen, 127.1, 311.7)
      : 1
/** 세 모습 가운데 몇 번째인가. 크기와 다른 난수를 써 큰 것만 한 모습이 되지 않는다 */
export const lookOf = (index: number, gen: number): number =>
  Math.floor(3 * lot(index, gen, 269.5, 183.3))
