// 문틀의 구멍을 지나는 달빛 줄기(05의 13.7절). 달은 북서쪽, 고도 45°라 1 m 나아갈 때 1 m 내린다.
import { DOORWAY, lancetHeight } from './ruinMesh.ts'

/** 구멍을 폭 방향으로 나눈 장수. 겹쳐 더해 두께를 만든다 */
export const SHEETS = 14
const MOON = Math.SQRT1_2

export interface ShaftSpot {
  x: number
  z: number
  /** 폭이 뻗는 방향(라디안) */
  facing: number
  /** 문틀이 선 땅의 높이(m) */
  ground: number
}

export interface ShaftMesh {
  /** 월드 좌표 */
  position: Float32Array
  /** 폭 0~1, 구멍 위끝까지 남은 거리, 나아간 거리 */
  beam: Float32Array
  /** 문틀이 선 땅에서 잰 높이 */
  height: Float32Array
}

/** 줄마다 (구멍 아래, 구멍 위, 빛이 땅에 닿는 끝)의 삼각형 하나 */
export function buildShafts(spots: readonly ShaftSpot[]): ShaftMesh {
  const position: number[] = []
  const beam: number[] = []
  const heights: number[] = []
  for (const { x, z, facing, ground } of spots) {
    for (let i = 0; i < SHEETS; i++) {
      const t = (i + 0.5) / SHEETS
      const across = (2 * t - 1) * DOORWAY.half
      const height = lancetHeight(DOORWAY, across)
      const footX = x + across * Math.cos(facing)
      const footZ = z + across * Math.sin(facing)
      position.push(footX, ground, footZ, footX, ground + height, footZ)
      position.push(footX + MOON * height, ground, footZ + MOON * height)
      heights.push(0, height, 0)
      beam.push(t, height, 0, t, 0, 0, t, 0, height)
    }
  }
  return {
    position: new Float32Array(position),
    beam: new Float32Array(beam),
    height: new Float32Array(heights),
  }
}
