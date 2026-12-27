// 의뢰가 되찾아 달라는 물건(04의 9.6절). 뷰의 `run.quests.items`에 있는 동안 그 자리에 놓인다.
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Scene,
} from 'three'
import type { QuestItemId } from '../../shared/quests.ts'
import { buildPondMesh } from '../build/pondMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import { createPropMaterial } from '../materials/surface.ts'
import type { RenderView } from '../types.ts'
import type { Ground } from './ground.ts'
import { toGeometry } from './props.ts'

const MOST = 24
const REACH = 40
const STATES: Readonly<Record<QuestItemId, string>> = {
  'questItem.floatTag': 'floatTag',
  'questItem.kilnPlate': 'kilnPlate',
  'questItem.potHandle': 'potHandle',
  'questItem.valveKey': 'valveKey',
  'questItem.moldPin': 'moldPin',
}

export interface QuestItems {
  update(view: RenderView): void
  dispose(): void
}

export function createQuestItems(
  scene: Scene,
  shared: SharedUniforms,
  ground: Pick<Ground, 'heightAt' | 'sample'>,
): QuestItems {
  const material = createPropMaterial(shared)
  const layers = (Object.keys(STATES) as QuestItemId[]).map((item) => {
    const geometry = toGeometry(buildPondMesh('questItem', { state: STATES[item] }, POND_PAINTS))
    const baked = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4)
    baked.setUsage(DynamicDrawUsage)
    geometry.setAttribute('iBaked', baked)
    const mesh = new InstancedMesh(geometry, material, MOST)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    mesh.userData.look = 'prop'
    scene.add(mesh)
    return { item, mesh, baked }
  })
  const matrix = new Matrix4()
  const light = new Float32Array(3)
  return {
    update({ run, player }) {
      const items = run?.quests?.items ?? []
      for (const { item, mesh, baked } of layers) {
        mesh.count = 0
        for (const { item: kind, no, x, z } of items) {
          if (kind !== item || mesh.count >= MOST) continue
          if (Math.hypot(x - player.x, z - player.z) > REACH) continue
          const i = mesh.count
          mesh.count = i + 1
          matrix.makeRotationY(no * 2.4 + x).setPosition(x, ground.heightAt(x, z), z)
          mesh.setMatrixAt(i, matrix)
          ground.sample(x, z, light)
          baked.setXYZW(i, light[0], light[1], light[2], 1)
        }
        mesh.visible = mesh.count > 0
        if (!mesh.visible) continue
        mesh.instanceMatrix.needsUpdate = true
        baked.needsUpdate = true
      }
    },
    dispose() {
      material.dispose()
      for (const { mesh } of layers) {
        mesh.geometry.dispose()
        mesh.dispose()
        scene.remove(mesh)
      }
    },
  }
}
