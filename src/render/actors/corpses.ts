// 죽은 적과 깨진 방패(05의 11.6절), 완벽 회피의 잔상(04의 13.4절). 뷰에서 이미 사라진 몸이라 마지막 자세를 옮겨 적어 그린다.
// 날아가는 것은 정점 셰이더가 하므로 CPU는 죽는 순간에 한 번만 쓴다.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Scene,
  type ShaderMaterial,
} from 'three'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { buildChunks } from '../build/chunks.ts'
import { SHAPE_IDS, type ShapeId } from '../build/partMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createGhostMaterial, createShatterMaterials } from '../materials/character.ts'
import type { Rgb } from '../post/toneMap.ts'
import { CHUNK_CUTS, type Death, deathOf, WAY, WAY_SECONDS, type Way } from './deaths.ts'
import type { ShapeBase } from './partPool.ts'
import { resize, writePart } from './partPool.ts'
import { createVisual, RIG_IDS, type RigPart, roomFor, usesOf, type Visual } from './rigs.ts'
import { BONE_STRIDE, BONES, type Pose, solveSkeleton } from './skeleton.ts'
import { ROW_FLOATS, writeSkin } from './skins/fit.ts'
import { shardsOf } from './skins/shards.ts'
import type { SkinId } from './skins/skinList.ts'
import { paintOf, skinRoom } from './skins/skinPaint.ts'
import { createSkinRows } from './skins/skinRows.ts'
import type { SkinModel } from './skins/skinStore.ts'
import { JOB_SKINS } from './skins/wardrobe.ts'

/** 동시에 부서지는 몸. 떼를 한 번에 쓸어도 모두 흩어진다. 넘치면 가장 오래된 것부터 덮는다 */
export const MAX_CORPSES = 64
/** 누운 틀이 갈라지기까지 머무는 초. 셰이더의 REST와 같다 */
const REST_SECONDS = 0.32
const PLATE_SECTORS = 4
const PLAYER_SKINS: ReadonlySet<SkinId> = new Set(Object.values(JOB_SKINS))
export const GHOST_TICKS = 24
/** 잔상이 함께 남을 수 있는 수 */
const MAX_GHOSTS = 5

/** 사라진 몸의 마지막 모습 */
export interface LastBody {
  /** 죽는 모습을 고른다(deaths.ts). 없으면 쇳덩이로 부서진다 */
  id?: string
  visual: Visual
  pose: Pose
  x: number
  y: number
  z: number
  facing: number
  upper: Rgb
  upperRough: number
  lower: Rgb
  lowerRough: number
  baked: Float32Array
  /** 남은 외피판의 수 */
  plates: number
  size: number
}

/** 크게 맞은 몸이 부서지기 전에 날아가는 거리(m)와 틱 */
export interface Throw {
  /** 떨어졌다는 것을 `land`에 알릴 이름 */
  name: string
  dx: number
  dy: number
  dz: number
  ticks: number
}

export interface Corpses {
  /** 받은 모형이 부서지고 잔상을 남길 층을 만든다 */
  addSkins(models: readonly SkinModel[]): void
  /** 때린 방향 (dirX, dirZ)로 부순다. `at`은 깨지기 시작하는 틱이다. 히트스톱 동안은 통째로 멈춰 있다 */
  shatter(
    body: LastBody,
    dirX: number,
    dirZ: number,
    at: number,
    flash: number,
    /** 깨진 속이 타오르는 세기 0~1 */
    ember: number,
    /** 이 파트는 이미 없다 */
    without: ShapeId | null,
    /** 날아가 떨어진 자리에서 부서진다 */
    flung?: Throw | null,
  ): void
  /** 날던 몸이 떨어졌다. 여기서부터 부서진다 */
  land(name: string, tick: number): void
  /** 방패만 떨어져 나간다 */
  breakPlate(body: LastBody, dirX: number, dirZ: number, at: number): void
  /** 외피판 가운데 `from`번째부터 `to`번째 앞까지 통째로 떨어진다 */
  shedPlates(body: LastBody, from: number, to: number, at: number): void
  /** 플레이어의 굳은 왼팔처럼 몸의 일부만 부서져 내린다 */
  shedParts(body: LastBody, shapes: ReadonlySet<string>, at: number): void
  /** 지금의 몸을 재색 실루엣으로 남긴다 */
  ghost(body: LastBody, tick: number): void
  update(now: number): void
  dispose(): void
}

/** 도편수의 외피판인 형상 */
const isShellPlate = (shape: ShapeId) =>
  RIG_IDS.some((id) =>
    createVisual(id).parts.some((part) => part.plate !== undefined && part.shape === shape),
  )

