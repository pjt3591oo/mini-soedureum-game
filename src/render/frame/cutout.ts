// 컷아웃의 구멍 다섯(05의 11.8절). 0은 플레이어의 가슴, 나머지는 먼저 판정되는 예고 넷이다.
import { type PerspectiveCamera, Vector3, type Vector4 } from 'three'
import type { HazardView } from '../../sim/view.ts'
import { CUTOUTS, NO_CUTOUT } from './uniforms.ts'

const CHEST = 1.2

type Spot = [x: number, z: number]

/** 도형의 가운데. 부채꼴은 무게중심이다 */
export function hazardCenter({ shape, x, z, facing }: HazardView, out: Spot): void {
  let along = 0
  if (shape?.kind === 'lane') along = shape.length / 2
  if (shape?.kind === 'sector') {
    const half = (shape.degrees * Math.PI) / 360
    along = ((2 / 3) * shape.radius * Math.sin(half)) / half
  }
  out[0] = x + along * Math.cos(facing)
  out[1] = z + along * Math.sin(facing)
}

const ticksLeft = ({ total, elapsed }: HazardView) => total - elapsed

/** 먼저 판정되는 차례로 `out`에 순번을 채우고 채운 수를 돌려준다 */
export function soonest(hazards: readonly HazardView[], out: Int32Array): number {
  let count = 0
  for (let i = 0; i < hazards.length; i++) {
    const hazard = hazards[i]
    if (!hazard.alive || !hazard.ground || !hazard.shape) continue
    const left = ticksLeft(hazard)
    let at = count
    while (at > 0 && ticksLeft(hazards[out[at - 1]]) > left) at -= 1
    if (at >= out.length) continue
    count = Math.min(count + 1, out.length)
    out.copyWithin(at + 1, at, count - 1)
    out[at] = i
  }
  return count
}

const point = new Vector3()
const spot: Spot = [0, 0]
const picked = new Int32Array(CUTOUTS - 1)

function writeHole(
  hole: Vector4,
  camera: PerspectiveCamera,
  output: Vector4,
  x: number,
  y: number,
  z: number,
  ground: number,
): void {
  point.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
  const depth = -point.z
  point.applyMatrix4(camera.projectionMatrix)
  // gl_FragCoord처럼 아래에서 위로 센다
  hole.set((point.x * 0.5 + 0.5) * output.x, (point.y * 0.5 + 0.5) * output.y, depth, ground)
}

export function writeCutouts(
  holes: readonly Vector4[],
  camera: PerspectiveCamera,
  output: Vector4,
  player: Readonly<{ x: number; y: number; z: number }>,
  hazards: readonly HazardView[],
  heightAt: (x: number, z: number) => number,
): void {
  writeHole(holes[0], camera, output, player.x, player.y + CHEST, player.z, player.y)
  const count = soonest(hazards, picked)
  for (let i = 1; i < holes.length; i++) {
    if (i > count) {
      holes[i].set(NO_CUTOUT[0], NO_CUTOUT[1], NO_CUTOUT[2], NO_CUTOUT[3])
      continue
    }
    hazardCenter(hazards[picked[i - 1]], spot)
    const ground = heightAt(spot[0], spot[1])
    writeHole(holes[i], camera, output, spot[0], ground, spot[1], ground)
  }
}
