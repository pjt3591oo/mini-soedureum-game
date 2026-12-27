// 거리의 어귀를 막은 쇳물이 깨져 열리는 모습(04의 9.6절). 입구가 닫혀 있다가 열리는 것을 본 때에만 그린다.
// 막은 덩이 자체는 소품의 상태(`shut`, `open`)가 갈아 끼우고, 여기서는 그 자리에서 떨어지는 조각만 맡는다.
import { InstancedBufferAttribute, InstancedMesh, Matrix4, type Scene } from 'three'
import { streetMouth } from '../../data/street.ts'
import { buildPondMesh } from '../build/pondMesh.ts'
import { PLUG_SHARDS, shardTilt } from '../build/streetMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import { createPropMaterial } from '../materials/surface.ts'
import type { RenderView } from '../types.ts'
import type { Ground } from './ground.ts'
import { toGeometry } from './props.ts'

/** 조각이 떨어져 눕기까지와, 누웠다가 땅속으로 꺼지기까지의 틱 [가설] */
const REST_TICKS = 70
const SINK_TICKS = 50
const GRAVITY = 9.8
/** 조각마다(차례는 PLUG_SHARDS): 떨어지기 시작하는 틱, 앞으로 튀는 빠르기(m/s), 눕기까지 도는 반 바퀴의 수 */
const FALLS = [
  { from: 0, out: 2.6, spin: 0 },
  { from: 3, out: 2.1, spin: 0 },
  { from: 5, out: 1.9, spin: 1 },
  { from: 8, out: 1.7, spin: 1 },
  { from: 11, out: 1.5, spin: 0 },
  { from: 6, out: 1.4, spin: 0 },
  { from: 14, out: 2.3, spin: 1 },
] as const
export const SHARDS = PLUG_SHARDS.map((each, i) => ({ ...each, ...FALLS[i] }))
export const BREAK_TICKS = REST_TICKS + SINK_TICKS

/** 깨지고 `ticks`틱 뒤의 자리와 기울기. 어귀의 정면이 +z다 */
export function shardAt(index: number, ticks: number): readonly [number, number, number, number] {
  const { at, size, from, out, spin } = SHARDS[index]
  const [x, y, z] = at
  const lying = 0.14 * size
  const landing = Math.sqrt((2 * (y - lying)) / GRAVITY)
  const fell = Math.min(Math.max(ticks - from, 0) / 60, landing)
  // 떨어질 때까지 돌다가 뒤로 누운 채 멎는다
  const turn = (fell / landing) * Math.PI * (spin + 0.5)
  const sunk = Math.min(Math.max(ticks - REST_TICKS, 0) / SINK_TICKS, 1) * 0.7 * size
  return [
    x * (1 + 0.35 * (fell / landing)),
    y - (GRAVITY / 2) * fell ** 2 - sunk,
    z + out * fell,
    turn,
  ]
}

export interface MouthBreak {
  update(view: RenderView): void
  dispose(): void
}

export function createMouthBreak(
  scene: Scene,
  shared: SharedUniforms,
  ground: Pick<Ground, 'heightAt' | 'sample'>,
): MouthBreak {
  const mouth = streetMouth()
  const material = createPropMaterial(shared)
  const geometry = toGeometry(buildPondMesh('plugShard', {}, POND_PAINTS))
  const baked = new InstancedBufferAttribute(new Float32Array(SHARDS.length * 4), 4)
  geometry.setAttribute('iBaked', baked)
  const mesh = new InstancedMesh(geometry, material, SHARDS.length)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  mesh.visible = false
  mesh.userData.look = 'prop'
  scene.add(mesh)
  const base = new Matrix4()
  const matrix = new Matrix4()
  const part = new Matrix4()
  const light = new Float32Array(3)
  let wasOpen: boolean | null = null
  let since = Number.NEGATIVE_INFINITY
  return {
    update({ run, time }) {
      const open = run?.streetLog?.open ?? false
      if (wasOpen === false && open) since = time.tick
      wasOpen = open
      const ticks = time.tick - since
      mesh.visible = open && ticks < BREAK_TICKS && !run?.street && !run?.delve
      if (!mesh.visible) return
      const { x, z, facing } = mouth
      base.makeRotationY(-facing).setPosition(x, ground.heightAt(x, z), z)
      ground.sample(x - 2.2 * Math.sin(facing), z + 2.2 * Math.cos(facing), light)
      SHARDS.forEach(({ size }, i) => {
        const [px, py, pz, turn] = shardAt(i, ticks)
        matrix.copy(base).multiply(part.makeTranslation(px, py, pz))
        matrix.multiply(part.makeRotationX(turn)).multiply(part.makeRotationZ(shardTilt(i)))
        mesh.setMatrixAt(i, matrix.multiply(part.makeScale(size, size, size)))
        baked.setXYZW(i, light[0], light[1], light[2], 1)
      })
      mesh.instanceMatrix.needsUpdate = true
      baked.needsUpdate = true
    },
    dispose() {
      material.dispose()
      geometry.dispose()
      mesh.dispose()
      scene.remove(mesh)
    },
  }
}