/** 떨어졌다는 사건을 이만큼(틱) 기다린다. 히트스톱이 길어져도 닿기 전에 부서지지 않고, 사건이 오지 않으면 스스로 부서진다 */
const LAND_WAIT = 24
const STILL = [0, 0, 0, 0] as const
/** 날아가거나, 그 자리에서 쓰러지거나 부푼다 */
const leadOf = ({ lead = 0 }: Death, flung: Throw | null) =>
  flung
    ? ([flung.dx, flung.dy, flung.dz, flung.ticks / TICKS_PER_SEC] as const)
    : ([0, 0, 0, lead] as const)

/** 부수는 방향, 깨지기 시작하는 틱, 번쩍임, 불씨, 무너지는 모습, 갈라지기 전에 옮겨지는 거리와 초 */
type PutRest = [
  dirX: number,
  dirZ: number,
  at: number,
  flash: number,
  ember: number,
  way: Way,
  lead?: readonly [dx: number, dy: number, dz: number, seconds: number],
]

const byte = (value: number) => Math.round(255 * Math.min(Math.max(value, 0), 1))

export function createCorpses(
  scene: Scene,
  shared: SharedUniforms,
  bases: Readonly<Record<ShapeId, ShapeBase>>,
): Corpses {
  const materials = createShatterMaterials(shared)
  const ghostMaterial = createGhostMaterial(shared)
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  const world = new Float32Array(16)

  const layerOf = (
    base: Readonly<Record<string, BufferAttribute>>,
    index: BufferAttribute | null,
    material: ShaderMaterial,
    count: number,
    isGhost: boolean,
  ) => {
    const geometry = new BufferGeometry()
    geometry.setIndex(index)
    for (const [name, attribute] of Object.entries(base)) geometry.setAttribute(name, attribute)
    const add = (name: string, attribute: InstancedBufferAttribute) => {
      attribute.setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, attribute)
      return attribute
    }
    const bytes = () => new InstancedBufferAttribute(new Uint8Array(count * 4), 4, true)
    const floats = (size: number) =>
      new InstancedBufferAttribute(new Float32Array(count * size), size)
    const mesh = new InstancedMesh(geometry, material, count)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.renderOrder = isGhost ? 8.2 : 8.1
    mesh.userData.look = isGhost ? 'overlay' : 'actor'
    mesh.count = 0
    mesh.visible = false
    scene.add(mesh)
    return {
      mesh,
      isGhost,
      size: count,
      /** 다음에 쓸 칸. 돌아가며 덮는다 */
      next: 0,
      /** 마지막 것이 사라지는 틱 */
      until: 0,
      color: add('iColor', isGhost ? floats(4) : bytes()),
      state: add('iState', bytes()),
      baked: add('iBaked', floats(4)),
      death: add('iDeath', floats(4)),
      origin: add('iOrigin', floats(4)),
    }
  }
  const createLayer = (shape: ShapeId, count: number, kind: 'body' | 'plate' | 'ghost') => {
    const { full, shell } = bases[shape]
    if (kind === 'ghost') return layerOf(shell, null, ghostMaterial, count, true)
    const chunks = buildChunks(
      full.position.array as Float32Array,
      // 뚜껑은 쪼개지고 외피판은 통째로 떨어진다
      kind === 'body'
        ? CHUNK_CUTS[shape]
        : isShellPlate(shape)
          ? 'whole'
          : { sectors: PLATE_SECTORS },
    )
    const base = { ...full, aChunk: new BufferAttribute(chunks, 4) }
    return layerOf(base, null, materials[kind], count, false)
  }
  type Layer = ReturnType<typeof createLayer>

  const layers = {
    body: {} as Partial<Record<ShapeId, Layer>>,
    plate: {} as Partial<Record<ShapeId, Layer>>,
    ghost: {} as Partial<Record<ShapeId, Layer>>,
  }
  for (const shape of SHAPE_IDS) {
    // 플레이어의 몸 가운데 부서지는 것은 엔딩의 굳은 왼팔뿐이다
    const room = roomFor(shape, MAX_CORPSES) || (shape.startsWith('iron') ? 1 : 0)
    const perPlayer = usesOf(shape, 'player')
    if (room > 0) layers.body[shape] = createLayer(shape, room, 'body')
    if (shape === 'crucibleLid' || isShellPlate(shape)) {
      layers.plate[shape] = createLayer(shape, 8, 'plate')
    }
    if (perPlayer > 0) layers.ghost[shape] = createLayer(shape, perPlayer * MAX_GHOSTS, 'ghost')
  }
  const all = Object.values(layers).flatMap((group) => Object.values(group))
  let entity = 0

  /** 부서지는 몸과 잔상이 돌아가며 쓰는 줄 */
  const rows = createSkinRows(MAX_CORPSES + MAX_GHOSTS)
  const nextRow = { body: 0, ghost: 0 }
  const skins = new Map<SkinId, { body: Layer; ghost: Layer | null }>()
  const skinMaterials: ShaderMaterial[] = []
  /** 모형을 한 칸에 옮겨 적고 그 칸을 든 층을 돌려준다 */
  const putSkin = (kind: 'body' | 'ghost', body: LastBody, ...rest: PutRest): Layer | null => {
    const { skin } = body.visual
    const layer = skin && skins.get(skin.id)?.[kind]
    if (!skin || !layer) return null
    if (skin.plain) solveSkeleton(skin.plain, body.pose, bones)
    const row = kind === 'body' ? nextRow.body : MAX_CORPSES + nextRow.ghost
    if (kind === 'body') nextRow.body = (nextRow.body + 1) % MAX_CORPSES
    else nextRow.ghost = (nextRow.ghost + 1) % MAX_GHOSTS
    const { x, y, z, facing, size } = body
    writeSkin(skin, bones, x, y, z, facing, size, rows.data, row * ROW_FLOATS)
    rows.texture.needsUpdate = true
    world.fill(0)
    world[12] = row
    world[15] = 1
    write(layer, body, skin.tint, 0, ...rest)
    if (skin.plain) solveSkeleton(body.visual.frame, body.pose, bones)
    return layer
  }

  /** `world`에 놓은 것을 다음 칸에 적는다 */
  const write = (
    layer: Layer,
    body: LastBody,
    rgb: Rgb,
    rough: number,
    dirX: number,
    dirZ: number,
    at: number,
    flash: number,
    ember: number,
    way: Way,
    /** 갈라지기 전에 옮겨지는 거리와 초 */
    lead: readonly [dx: number, dy: number, dz: number, seconds: number] = STILL,
  ) => {
    const rest = way === WAY.frame && lead[3] > 0 ? REST_SECONDS : 0
    const seconds = layer.isGhost ? GHOST_TICKS / TICKS_PER_SEC : WAY_SECONDS[way]
    const until = at + (lead[3] + rest + seconds) * TICKS_PER_SEC
    const slot = layer.next
    layer.next = (slot + 1) % layer.size
    layer.until = Math.max(layer.until, until)
    // 옮겨지는 거리는 행렬의 빈 마지막 줄에 얹는다. 정점 자료의 칸이 남지 않는다(character.glsl)
    for (let axis = 0; axis < 3; axis++) world[axis * 4 + 3] = lead[axis]
    ;(layer.mesh.instanceMatrix.array as Float32Array).set(world, slot * 16)
    const o = slot * 4
    if (layer.isGhost) layer.color.array.set([...rgb, 1], o)
    else {
      for (let c = 0; c < 3; c++) layer.color.array[o + c] = byte(Math.sqrt(rgb[c]))
      layer.color.array[o + 3] = byte(rough)
    }
    layer.state.array.set([255, byte(flash), byte(ember), entity], o)
    layer.baked.array.set([body.baked[0], body.baked[1], body.baked[2], 0], o)
    layer.death.array.set([dirX, dirZ, at / TICKS_PER_SEC, way], o)
    layer.origin.array.set([body.x, body.z, body.y, lead[3]], o)
    layer.mesh.count = Math.max(layer.mesh.count, slot + 1)
    for (const each of [
      layer.mesh.instanceMatrix,
      layer.color,
      layer.state,
      layer.baked,
      layer.death,
      layer.origin,
    ]) {
      each.addUpdateRange(slot * each.itemSize, each.itemSize)
      each.needsUpdate = true
    }
  }
  const put = (layer: Layer | undefined, body: LastBody, part: RigPart, ...rest: PutRest) => {
    if (!layer) return
    writePart(part, bones, body.x, body.y, body.z, body.facing, world)
    if (body.size !== 1) resize(world, body.x, body.y, body.z, body.size)
    const isUpper = part.tint === 'upper'
    write(
      ...([layer, body, isUpper ? body.upper : body.lower] as const),
      isUpper ? body.upperRough : body.lowerRough,
      ...rest,
    )
  }
  /** 날고 있는 몸의 파트가 든 칸 */
  const flights = new Map<string, { at: number; ticks: number; spots: [Layer, number][] }>()
  /** 꼭 `tick`에 땅에 닿도록 떠난 때를 고친다 */
  const landAt = ({ ticks, spots }: { ticks: number; spots: [Layer, number][] }, tick: number) => {
    for (const [layer, slot] of spots) {
      layer.death.array[slot * 4 + 2] = (tick - ticks) / TICKS_PER_SEC
      layer.death.addUpdateRange(slot * 4, 4)
      layer.death.needsUpdate = true
      layer.until = Math.max(layer.until, tick + 2 * TICKS_PER_SEC)
    }
  }
  /** 0은 플레이어라 쓰지 않는다. 8비트에서 적의 칸(1~240)이 쓰고 남은 241~249를 돌려 쓴다 */
  const nextEntity = () => {
    entity = 241 + ((entity + 1) % 9)
  }

  return {
    addSkins(models) {
      const ghosts = createGhostMaterial(shared, rows.texture)
      skinMaterials.push(ghosts)
      for (const model of models) {
        const { far, id } = model
        const material = materials.skin(paintOf(model), rows.texture)
        skinMaterials.push(material)
        const isPlayer = PLAYER_SKINS.has(id)
        const made = {
          body: layerOf(shardsOf(far), null, material, skinRoom(id, MAX_CORPSES), false),
          ghost: isPlayer ? layerOf(far.attributes, far.index, ghosts, MAX_GHOSTS, true) : null,
        }
        skins.set(id, made)
        all.push(made.body, ...(made.ghost ? [made.ghost] : []))
      }
    },
    shatter(body, dirX, dirZ, at, flash, ember, without, flung = null) {
      nextEntity()
      const death = deathOf(body.id ?? '')
      const lead = leadOf(death, flung)
      const spots: [Layer, number][] = []
      solveSkeleton(body.visual.frame, body.pose, bones)
      const skinned = putSkin('body', body, dirX, dirZ, at, flash, ember, death.way, lead)
      if (skinned && flung) {
        spots.push([skinned, (skinned.next + skinned.size - 1) % skinned.size])
      }
      for (const part of body.visual.parts) {
        if (part.shape === without || (part.plate ?? -1) >= body.plates) continue
        const way = death.parts?.[part.shape] ?? death.way
        // 쓰러지는 몸의 연장은 먼저 손을 떠난다. 날아가는 몸은 쥔 채로 난다
        const own = way === death.way || flung ? lead : STILL
        const layer = layers.body[part.shape]
        if (layer && flung) spots.push([layer, layer.next])
        put(layer, body, part, dirX, dirZ, at, flash, ember, way, own)
      }
      if (flung) flights.set(flung.name, { at, ticks: flung.ticks, spots })
    },
    land(name, tick) {
      const flight = flights.get(name)
      if (flight) landAt(flight, tick)
      flights.delete(name)
    },
    breakPlate(body, dirX, dirZ, at) {
      nextEntity()
      solveSkeleton(body.visual.frame, body.pose, bones)
      for (const part of body.visual.parts) {
        const layer = layers.plate[part.shape]
        if (layer) put(layer, body, part, dirX, dirZ, at, 0.5, 1, WAY.plate)
      }
    },
    shedPlates(body, from, to, at) {
      solveSkeleton(body.visual.frame, body.pose, bones)
      const cos = Math.cos(body.facing)
      const sin = Math.sin(body.facing)
      for (const part of body.visual.parts) {
        const index = part.plate ?? -1
        if (index < from || index >= to) continue
        nextEntity()
        // 판이 보던 쪽으로 떨어져 나간다. 불씨 0.5는 갈라진 틈 대신 테두리가 달아 있다는 표시다
        const [x, , z] = part.basis ?? [1, 0, 0]
        put(
          ...([layers.plate[part.shape], body, part] as const),
          ...([x * cos - z * sin, x * sin + z * cos] as const),
          ...([at, 0.2, 0.5, WAY.plate] as const),
        )
      }
    },
    shedParts(body, shapes, at) {
      nextEntity()
      solveSkeleton(body.visual.frame, body.pose, bones)
      // 모형을 입으면 굳은 팔은 칠로만 있다. 떨어질 때는 빚어 둔 조각이 진다
      for (const part of (body.visual.skin?.base ?? body.visual).parts) {
        if (!shapes.has(part.shape)) continue
        put(layers.body[part.shape], body, part, 0, 0, at, 0, 0, WAY.scrap)
      }
    },
    ghost(body, tick) {
      solveSkeleton(body.visual.frame, body.pose, bones)
      putSkin('ghost', body, 0, 0, tick, 0, 0, WAY.scrap)
      for (const part of body.visual.parts) {
        put(layers.ghost[part.shape], body, part, 0, 0, tick, 0, 0, WAY.scrap)
      }
    },
    update(now) {
      for (const [name, flight] of flights) {
        const late = now - flight.at - flight.ticks
        if (late > LAND_WAIT) flights.delete(name)
        else if (late > 0) landAt(flight, now)
      }
      for (const layer of all) {
        layer.mesh.visible = layer.mesh.count > 0 && now < layer.until
        if (!layer.mesh.visible && now >= layer.until) {
          layer.mesh.count = 0
          layer.next = 0
        }
      }
    },
    dispose() {
      materials.body.dispose()
      materials.plate.dispose()
      ghostMaterial.dispose()
      for (const each of skinMaterials) each.dispose()
      rows.texture.dispose()
      for (const { mesh } of all) {
        mesh.geometry.dispose()
        mesh.dispose()
        scene.remove(mesh)
      }
    },
  }
}
