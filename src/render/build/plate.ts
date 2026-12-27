// 지면 표식을 그리는 0.5 m 격자 판(05의 13.1절). 월드 축에 맞춰 0.5 m 눈금에 붙이고 돌리지 않는다.
export const PLATE_STEP = 0.5
export const PLATE_SIZES = [4, 8, 16, 32] as const
/** 도형의 경계 상자에 더하는 여유(m) */
const MARGIN = 0.5

export interface PlateMesh {
  /** 판의 모서리에서 잰 xz. y는 셰이더가 지형에서 읽는다 */
  position: Float32Array
  index: Uint16Array
}

export function buildPlateMesh(size: number): PlateMesh {
  const cells = size / PLATE_STEP
  const verts = cells + 1
  const position = new Float32Array(verts * verts * 3)
  const index = new Uint16Array(cells * cells * 6)
  for (let j = 0; j < verts; j++) {
    for (let i = 0; i < verts; i++) {
      position[(j * verts + i) * 3] = i * PLATE_STEP
      position[(j * verts + i) * 3 + 2] = j * PLATE_STEP
    }
  }
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const a = j * verts + i
      const c = a + verts
      // 지형과 같은 대각선으로 가른다
      index.set([a, c, c + 1, a, c + 1, a + 1], (j * cells + i) * 6)
    }
  }
  return { position, index }
}

export interface PlateSpot {
  /** `PLATE_SIZES`의 순번 */
  size: number
  x: number
  z: number
}

/** 경계 상자를 담는 가장 작은 판과 서북 모서리. 32 m를 넘으면 가장 큰 판을 가운데에 둔다 */
export function placePlate(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  out: PlateSpot,
): void {
  const snap = (at: number) => Math.floor(at / PLATE_STEP) * PLATE_STEP
  out.x = snap(minX - MARGIN)
  out.z = snap(minZ - MARGIN)
  const need = Math.max(maxX + MARGIN - out.x, maxZ + MARGIN - out.z)
  out.size = PLATE_SIZES.findIndex((each) => each >= need)
  if (out.size >= 0) return
  out.size = PLATE_SIZES.length - 1
  out.x = snap((minX + maxX) / 2 - PLATE_SIZES[out.size] / 2)
  out.z = snap((minZ + maxZ) / 2 - PLATE_SIZES[out.size] / 2)
}

/** 경계 상자를 덮는 판들. 가장 큰 판에 담기지 않으면 32 m 판을 겹치지 않게 잇는다 */
export function tilePlates(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  out: PlateSpot[],
): void {
  out.length = 0
  const largest = PLATE_SIZES.length - 1
  const step = PLATE_SIZES[largest]
  const fromX = Math.floor((minX - MARGIN) / PLATE_STEP) * PLATE_STEP
  const fromZ = Math.floor((minZ - MARGIN) / PLATE_STEP) * PLATE_STEP
  if (Math.max(maxX + MARGIN - fromX, maxZ + MARGIN - fromZ) <= step) {
    const spot: PlateSpot = { size: 0, x: 0, z: 0 }
    placePlate(minX, minZ, maxX, maxZ, spot)
    out.push(spot)
    return
  }
  for (let z = fromZ; z < maxZ + MARGIN; z += step) {
    for (let x = fromX; x < maxX + MARGIN; x += step) out.push({ size: largest, x, z })
  }
}
