// 장판(05의 10.3·10.4절). 바닥은 표식 판 하나, 낮은 불꽃과 재구름의 연기는 세운 판이다.
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import type { FieldKind } from '../../shared/ids.ts'
import type { FieldView } from '../../sim/view.ts'
import { buildPlateMesh, PLATE_SIZES, type PlateSpot, placePlate } from '../build/plate.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { telegraphDistance, writeShape } from '../light/shapes.ts'
import { createFieldMaterial, createFieldSpriteMaterial } from '../materials/field.ts'
import type { RenderView } from '../types.ts'

type FoeFields = NonNullable<RenderView['foeFields']>

/** sim의 장판 풀 */
const MAX_FIELDS = 64
/** 거리의 적이 남긴 것의 칸(data/streetFoes.ts의 불씨 48, 등불 8, 그을음 10, 기름 12). 장판의 칸 뒤에 이어 붙인다 */
const MAX_FOE_FIELDS = 78
const SLOTS = MAX_FIELDS + MAX_FOE_FIELDS
/** 그리는 칸. 해로운 장판은 넘쳐도 모두 그린다 */
const MAX_DRAWN = 32
const MAX_SPRITES = 2048
const DROP_SECONDS = 0.2
/** 쏟아진 기름이 바닥에 스며 검어지는 시간. 테두리는 처음부터 온전하다. 한 틱에 검어지면 그림이 튄다 */
const SOAK_SECONDS = 0.25
/** 마지막 30틱에 사그라진다 */
const DYING_TICKS = 30
/** 셰이더(field.frag)와 같은 번호와, 처음의 시간(틱). 기름 자리의 시간은 4초로 친다 */
const KINDS: Record<FieldKind, { index: number; ticks: number }> = {
  fireFurrow: { index: 0, ticks: 180 },
  firePool: { index: 1, ticks: 240 },
  ashCloud: { index: 2, ticks: 240 },
  wetPatch: { index: 3, ticks: 240 },
  oilPatch: { index: 4, ticks: 240 },
}
/** 불빛이 닿는 거리(m) */
const GLOW_REACH = 1.5
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

export const isFire = (kind: FieldKind) => kind === 'fireFurrow' || kind === 'firePool'
const ticksLeft = ({ kind, left01 }: Pick<FieldView, 'kind' | 'left01'>) =>
  left01 * KINDS[kind].ticks

/** 거리의 것을 장판의 꼴로 읽는다. 등불의 불과 불씨는 기름불, 그을음은 재구름, 거머리의 기름은 젖은 기름 자리다 */
const FOE_KINDS: Record<FoeFields[number]['kind'], FieldKind> = {
  ratEmber: 'firePool',
  lampFire: 'firePool',
  soot: 'ashCloud',
  oilSlick: 'oilPatch',
}
/** 불씨의 테두리가 보이는 정도 */
const EMBER_BORDER = 0.4
/** 켜지고 꺼지는 틱 */
const FOE_FADE = { rise: 8, fall: 24 }

export interface FieldPicker {
  /** 칸마다 그림의 세기 0~1을 채운다. 0이면 그리지 않는다 */
  update(fields: readonly FieldView[], seconds: number): Float32Array
}

