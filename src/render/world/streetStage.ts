// 가라앉은 거리의 장면(05의 12.5절). 지도가 하나뿐이라 바닥과 구운 빛과 소품은 한 번 짓고 남겨 둔다.
// 짓는 데 0.3초가 걸려 입구가 열린 뒤 골짜기의 프레임마다 조금씩 해 둔다. 못다 했으면 덮개 밑에서 마저 한다.
// 골짜기와 좌표가 겹치므로 그동안 골짜기는 렌더러가 감춘다.
import { BufferAttribute, BufferGeometry, Mesh, type Scene } from 'three'
import type { StreetMap } from '../../data/world/streetTypes.ts'
import type { Structure } from '../../data/world/structures.ts'
import type { RingerView, StreetView } from '../../sim/view.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import {
  bakeSlices,
  type DelveBake,
  type DelveFloorMesh,
  sampleDelve,
} from '../build/delveFloor.ts'
import { POND_MODELS } from '../build/pondMesh.ts'
import {
  buildStreetShafts,
  floorSlices,
  isStreet,
  streetCracks,
  streetEdge,
  streetFires,
  streetShades,
  streetSky,
} from '../build/streetFloor.ts'
import type { Shaped } from '../build/structureMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createStreetShaftMaterial } from '../materials/atmosphere.ts'
import { createPropMaterial } from '../materials/surface.ts'
import { createDelveMaterial } from '../materials/terrain.ts'
import type { RenderWorld } from '../types.ts'
import type { BuiltStage } from './delveStage.ts'
import { createPlacedProps } from './placedProps.ts'
import { createUnderFloor, setPoints } from './underFloor.ts'

const SHAFT_GAIN = 0.075

export interface StreetStage {
  readonly built: BuiltStage | null
  /** 짓는 일을 `budget`(ms)만큼 한다. 다 지었으면 true다 */
  prepare(map: StreetMap, budget: number): boolean
  enter(map: StreetMap, points: number): void
  leave(): void
  /** `ringer`는 옛 종지기와 싸우는 동안의 종 셋이다 */
  update(street: StreetView, ringer: RingerView | null, x: number, z: number): void
  dispose(): void
}

const moduleOf = (
  kind: 'hangingBell' | 'sideBellFrame' | 'inscriptionPlate' | 'chest' | 'streetStair',
  { x, z }: Readonly<{ x: number; z: number }>,
  facing: number,
  state?: string,
): Structure => {
  const [width, height, depth] = POND_MODELS[kind].size
  return { kind, x, z, facing, width, height, depth, ...(state !== undefined && { state }) }
}

const isNear = (a: Readonly<{ x: number; z: number }>, b: Readonly<{ x: number; z: number }>) =>
  Math.hypot(a.x - b.x, a.z - b.z) < 1.5

/** 뷰를 보고 바뀌는 것: 상자와 매단 종. 지도에 적혀 있어도 여기서 그린다 */
const isLive = ({ kind }: Pick<Shaped, 'kind'>) => kind === 'chest' || kind === 'hangingBell'

/** 지도에 구조물로 적히지 않은 시설을 채운다 */
export function dressStreet(map: StreetMap): Structure[] {
  const list = [...map.facades, ...map.props].filter((each) => !isLive(each))
  const has = (kind: string, spot: Readonly<{ x: number; z: number }>) =>
    list.some((each) => each.kind === kind && isNear(each, spot))
  const { bell, plate, exit } = map
  if (!has('sideBellFrame', bell)) list.push(moduleOf('sideBellFrame', bell, bell.facing))
  if (!has('inscriptionPlate', plate)) {
    list.push(moduleOf('inscriptionPlate', plate, plate.facing))
  }
  if (!list.some(({ kind }) => kind === 'streetStair')) {
    list.push(moduleOf('streetStair', exit, exit.facing))
  }
  return list
}

/** 종의 겉모습. 떨어졌으면 바닥에 눕고, 식는 동안은 달아 있다 */
export const bellLook = (bell: RingerView['bells'][number] | undefined) =>
  !bell ? 'cold' : bell.fallen ? 'fallen' : bell.ready01 < 1 ? 'hot' : 'cold'

export function liveStreet(
  { map, chests }: Pick<StreetView, 'map' | 'chests'>,
  ringer: RingerView | null,
): Shaped[] {
  const facingOf = (kind: string, spot: Readonly<{ x: number; z: number }>) =>
    map.props.find((each) => each.kind === kind && isNear(each, spot))?.facing
  return [
    ...map.chests.map((spot, i) =>
      moduleOf(
        ...(['chest', spot, facingOf('chest', spot) ?? spot.facing] as const),
        chests[i] ? 'open' : 'closed',
      ),
    ),
    ...map.yard.bells.map((spot, i) =>
      moduleOf(
        ...(['hangingBell', spot, facingOf('hangingBell', spot) ?? Math.PI / 4] as const),
        bellLook(ringer?.bells[i]),
      ),
    ),
  ]
}

