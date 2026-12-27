// 들판의 사건이 땅에 놓는 것(04의 9.5절): 습격받는 수레와 갈라진 땅. 뷰의 `run.fieldEvent`가 있는 동안만 그린다.
import { InstancedBufferAttribute, InstancedMesh, Matrix4, type Scene } from 'three'
import { buildPondMesh } from '../build/pondMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import { createPropMaterial } from '../materials/surface.ts'
import type { RenderView } from '../types.ts'
import type { Ground } from './ground.ts'
import { toGeometry } from './props.ts'

/** 땅이 갈라지고 아무는 데 걸리는 틱 */
const RISE_TICKS = 40
/** 수레가 다 부서졌을 때 기운 정도(라디안) */
const LIST = 0.3

const SHAPES = { 'event.siege': 'siegeCart', 'event.surge': 'rift' } as const
type Shown = keyof typeof SHAPES
const isShown = (id: string): id is Shown => id in SHAPES

export interface EventProps {
  update(view: RenderView): void
  dispose(): void
}

export function createEventProps(
  scene: Scene,
  shared: SharedUniforms,
  ground: Pick<Ground, 'heightAt' | 'sample'>,
): EventProps {
  const material = createPropMaterial(shared)
  const meshes = new Map(
    (Object.keys(SHAPES) as Shown[]).map((id) => {
      const geometry = toGeometry(buildPondMesh(SHAPES[id], {}, POND_PAINTS))
      geometry.setAttribute('iBaked', new InstancedBufferAttribute(new Float32Array(4), 4))
      const mesh = new InstancedMesh(geometry, material, 1)
      mesh.frustumCulled = false
      mesh.renderOrder = 2
      mesh.visible = false
      mesh.userData.look = 'prop'
      mesh.userData.warm = true
      scene.add(mesh)
      return [id, mesh] as const
    }),
  )
  const matrix = new Matrix4()
  const lean = new Matrix4()
  const light = new Float32Array(3)
  let drawn: { id: Shown; since: number } | null = null
  return {
    update({ run, time }) {
      const event = run?.fieldEvent ?? null
      const shown = event && !run?.delve && !run?.street && isShown(event.id) ? event : null
      for (const [id, mesh] of meshes) mesh.visible = shown?.id === id
      if (!shown || !isShown(shown.id)) {
        drawn = null
        return
      }
      const { id, x, z, facing, health01 } = shown
      if (drawn?.id !== id) drawn = { id, since: time.tick }
      const mesh = meshes.get(id)
      if (!mesh) return
      matrix.makeRotationY(-facing).setPosition(x, ground.heightAt(x, z), z)
      if (id === 'event.siege') {
        // 버팀이 줄수록 부서진 바퀴 쪽으로 기운다
        const tilt = LIST * (1 - health01) ** 1.5
        matrix.multiply(lean.makeRotationZ(tilt)).multiply(lean.makeTranslation(0, -tilt * 0.4, 0))
      } else {
        const t = Math.min((time.tick - drawn.since + 1) / RISE_TICKS, 1)
        const wide = 0.25 + 0.75 * t * (2 - t)
        matrix.multiply(lean.makeScale(wide, wide, wide))
      }
      mesh.setMatrixAt(0, matrix)
      mesh.instanceMatrix.needsUpdate = true
      ground.sample(x, z, light)
      const baked = mesh.geometry.getAttribute('iBaked') as InstancedBufferAttribute
      baked.setXYZW(0, light[0], light[1], light[2], 1)
      baked.needsUpdate = true
    },
    dispose() {
      material.dispose()
      for (const mesh of meshes.values()) {
        mesh.geometry.dispose()
        mesh.dispose()
        scene.remove(mesh)
      }
    },
  }
}