/** 넘치면 남은 시간이 짧은 내 불부터 뺀다. 한 번 뺀 장판은 되살리지 않는다 */
export function createFieldPicker(): FieldPicker {
  const shown = new Float32Array(MAX_FIELDS)
  /** 빼기 시작했으면 남은 그림의 양, 아니면 1 */
  const kept = new Float32Array(MAX_FIELDS)
  const dropped = new Uint8Array(MAX_FIELDS)
  const soaked = new Float32Array(MAX_FIELDS)
  const gens = new Int32Array(MAX_FIELDS).fill(-1)
  return {
    update(fields, seconds) {
      const count = Math.min(fields.length, MAX_FIELDS)
      let drawn = 0
      shown.fill(0)
      for (let i = 0; i < count; i++) {
        if (!fields[i].alive) continue
        if (gens[i] !== fields[i].gen) {
          gens[i] = fields[i].gen
          kept[i] = 1
          dropped[i] = 0
          soaked[i] = fields[i].kind === 'oilPatch' ? 0 : 1
        }
        if (dropped[i] === 0) drawn += 1
      }
      for (; drawn > MAX_DRAWN; drawn--) {
        let pick = -1
        for (let i = 0; i < count; i++) {
          const { alive, owner, kind } = fields[i]
          if (!alive || dropped[i] === 1 || owner === 'enemy' || !isFire(kind)) continue
          if (pick < 0 || ticksLeft(fields[i]) < ticksLeft(fields[pick])) pick = i
        }
        if (pick < 0) break
        dropped[pick] = 1
      }
      for (let i = 0; i < count; i++) {
        if (!fields[i].alive) continue
        if (dropped[i] === 1) kept[i] = Math.max(kept[i] - seconds / DROP_SECONDS, 0)
        soaked[i] = Math.min(soaked[i] + seconds / SOAK_SECONDS, 1)
        shown[i] = kept[i] * soaked[i] * Math.min(ticksLeft(fields[i]) / DYING_TICKS, 1)
      }
      return shown
    },
  }
}

export interface Fields {
  update(
    fields: readonly FieldView[],
    seconds: number,
    isOnScreen: (x: number, z: number, radius: number) => boolean,
    foeFields?: FoeFields,
  ): void
  /** 그 자리가 장판의 불에서 받는 빛(E0의 배수, 최대 1.0). 겹쳐도 가장 큰 값이다 */
  fireAt(x: number, z: number): number
  dispose(): void
}

