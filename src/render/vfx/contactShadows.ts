// 발밑의 접지 그림자(05의 11.7절). 한 드로우콜이다.
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createContactMaterial } from '../materials/marker.ts'

const MAX = 160
const SPREAD = 1.1
const CELLS = 4

export interface ContactShadows {
  begin(): void
  add(x: number, z: number, bodyRadius: number): void
  finish(): void
  dispose(): void
}

export function createContactShadows(scene: Scene, shared: SharedUniforms): ContactShadows {
  const geometry = new InstancedBufferGeometry()
  // 단차 위에 걸쳐도 땅을 따라 눕게 격자로 나눈다
  const row = CELLS + 1
  const grid = new Float32Array(row * row * 3)
  const index: number[] = []
  for (let i = 0; i < row * row; i++) {
    grid[i * 3] = (2 * (i % row)) / CELLS - 1
    grid[i * 3 + 2] = (2 * Math.floor(i / row)) / CELLS - 1
    if (i % row < CELLS && i < row * CELLS)
      index.push(i, i + row, i + row + 1, i, i + row + 1, i + 1)
  }
  geometry.setAttribute('position', new BufferAttribute(grid, 3))
  geometry.setIndex(index)
  const discs = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4)
  discs.setUsage(DynamicDrawUsage)
  geometry.setAttribute('iDisc', discs)
  const material = createContactMaterial(shared)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  scene.add(mesh)
  return {
    begin() {
      geometry.instanceCount = 0
    },
    add(x, z, bodyRadius) {
      if (geometry.instanceCount >= MAX) return
      discs.setXYZW(geometry.instanceCount, x, z, bodyRadius * SPREAD, 0)
      geometry.instanceCount += 1
    },
    finish() {
      mesh.visible = geometry.instanceCount > 0
      discs.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
