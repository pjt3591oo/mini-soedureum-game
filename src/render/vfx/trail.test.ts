import { type BufferGeometry, type Mesh, Scene } from 'three'
import { expect, test } from 'vitest'
import type { SharedUniforms } from '../frame/uniforms.ts'
import fragment from '../shaders/trail.frag?raw'
import vertex from '../shaders/trail.vert?raw'
import { createTrail, curve } from './trail.ts'

test('곡선은 준 점을 지난다', () => {
  expect(curve(0, 1, 3, 4, 0)).toBe(1)
  expect(curve(0, 1, 3, 4, 1)).toBe(3)
})

test('띠는 휘두르는 동안 보이고 0.14초 뒤에 사라진다', () => {
  const scene = new Scene()
  const trail = createTrail(scene, {} as SharedUniforms)
  const mesh = scene.children[0] as Mesh<BufferGeometry>
  for (let i = 0; i < 6; i++) {
    trail.add([i, 1, 0], [i, 1, 0.3], 100 + i)
    trail.update(100 + i, 1, 1, 1)
  }
  expect(mesh.visible).toBe(true)
  const { array } = mesh.geometry.getAttribute('position')
  expect([...array].every(Number.isFinite)).toBe(true)
  trail.update(114, 1, 1, 1)
  expect(mesh.visible).toBe(false)
})

test('가는 삼각형의 가장자리에서 띠의 값이 0~1을 벗어나지 않는다', () => {
  // 여러 표본으로 그리면 화소의 가운데가 삼각형 밖일 수 있다. 두 셰이더의 한정자가 같아야 이어진다
  expect(vertex).toContain('centroid out vec2 vFade;')
  expect(fragment).toContain('centroid in vec2 vFade;')
  expect(fragment).toContain('clamp(vFade, 0.0, 1.0)')
})
