// 달아오른 종판과 먼동종(02의 10.4절, 04의 15.1절 1~4번). 놓인 모델(build/foundryProps.ts)의 겉면에 열을 덧입힌다.
// 뷰만 읽는다. 빛은 모두 0.4초보다 천천히 바뀐다.
import { BufferAttribute, BufferGeometry, Mesh, type Scene, Uniform } from 'three'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { bellShell, plateFaces, tiltBell } from '../build/foundryProps.ts'
import type { Point } from '../build/meshBuilder.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, colors } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import fragment from '../shaders/bellHeat.frag?raw'
import vertex from '../shaders/bellHeat.vert?raw'
import type { PointLightRequest, RenderView, RenderWorld } from '../types.ts'

const PLATES = 6
const BELL = PLATES
/** 놓인 면에서 이만큼 띄운다(m) */
const LIFT = 0.015
/** 열이 번지고 식는 시간 상수(초). 종은 크고 느리다 */
const PLATE = { rise: 0.45, fall: 0.8 }
const QUENCHED = { rise: 0.3, fall: 0.3 }
const WHOLE = { rise: 1.2, fall: 1.4 }
/** 2막에 종이 내는 빛(05의 10.2절). 종판 여섯은 발광만 한다. 번호는 보스 셋의 것과 겹치지 않는다 */
const LIGHT = { id: -9300, radius: 13, low: 0.4, high: 1.4, seconds: 0.5 }

export interface GreatBellFx {
  update(view: RenderView, alpha: number): void
  lights(now: number, out: PointLightRequest[]): void
  dispose(): void
}

/** 종판과 종의 열기 목표 0~1과 백열로 굳었는가. 차례는 종판 여섯과 종이다 */
export function bellHeats({ world, ending }: Pick<RenderView, 'world' | 'ending'>): {
  heats: number[]
  full: boolean[]
} {
  const plates = world.facilities?.bellPlates ?? []
  const heats = Array.from({ length: PLATES }, (_, i) => Math.min(Math.max(plates[i] ?? 0, 0), 1))
  if (!ending) {
    const mean = heats.reduce((sum, heat) => sum + heat, 0) / PLATES
    return { heats: [...heats, mean], full: [...heats.map((heat) => heat >= 1), false] }
  }
  // 담그는 동안 종메의 열이 금으로 흘러 들고, 빛이 모두 꺼진 뒤에 식은 망치로 친다
  const left = ending.step === 'quench' ? 1 : ending.step === 'quenching' ? 1 - ending.step01 : 0
  return { heats: [...heats.map(() => left), left], full: [...heats, 1].map(() => true) }
}

export function createGreatBellFx(
  scene: Scene,
  shared: SharedUniforms,
  { structures }: Pick<RenderWorld, 'structures'>,
  heightAt: (x: number, z: number) => number,
): GreatBellFx {
  const position: number[] = []
  const local: number[] = []
  const part: number[] = []
  let mouth = { x: 0, y: 0, z: 0 }
  /** 볼록한 면을 부채꼴로 나눠 놓인 자리에 담는다 */
  const put =
    (
      index: number,
      at: { x: number; y: number; z: number; facing: number },
      bend: (p: Point) => Point,
    ) =>
    (points: readonly Point[]) => {
      const [c, s] = [Math.cos(at.facing), Math.sin(at.facing)]
      for (let i = 1; i + 1 < points.length; i++) {
        for (const point of [points[0], points[i], points[i + 1]]) {
          const [x, y, z] = bend(point)
          position.push(at.x + c * x - s * z, at.y + y, at.z + s * x + c * z)
          local.push(...point)
          part.push(index)
        }
      }
    }
  for (const each of structures) {
    const at = { ...each, y: heightAt(each.x, each.z) }
    if (each.kind === 'greatBell') {
      bellShell(put(BELL, at, tiltBell), LIFT)
      // 종의 빛은 아가리의 앞에서 샌다
      mouth = { x: at.x, y: at.y + 2, z: at.z + 5 }
    } else if (each.kind === 'bellPlate' && each.key) {
      const index = Number(each.key.split(':')[1])
      plateFaces(
        each,
        put(index, at, ([x, y, z]) => [x, y, z + LIFT]),
      )
    }
  }
  if (position.length === 0) return { update() {}, lights() {}, dispose() {} }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('aLocal', new BufferAttribute(new Float32Array(local), 3))
  geometry.setAttribute('aPart', new BufferAttribute(new Float32Array(part), 1))
  const heats = new Float32Array(PLATES + 1)
  const fulls = new Float32Array(PLATES + 1)
  const material = createShaderMaterial(
    shared,
    {
      uHot: colors([EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow, EMISSIVE.signal]),
      uHeats: new Uniform(heats),
      uFull: new Uniform(fulls),
    },
    vertex,
    joinChunks(['common'], fragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND },
  )
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 8.2
  mesh.visible = false
  scene.add(mesh)

  let last = Number.NaN
  /** 종의 빛이 켜진 정도 0~1. 2막과 엔딩의 담금까지다 */
  let presence = 0
  return {
    update(view, alpha) {
      const now = (view.time.tick + alpha) / TICKS_PER_SEC
      // 처음이거나 시계가 되돌아갔으면 곧바로 맞춘다
      const seconds = now >= last ? now - last : Number.POSITIVE_INFINITY
      last = now
      const goal = bellHeats(view)
      let isLit = false
      for (let i = 0; i <= BELL; i++) {
        // 엔딩의 담금은 뷰가 이미 3초에 걸쳐 내린다. 치기 전에 다 식어 있어야 한다
        const { rise, fall } = view.ending ? QUENCHED : i === BELL ? WHOLE : PLATE
        const settle = (from: number, to: number) => {
          const next = from + (to - from) * (1 - Math.exp(-seconds / (to > from ? rise : fall)))
          return to === 0 && next < 0.004 ? 0 : next
        }
        heats[i] = settle(heats[i], goal.heats[i])
        fulls[i] = settle(fulls[i], goal.full[i] ? 1 : 0)
        isLit ||= heats[i] > 0
      }
      mesh.visible = isLit
      const isLate =
        view.ending && view.ending.step !== 'quench' && view.ending.step !== 'quenching'
      const isOn = view.ending ? !isLate : view.boss?.tongue !== undefined && view.boss.phase === 1
      presence += ((isOn ? 1 : 0) - presence) * (1 - Math.exp(-seconds / LIGHT.seconds))
    },
    lights(_now, out) {
      const heat = heats[BELL]
      const intensity = (LIGHT.low + (LIGHT.high - LIGHT.low) * heat) * presence
      if (intensity < 0.01) return
      const { id, radius } = LIGHT
      out.push({ id, source: 'boss', ...mouth, color: 'bell', heat: 100 * heat, radius, intensity })
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
