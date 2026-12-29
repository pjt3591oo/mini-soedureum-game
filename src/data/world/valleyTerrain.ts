// 거푸골의 지형 함수. 지역마다의 땅은 저마다의 파일에 있고, 여기에는 대주조당의 바깥이 있다: 쐐기문 앞마당,
// 닫힌 고리인 안쪽 둘레길, 벌과 능선으로 나가는 길목.
import { clamp } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { runHeight } from './courtyardTerrain.ts'
import { bankHeight, FOREST_TERRAIN, westWay } from './forestTerrain.ts'
import { FAR, leanToCamera } from './landStrips.ts'
import { pitLand, pitShare, pitSink, pitWall } from './outerTerrain.ts'
import { depthInConvex, type GroundNoise, POND_TERRAIN } from './pondTerrain.ts'
import { cliffHeight, RIDGE_TERRAIN, ridgeFloor, ridgeLand } from './ridgeTerrain.ts'
import { SLAG_TERRAIN, slagLand, slagMound } from './slagTerrain.ts'

/** 안뜰 담장의 반경(02의 2.7절) */
export const FOUNDRY_CENTER: Readonly<Vec2> = { x: 512, z: 512 }
export const WALL_RADIUS = 100

/**
 * 못골의 출구에서 쐐기문 앞마당까지. 서쪽으로는 `westWay`가 숯막 숲으로, 동쪽과 북쪽으로는 `ringWay`가 벌과
 * 능선으로 이어진다. 셋이 모여 닫힌 고리가 된다. 둘레는 무너져 내린 찌끼 둔덕이 막는다
 */
const APPROACH: readonly Vec2[] = [
  { x: 482, z: 596 },
  { x: 542, z: 596 },
  { x: 548, z: 628 },
  { x: 544, z: 650 },
  { x: 536, z: 682 },
  { x: 524, z: 715 },
  { x: 500, z: 715 },
  { x: 488, z: 682 },
  { x: 480, z: 650 },
  { x: 476, z: 628 },
]

/** 앞마당의 동서. 이 사이의 남쪽은 경사만으로 막히고 나머지는 둘레길이다 */
const FORECOURT = { west: 474, east: 556, north: 590 }
/** 둘레길의 걷는 땅은 담장에서 여기까지다(m) */
const RING_EDGE = 138
const FLOOR = 0.4
/**
 * 둔덕의 경사와 높이(m). 보행 한계 0.6보다 훨씬 가팔라 지역이 섞이는 폭 안에서도 막힌다.
 * 서쪽 둔덕은 화면 아래쪽이라 낮다. 높으면 그 앞에 선 사람을 가린다
 */
const MOUND = { slope: 1.6, east: 4.5, west: 2.4 }
/** 이 각도부터 서쪽 둔덕이 북쪽의 높이로 오른다(도, 동쪽이 0이고 시계 방향). 숲의 경계는 225도에서 끝난다 */
const NORTH_WEST = { from: 229, to: 250 }

/** 앞마당의 동쪽에서 북쪽을 돌아 숲 어귀까지의 고리. `westWay`가 맡은 토막은 밖이다 */
function ringWay(x: number, z: number, noise: GroundNoise): number {
  const away = Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z)
  const edge = RING_EDGE + 1.5 * noise(x / 13, z / 13) - away
  return Math.min(edge, Math.max(x - 530, 500 - z))
}

/** 벌로 나가는 길목과 능선으로 오르는 길목. 이 상자의 밖에서는 재지 않는다 */
const inSlagPass = (x: number, z: number) => x > 610 && z > 440 && z < 590
const inRidgePass = (x: number, z: number) => z < 420 && x > 440 && x < 600

/** 둘레길 굴과 그 샛길 */
const inNearPit = (x: number, z: number) => x < 408 && z > 556 && z < 636

/** 대주조당 바깥 띠에서 걷는 땅의 가장자리까지. 안쪽이 양수다 */
function outerLand(x: number, z: number, noise: GroundNoise): number {
  const yard = WALL_RADIUS + 1 - Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z)
  let land = Math.max(yard, depthInConvex(x, z, APPROACH), westWay(x, z), ringWay(x, z, noise))
  if (inNearPit(x, z)) land = Math.max(land, pitLand(x, z))
  if (inSlagPass(x, z)) land = Math.max(land, slagLand(x, z, noise))
  if (inRidgePass(x, z)) land = Math.max(land, ridgeLand(x, z, noise))
  return land
}

/** 둔덕의 높이. 앞마당과 서쪽은 숲과 못골이 이미 섞어 온 값 그대로다 */
function moundTop(x: number, z: number): number {
  if (x >= FOUNDRY_CENTER.x) return MOUND.east
  const degrees = Math.atan2(z - FOUNDRY_CENTER.z, x - FOUNDRY_CENTER.x) * (180 / Math.PI)
  const turn = degrees > 0 ? degrees : degrees + 360
  const t = clamp((turn - NORTH_WEST.from) / (NORTH_WEST.to - NORTH_WEST.from), 0, 1)
  return MOUND.west + (MOUND.east - MOUND.west) * t
}

export const VALLEY_TERRAINS = {
  pond: POND_TERRAIN,
  approach: {
    height(x: number, z: number, noise: GroundNoise): number {
      const land = outerLand(x, z, noise)
      const floor = FLOOR + 0.04 * noise(x / 19, z / 19)
      // 안뜰의 판석 위로 굳은 쇳물 줄기가 솟는다
      if (Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z) < WALL_RADIUS - 3) {
        return floor + slagMound(x, z) + runHeight(x, z)
      }
      const pit = inNearPit(x, z) ? pitShare(x, z) : 0
      const isRidge = inRidgePass(x, z) && z < 380
      const base = isRidge
        ? ridgeFloor(x, z, noise)
        : floor * (1 - (pit && pitSink(x, z))) + slagMound(x, z)
      if (land >= 0) return base
      const top = moundTop(x, z) + 0.4 * noise(x / 9, z / 9)
      if (-land >= FAR - 2) return isRidge ? cliffHeight(base, -land, 0, base + top) : base + top
      const lean =
        x > FORECOURT.east || z < FOUNDRY_CENTER.z || pit > 0
          ? leanToCamera(x, z, land, (px, pz) => outerLand(px, pz, noise))
          : 0
      if (isRidge) return cliffHeight(base, -land, lean, base + top)
      const bank = lean > 0 ? bankHeight(-land, lean, top) : Math.min(-land * MOUND.slope, top)
      return base + bank + (pitWall(-land, lean) - bank) * pit
    },
    /** 둘레길 가의 둔덕은 길을 고르느라 완만해진 곳이 있다. 앞마당은 경사만으로 막힌다 */
    blocks(x: number, z: number, noise: GroundNoise): boolean {
      if (x >= FORECOURT.west && x <= FORECOURT.east && z >= FORECOURT.north) return false
      return outerLand(x, z, noise) <= 0
    },
  },
  charWood: FOREST_TERRAIN,
  slagFlat: SLAG_TERRAIN,
  coldRidge: RIDGE_TERRAIN,
}