/** 상자와 종이 가질 수 있는 모습 모두. 바뀌는 순간에 메시를 짓지 않게 미리 지어 둔다 */
const everyLook = ({ chests, yard }: StreetMap): Shaped[] => [
  ...chests.flatMap((spot) =>
    ['closed', 'open'].map((state) => moduleOf('chest', spot, spot.facing, state)),
  ),
  ...yard.bells.flatMap((spot) =>
    ['cold', 'hot', 'fallen'].map((state) => moduleOf('hangingBell', spot, 0, state)),
  ),
]

export function createStreetStage(
  scene: Scene,
  shared: SharedUniforms,
  valley: RenderWorld,
  solidsOf: (structure: Structure) => readonly ColliderView[] = () => [],
): StreetStage {
  const floor = createUnderFloor(scene, shared, (light, area) =>
    createDelveMaterial(shared, light, area, true),
  )
  const propMaterial = createPropMaterial(shared)
  const props = createPlacedProps(scene, propMaterial)
  const shafts = new Mesh(new BufferGeometry(), createStreetShaftMaterial(shared, SHAFT_GAIN))
  shafts.geometry.setAttribute('position', new BufferAttribute(new Float32Array(9), 3))
  shafts.geometry.setAttribute('aBeam', new BufferAttribute(new Float32Array(9), 3))
  shafts.frustumCulled = false
  shafts.renderOrder = 6
  shafts.visible = false
  shafts.userData.warm = true
  scene.add(shafts)

  /** 한 번 지은 것. 지도가 같은 객체면 다시 쓴다 */
  let made: { map: StreetMap; mesh: DelveFloorMesh; bake: DelveBake; built: BuiltStage } | null =
    null
  let built: BuiltStage | null = null
  let looks = ''

  const leave = () => {
    if (!built) return
    props.setVisible(false)
    floor.hide()
    shafts.visible = false
    looks = ''
    built = null
  }

  let making: { map: StreetMap; slices: ReturnType<typeof make> } | null = null

  function* make(map: StreetMap): Generator<undefined, NonNullable<typeof made>> {
    const structures = dressStreet(map)
    const edge = (x: number, z: number) => streetEdge(map, x, z)
    const standing = map.props.filter(({ kind }) => kind !== 'chest')
    const colliders = [...streetShades(map), ...standing.flatMap((each) => solidsOf(each))]
    const cracks = streetCracks(map)
    // 등과 창의 빛은 벽에 붙어 있다. 벽 밑의 그늘은 집 앞면에서 잰다
    const plan = { area: map.area, edge, sky: streetSky(cracks) }
    const walls = map.solids.map(wallOf)
    const lit = streetFires(structures)
    const solids = [...walls, ...standing.flatMap((each) => solidsOf(each))]
    yield
    const bake = yield* bakeSlices(plan, solids, lit)
    const mesh = yield* floorSlices(map)
    yield* props.placing({ bake, edge }, structures, everyLook(map))
    yield
    const beams = buildStreetShafts(cracks)
    shafts.geometry.dispose()
    shafts.geometry = new BufferGeometry()
    shafts.geometry.setAttribute('position', new BufferAttribute(beams.position, 3))
    shafts.geometry.setAttribute('aBeam', new BufferAttribute(beams.beam, 3))
    shafts.geometry.setIndex(new BufferAttribute(beams.index, 1))
    return {
      ...{ map, bake, mesh },
      built: {
        id: 'street',
        world: {
          ...valley,
          ...{ colliders, structures, districts: [], banks: [], terrain: undefined },
        },
        ground: {
          meshes: [floor.mesh],
          isWalkable: (px, pz) => isStreet(map, px, pz),
          heightAt: () => 0,
          sample: (px, pz, out) => sampleDelve(bake, px, pz, out),
          dispose: leave,
        },
      },
    }
  }

  const prepare = (map: StreetMap, budget: number): boolean => {
    if (made?.map === map) return true
    if (making?.map !== map) making = { map, slices: make(map) }
    const until = performance.now() + budget
    do {
      const { done, value } = making.slices.next()
      if (!done) continue
      made = value
      making = null
      return true
    } while (performance.now() < until)
    return false
  }

  return {
    get built() {
      return built
    },
    prepare,
    enter(map, points) {
      leave()
      prepare(map, Number.POSITIVE_INFINITY)
      if (!made) return
      const { bake, mesh } = made
      floor.show(mesh, bake, map.area)
      setPoints(floor.mesh.material, points)
      setPoints(propMaterial, points)
      shafts.visible = true
      props.setVisible(true)
      built = made.built
    },
    leave,
    update(street, ringer, x, z) {
      if (!built) return
      const now = [
        ...street.chests.map((open) => (open ? 'o' : 'c')),
        ...street.map.yard.bells.map((_, i) => bellLook(ringer?.bells[i])),
      ].join()
      const isChanged = now !== looks
      if (isChanged) {
        looks = now
        props.swap(liveStreet(street, ringer))
      }
      props.follow(x, z, isChanged)
    },
    dispose() {
      leave()
      props.clear()
      floor.dispose()
      propMaterial.dispose()
      scene.remove(shafts)
      shafts.geometry.dispose()
      shafts.material.dispose()
    },
  }
}

const wallOf = ({ x, z, halfX, halfZ }: StreetMap['solids'][number]): ColliderView => ({
  ...{ kind: 'box', x, z, facing: 0, halfX, halfZ },
  ...{ bottom: 0, top: 5, gate: null },
})
