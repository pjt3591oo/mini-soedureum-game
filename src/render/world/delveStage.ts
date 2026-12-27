// 굴 "깊은 거푸집"의 장면(05의 12.4절). 들어설 때 뷰의 `run.delve.map`으로 바닥과 소품을 한 번 짓고, 나오면 버린다.
// 굴의 좌표는 골짜기의 좌표와 겹치므로 그동안 골짜기는 렌더러가 감춘다.
import type { Scene } from 'three'
import type { DelveMap } from '../../data/world/delvePieces.ts'
import type { Structure } from '../../data/world/structures.ts'
import type { DelveView } from '../../sim/view.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import {
  bakeDelve,
  buildDelveFloor,
  delveEdge,
  delveFires,
  dressDelve,
  sampleDelve,
} from '../build/delveFloor.ts'
import { POND_MODELS } from '../build/pondMesh.ts'
import type { Shaped } from '../build/structureMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createPropMaterial } from '../materials/surface.ts'
import { createDelveMaterial } from '../materials/terrain.ts'
import type { RenderWorld } from '../types.ts'
import type { Ground } from './ground.ts'
import { createPlacedProps } from './placedProps.ts'
import type { PropStates } from './propStates.ts'
import { createUnderFloor, setPoints } from './underFloor.ts'
import { createDoors } from './worldProps.ts'

type Solids = (structure: Structure) => readonly ColliderView[]

/** 지어 둔 장소 */
export interface BuiltStage {
  readonly id: number | string
  readonly world: RenderWorld
  readonly ground: Ground
}
export interface DelveStage {
  /** 지어 둔 굴. 골짜기에 있으면 null이다 */
  readonly built: BuiltStage | null
  /** `points`는 지금 프리셋의 점광 칸 수다 */
  enter(map: DelveMap, points: number): void
  leave(): void
  update(delve: DelveView, tick: number, x: number, z: number): void
  dispose(): void
}

const moduleOf = (
  kind: 'chest' | 'delveLift',
  { x, z }: Readonly<{ x: number; z: number }>,
): Shaped => {
  const [width, height, depth] = POND_MODELS[kind].size
  return { kind, x, z, facing: 0, width, height, depth }
}

export function createDelveStage(
  scene: Scene,
  shared: SharedUniforms,
  valley: RenderWorld,
  solidsOf: Solids = () => [],
): DelveStage {
  const floor = createUnderFloor(scene, shared, (light, area) =>
    createDelveMaterial(shared, light, area),
  )
  const propMaterial = createPropMaterial(shared)
  const props = createPlacedProps(scene, propMaterial)
  let built: BuiltStage | null = null
  let doors = createDoors()
  let extras = ''

  const leave = () => {
    if (!built) return
    props.clear()
    floor.hide()
    extras = ''
    built = null
  }

  return {
    get built() {
      return built
    },
    enter(map, points) {
      leave()
      const structures = dressDelve(map)
      const colliders = structures.flatMap((each) =>
        each.kind === 'castShutter' ? [shutterSolid(each)] : solidsOf(each),
      )
      const fires = delveFires(map, structures)
      // 문짝은 여닫히므로 굽는 데서 뺀다
      const fixed = colliders.filter(({ gate }) => gate === null)
      const bake = bakeDelve(map, fixed, fires)
      floor.show(buildDelveFloor(map), bake, map.area)
      setPoints(floor.mesh.material, points)
      setPoints(propMaterial, points)
      doors = createDoors()
      const edge = (x: number, z: number) => delveEdge(map, x, z)
      props.place({ bake, edge }, structures)
      built = {
        id: map.id,
        world: {
          ...valley,
          ...{ colliders, structures, districts: [], banks: [], terrain: undefined },
        },
        ground: {
          meshes: [floor.mesh],
          isWalkable: (px, pz) => edge(px, pz) <= 0,
          heightAt: () => 0,
          sample: (px, pz, out) => sampleDelve(bake, px, pz, out),
          dispose: leave,
        },
      }
    },
    leave,
    update(delve, tick, x, z) {
      if (!built) return
      const states: PropStates = { tick, gates: delve.doors, states: {} }
      let isChanged = doors.update(states)
      // 상자와 나가는 자리는 깬 뒤에 나타난다
      const now = [
        ...delve.chests.map((each) => `c${each.x},${each.z},${each.open}`),
        ...delve.exits.map((each) => `e${each.x},${each.z}`),
      ].join(';')
      if (now !== extras) {
        extras = now
        isChanged = true
        const chests = delve.chests.map((each) => ({
          ...moduleOf('chest', each),
          ...{ facing: Math.PI / 4, state: each.open ? 'open' : 'closed' },
        }))
        props.swap([...chests, ...delve.exits.map((each) => moduleOf('delveLift', each))])
      }
      // 문짝은 문지방 밑으로 내려간다. 윗선이 쇠 띠로 남는다
      props.follow(x, z, isChanged, ({ kind, key, height }) =>
        kind === 'castShutter' ? doors.openness(key ?? '') * (height + 0.05) : 0,
      )
    },
    dispose() {
      leave()
      floor.dispose()
      propMaterial.dispose()
    },
  }
}

/** 닫힌 문짝이 막는 자리. 열리면 frame.ts가 뷰의 문을 보고 뺀다 */
const shutterSolid = ({ x, z, facing, width, height, depth, key }: Structure): ColliderView => ({
  ...{ kind: 'box', x, z, facing, halfX: width / 2, halfZ: depth / 2 },
  ...{ bottom: 0, top: height, gate: key ?? null },
})