/** `sample`은 구운 빛(달빛 가시도, 가로등, 고정 불)을 읽는다 */
export function createFields(
  scene: Scene,
  shared: SharedUniforms,
  sample: (x: number, z: number, out: Float32Array) => void,
): Fields {
  const picker = createFieldPicker()
  const plateMaterial = createFieldMaterial(shared)
  const spriteMaterial = createFieldSpriteMaterial(shared)
  const dynamic = (
    geometry: InstancedBufferGeometry,
    name: string,
    count: number,
    size: number,
  ) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(count * size), size)
    attribute.setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  }
  const addMesh = (
    geometry: InstancedBufferGeometry,
    material: typeof plateMaterial,
    order: number,
  ) => {
    geometry.instanceCount = 0
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = order
    mesh.userData.look = 'marker'
    scene.add(mesh)
    return mesh
  }

  const plates = PLATE_SIZES.map((size) => {
    const { position, index } = buildPlateMesh(size)
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setIndex(new BufferAttribute(index, 1))
    const place = dynamic(geometry, 'iPlace', SLOTS, 4)
    const shape = dynamic(geometry, 'iShape', SLOTS, 4)
    const look = dynamic(geometry, 'iLook', SLOTS, 4)
    const light = dynamic(geometry, 'iBaked', SLOTS, 4)
    // 매질 고리보다 먼저 그려 아래에 깔린다(05의 13.1절)
    const mesh = addMesh(geometry, plateMaterial, 4.5)
    return { mesh, geometry, place, shape, look, light, attributes: [place, shape, look, light] }
  })
  const quad = new InstancedBufferGeometry()
  const corners = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0])
  quad.setAttribute('position', new BufferAttribute(corners, 3))
  quad.setIndex([0, 1, 2, 0, 2, 3])
  const sprite = dynamic(quad, 'iSprite', MAX_SPRITES, 4)
  const spriteLook = dynamic(quad, 'iLook', MAX_SPRITES, 2)
  const spriteLight = dynamic(quad, 'iBaked', MAX_SPRITES, 3)
  const spriteAttributes = [sprite, spriteLook, spriteLight]
  const spriteMesh = addMesh(quad, spriteMaterial, 9.5)

  const a = new Float32Array(SLOTS * 4)
  const b = new Float32Array(SLOTS * 4)
  /** 불인 칸의 순번과 세기 */
  const fireAts = new Int32Array(SLOTS)
  const firePowers = new Float32Array(SLOTS)
  let fireCount = 0
  const spot: PlateSpot = { size: 0, x: 0, z: 0 }

  const addSprite = (
    x: number,
    z: number,
    size: number,
    seed: number,
    power: number,
    puff: number,
  ) => {
    if (quad.instanceCount >= MAX_SPRITES) return
    sprite.setXYZW(quad.instanceCount, x, z, size, seed)
    spriteLook.setXY(quad.instanceCount, power, puff)
    spriteLight.setXYZ(
      quad.instanceCount,
      lights[lightAt],
      lights[lightAt + 1],
      lights[lightAt + 2],
    )
    quad.instanceCount += 1
  }
  /** 칸마다 가운데에서 읽은 구운 빛. 장판은 움직이지 않으므로 새로 깔릴 때만 읽는다 */
  const lights = new Float32Array(SLOTS * 3)
  /** 지금 조각을 세우는 장판의 빛이 든 자리 */
  let lightAt = 0
  const lightGens = new Int32Array(SLOTS).fill(-1)
  const sampled = new Float32Array(3)
  const readLight = (at: number, field: FieldView) => {
    if (lightGens[at] === field.gen) return
    lightGens[at] = field.gen
    const half = field.shape.kind === 'lane' ? field.shape.length / 2 : 0
    sample(
      field.x + half * Math.cos(field.facing),
      field.z + half * Math.sin(field.facing),
      sampled,
    )
    lights.set(sampled, at * 3)
  }

  /** 0~1. 자리는 칸과 순번으로만 정해져 프레임마다 같다 */
  const scatter = (field: number, i: number) => {
    const v = Math.sin(field * 127.1 + i * 311.7) * 43758.5453
    return v - Math.floor(v)
  }

  const addPlate = (at: number, field: FieldView, strength: number, border: number) => {
    const o = at * 4
    const x = a[o]
    const z = a[o + 1]
    const kind = a[o + 2]
    const size = b[o]
    const half = b[o + 1]
    const facing = b[o + 2]
    const isLane = field.shape.kind === 'lane'
    const reach = isFire(field.kind) ? GLOW_REACH : 0.2
    const endX = isLane ? x + Math.cos(facing) * size : x
    const endZ = isLane ? z + Math.sin(facing) * size : z
    const wide = (isLane ? half : size) + reach
    placePlate(
      Math.min(x, endX) - wide,
      Math.min(z, endZ) - wide,
      Math.max(x, endX) + wide,
      Math.max(z, endZ) + wide,
      spot,
    )
    const plate = plates[spot.size]
    const i = plate.geometry.instanceCount
    plate.geometry.instanceCount = i + 1
    plate.place.setXYZW(i, x, z, facing, kind)
    plate.shape.setXYZW(i, size, half, scatter(at, 0), field.owner === 'enemy' ? border : 0)
    plate.look.setXYZW(i, strength, KINDS[field.kind].index, spot.x, spot.z)
    plate.light.setXYZW(i, lights[at * 3], lights[at * 3 + 1], lights[at * 3 + 2], 0)
  }

  const addSprites = (at: number, field: FieldView, strength: number) => {
    const { shape, x, z, facing, kind } = field
    lightAt = at * 3
    const isPuff = kind === 'ashCloud'
    if (!isPuff && !isFire(kind)) return
    if (shape.kind === 'lane') {
      const count = Math.round(shape.length * 3)
      const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
      for (let i = 0; i < count; i++) {
        // 셋씩 모여 타오른다. 고르게 늘어서면 등불을 켠 줄로 보인다
        const group = (Math.floor(i / 3) + 0.5) / Math.ceil(count / 3)
        const along =
          Math.min(
            Math.max(group + (0.8 * (scatter(at, i) - 0.5)) / Math.ceil(count / 3), 0.02),
            0.98,
          ) * shape.length
        const across = (scatter(at, i + 50) - 0.5) * shape.width * 0.6
        const size = 0.2 + 0.32 * scatter(at, i + 100) ** 2
        const seed = scatter(at, i + 150)
        addSprite(
          x + along * cos - across * sin,
          z + along * sin + across * cos,
          size,
          seed,
          strength,
          0,
        )
      }
      return
    }
    const { radius } = shape
    const count = Math.round(radius * radius * (isPuff ? 2.5 : 4))
    for (let i = 0; i < count; i++) {
      const away = isPuff
        ? 0.8 * radius * Math.sqrt((i + 0.5) / count)
        : radius * (0.55 + 0.37 * Math.sqrt(scatter(at, i + 200)))
      const angle = i * GOLDEN + at
      const size = isPuff ? 0.9 + 0.3 * scatter(at, i) : 0.2 + 0.32 * scatter(at, i) ** 2
      const seed = scatter(at, i + 150)
      addSprite(
        x + away * Math.cos(angle),
        z + away * Math.sin(angle),
        size,
        seed,
        strength,
        isPuff ? 1 : 0,
      )
    }
  }

  /** 거리의 것 하나를 장판처럼 읽은 것. 객체를 다시 쓴다 */
  const borrowed = {
    ...{ alive: true, gen: 0, kind: 'firePool' as FieldKind, owner: 'enemy' as const },
    ...{ x: 0, z: 0, facing: 0, left01: 1, shape: { kind: 'circle' as const, radius: 1 } },
  }
  const lay = (
    at: number,
    field: FieldView,
    strength: number,
    isOnScreen: (x: number, z: number, radius: number) => boolean,
    border = 1,
  ) => {
    if (strength <= 0) return
    writeShape(field.shape, field.x, field.z, field.facing, 0, a, b, at)
    if (isFire(field.kind)) {
      fireAts[fireCount] = at
      firePowers[fireCount] = strength
      fireCount += 1
    }
    readLight(at, field)
    const size = field.shape.kind === 'lane' ? field.shape.length : field.shape.radius
    if (!isOnScreen(field.x, field.z, size + GLOW_REACH)) return
    addPlate(at, field, strength, border)
    addSprites(at, field, strength)
  }

  return {
    update(fields, seconds, isOnScreen, foeFields = []) {
      const shown = picker.update(fields, seconds)
      for (const { geometry } of plates) geometry.instanceCount = 0
      quad.instanceCount = 0
      fireCount = 0
      const count = Math.min(fields.length, MAX_FIELDS)
      for (let at = 0; at < count; at++) lay(at, fields[at], shown[at], isOnScreen)
      for (let i = 0; i < Math.min(foeFields.length, MAX_FOE_FIELDS); i++) {
        const { alive, gen, kind, x, z, radius, left, total } = foeFields[i]
        if (!alive) continue
        const { rise, fall } = FOE_FADE
        borrowed.kind = FOE_KINDS[kind]
        borrowed.gen = gen
        borrowed.x = x
        borrowed.z = z
        borrowed.shape.radius = radius
        const strength = Math.min((total - left + 1) / rise, left / fall, 1)
        lay(MAX_FIELDS + i, borrowed, strength, isOnScreen, kind === 'ratEmber' ? EMBER_BORDER : 1)
      }
      for (const { mesh, geometry, attributes } of plates) {
        mesh.visible = geometry.instanceCount > 0
        if (mesh.visible) for (const each of attributes) each.needsUpdate = true
      }
      spriteMesh.visible = quad.instanceCount > 0
      for (const each of spriteAttributes) {
        each.clearUpdateRanges()
        each.addUpdateRange(0, quad.instanceCount * each.itemSize)
        each.needsUpdate = spriteMesh.visible
      }
    },
    fireAt(x, z) {
      let most = 0
      for (let i = 0; i < fireCount; i++) {
        const away = Math.max(telegraphDistance(a, b, fireAts[i], x, z), 0)
        const t = Math.min(away / GLOW_REACH, 1)
        most = Math.max(most, firePowers[i] * (1 - t * t * (3 - 2 * t)))
      }
      return most
    },
    dispose() {
      plateMaterial.dispose()
      spriteMaterial.dispose()
      quad.dispose()
      scene.remove(spriteMesh)
      for (const { mesh, geometry } of plates) {
        geometry.dispose()
        scene.remove(mesh)
      }
    },
  }
}
