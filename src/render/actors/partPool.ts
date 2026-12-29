// 형상마다 InstancedMesh 하나를 두고 화면 안의 개체를 앞에서부터 채운다(05의 11.3절).
// 외곽선과 실루엣은 대상 개체만 담은 목록을 따로 쓴다.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Scene,
  type ShaderMaterial,
} from 'three'
import {
  buildPartMesh,
  isFolkShape,
  isHotShape,
  type PartPalette,
  SHAPE_IDS,
  type ShapeId,
} from '../build/partMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { type CharacterMaterials, createCharacterMaterials } from '../materials/character.ts'
import { ALBEDO, FOE_PAINTS, FOLK_PAINTS } from '../materials/palette.ts'
import type { Rgb } from '../post/toneMap.ts'
import type { ContourPass } from './contourPass.ts'
import { folkRoom } from './rigs/folk.ts'
import {
  isDraped,
  isPlayerUpper,
  RIG_IDS,
  type RigPart,
  roomFor,
  SWELL,
  usesOf,
  type Visual,
  visualsOf,
} from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Pose, solveSkeleton } from './skeleton.ts'
import { ROW_FLOATS, writeSkin } from './skins/fit.ts'
import type { SkinId } from './skins/skinList.ts'
import { paintOf, skinRoom } from './skins/skinPaint.ts'
import { createSkinRows } from './skins/skinRows.ts'
import type { SkinModel } from './skins/skinStore.ts'
import { type Cloth, copyCloth, createSkirt, type Skirt, type SkirtSpec } from './skirt.ts'

const MAX_ENEMIES = 248
/** 외곽선이나 실루엣을 함께 두를 수 있는 개체 수 */
const MAX_OVERLAID = 64
/** 모형을 입은 몸이 한 화면에 설 수 있는 수 */
const SKIN_ROWS = MAX_ENEMIES + 16

export const PALETTE: PartPalette = {
  shell: ALBEDO.shellUpper,
  iron: ALBEDO.iron,
  cloth: ALBEDO.playerCloth,
  leather: ALBEDO.leather,
  ironArm: ALBEDO.ironArm,
  brass: ALBEDO.brass,
  wood: ALBEDO.wood,
  folk: FOLK_PAINTS,
  foes: FOE_PAINTS,
}

/** 개체 하나의 모습. 프레임마다 고쳐 쓰는 한 벌이다 */
export interface ActorLook {
  /** 룩 검사가 개체를 가르는 번호. 플레이어 0, 적은 칸 + 1 */
  entity: number
  upper: Rgb
  upperRough: number
  lower: Rgb
  lowerRough: number
  /** 균열 발광 0~1 */
  crack: number
  /** 백색 섬광 0~0.65 */
  flash: number
  /** 다리에 앉은 재 0~1 */
  ash: number
  /** 처형 맥동 */
  ready: boolean
  /** 달빛 가시도, 가로등, 고정 불 */
  baked: Float32Array
  /** 가려졌을 때 비칠 색. 없으면 비치지 않는다 */
  silhouette: Rgb | null
  /** 적의 몸에 가려진 자리에 비칠 윤곽의 색. 없으면 비치지 않는다 */
  veil: Rgb | null
  /** 외곽선 두께(출력 px). 0이면 두르지 않는다 */
  outlinePx: number
  /** 남은 외피판의 수와, 새로 돋는 판이 자란 정도 0~1 */
  plates: number
  plateGrown: number
  /** 발을 가운데로 키운 배율. 정예가 1.3이다 */
  size: number
  /** 떼에서 먼 몸. 성긴 껍데기로 그린다 */
  far: boolean
}

export interface ShapeBase {
  full: Record<string, BufferAttribute>
  shell: Record<string, BufferAttribute>
}

interface Layer {
  mesh: InstancedMesh
  color: InstancedBufferAttribute
  state: InstancedBufferAttribute
  baked: InstancedBufferAttribute
  /** 발이 놓인 높이(m) */
  foot: InstancedBufferAttribute
}

export interface PartPool {
  readonly materials: CharacterMaterials
  /** 형상의 정점. 부서지는 조각과 잔상이 함께 쓴다 */
  readonly bases: Readonly<Record<ShapeId, ShapeBase>>
  /** 마지막으로 놓은 개체의 뼈(몸의 좌표) */
  readonly bones: Float32Array
  /** 받은 모형을 그릴 층을 만든다. 셰이더는 부르는 쪽이 미리 엮는다 */
  addSkins(models: readonly SkinModel[]): void
  begin(): void
  add(
    visual: Visual,
    pose: Pose,
    x: number,
    y: number,
    z: number,
    facing: number,
    look: ActorLook,
    /** 그리지 않을 파트. 깨져 없어진 방패다 */
    without?: ShapeId | null,
  ): void
  finish(): void
  dispose(): void
}

const upload = (attribute: InstancedBufferAttribute, count: number) => {
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0, count * attribute.itemSize)
  attribute.needsUpdate = true
}
const byte = (value: number) => Math.round(255 * Math.min(Math.max(value, 0), 1))

/** 파트 하나의 월드 행렬 16칸. (x, y, z)는 발이 놓인 자리다 */
export function writePart(
  part: RigPart,
  bones: Float32Array,
  x: number,
  y: number,
  z: number,
  facing: number,
  world: Float32Array,
  /** 옆으로, 그리고 위아래로 늘이는 배율 */
  wide = 1,
  tall = 1,
): void {
  const cos = Math.cos(facing)
  const sin = Math.sin(facing)
  const o = BONE_INDEX[part.bone] * BONE_STRIDE
  for (let axis = 0; axis < 3; axis++) {
    const s = (part.scale ? part.scale[axis] : 1) * (axis === 1 ? tall : wide)
    let bx = bones[o + axis * 3]
    let by = bones[o + axis * 3 + 1]
    let bz = bones[o + axis * 3 + 2]
    if (part.basis) {
      const a = part.basis[axis * 3]
      const b = part.basis[axis * 3 + 1]
      const c = part.basis[axis * 3 + 2]
      bx = bones[o] * a + bones[o + 3] * b + bones[o + 6] * c
      by = bones[o + 1] * a + bones[o + 4] * b + bones[o + 7] * c
      bz = bones[o + 2] * a + bones[o + 5] * b + bones[o + 8] * c
    }
    bx *= s
    bz *= s
    world[axis * 4] = bx * cos - bz * sin
    world[axis * 4 + 1] = by * s
    world[axis * 4 + 2] = bx * sin + bz * cos
  }
  let px = bones[o + 9]
  let py = bones[o + 10]
  let pz = bones[o + 11]
  if (part.at) {
    const ax = part.at[0]
    const ay = part.at[1]
    const az = part.at[2]
    px += bones[o] * ax + bones[o + 3] * ay + bones[o + 6] * az
    py += bones[o + 1] * ax + bones[o + 4] * ay + bones[o + 7] * az
    pz += bones[o + 2] * ax + bones[o + 5] * ay + bones[o + 8] * az
  }
  world[12] = x + px * cos - pz * sin
  world[13] = y + py
  world[14] = z + px * sin + pz * cos
  world[15] = 1
}

/** 놓은 파트를 발이 놓인 자리에서 키운다 */
export function resize(world: Float32Array, x: number, y: number, z: number, size: number): void {
  for (let i = 0; i < 11; i++) world[i] *= size
  world[12] = x + (world[12] - x) * size
  world[13] = y + (world[13] - y) * size
  world[14] = z + (world[14] - z) * size
}

export function createPartPool(
  scene: Scene,
  shared: SharedUniforms,
  outlineColor: Rgb,
  readable: boolean,
  contour: ContourPass,
): PartPool {
  const materials = createCharacterMaterials(shared, readable)

  const createLayer = (
    base: Record<string, BufferAttribute>,
    material: ShaderMaterial,
    count: number,
    order: number,
    look: string,
    part: number,
    index: BufferAttribute | null = null,
  ): Layer => {
    const geometry = new BufferGeometry()
    geometry.setIndex(index)
    for (const [name, attribute] of Object.entries(base)) geometry.setAttribute(name, attribute)
    const add = (name: string, attribute: InstancedBufferAttribute) => {
      attribute.setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, attribute)
      return attribute
    }
    const bytes = () => new InstancedBufferAttribute(new Uint8Array(count * 4), 4, true)
    const mesh = new InstancedMesh(geometry, material, count)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    mesh.userData.look = look
    mesh.userData.part = part
    mesh.count = 0
    mesh.visible = false
    scene.add(mesh)
    return {
      mesh,
      // 외곽선과 실루엣의 색은 1을 넘는다
      color: add(
        'iColor',
        look === 'actor' ? bytes() : new InstancedBufferAttribute(new Float32Array(count * 4), 4),
      ),
      state: add('iState', bytes()),
      baked: add('iBaked', new InstancedBufferAttribute(new Float32Array(count * 4), 4)),
      foot: add('iFoot', new InstancedBufferAttribute(new Float32Array(count), 1)),
    }
  }

  const bases = {} as Record<ShapeId, ShapeBase>
  /** 옷자락의 처음 정점과, 자세마다 고쳐 쓰는 버퍼. 몸, 외곽선, 윤곽 밑그림이 저마다 갖는다 */
  const cloths = new Map<
    ShapeId,
    { rest: Cloth; position: BufferAttribute; normals: BufferAttribute[] }[]
  >()
  const addCloth = (shape: ShapeId, position: BufferAttribute, normals: BufferAttribute[]) => {
    for (const each of [position, ...normals]) each.setUsage(DynamicDrawUsage)
    const rest = copyCloth(
      position.array as Float32Array,
      normals.map(({ array }) => array as Int8Array),
    )
    const all = cloths.get(shape) ?? []
    all.push({ rest, position, normals })
    cloths.set(shape, all)
  }
  const shapes = Object.fromEntries(
    SHAPE_IDS.map((shape) => {
      const attributesOf = (detail: 'full' | 'shell') => {
        const { position, normal, color, smooth } = buildPartMesh(shape, PALETTE, detail)
        return {
          position: new BufferAttribute(position, 3),
          aNormal: new BufferAttribute(normal, 4, true),
          aColor: new BufferAttribute(color, 4, true),
          aSmooth: new BufferAttribute(smooth, 4, true),
        }
      }
      const base = attributesOf('full')
      // 외곽선과 실루엣은 윤곽만 쓴다. 몸의 메시를 다시 그리면 삼각형이 두 배가 된다
      const shell = attributesOf('shell')
      bases[shape] = { full: base, shell }
      const perPlayer = usesOf(shape, 'player')
      const isCloth = isDraped(shape)
      if (isCloth) {
        for (const { position, aNormal, aSmooth } of [base, shell]) {
          addCloth(shape, position, [aNormal, aSmooth])
        }
      }
      const isUpper =
        isPlayerUpper(shape) ||
        RIG_IDS.some((rig) =>
          visualsOf(rig).some(({ parts }) =>
            parts.some((part) => part.shape === shape && part.isUpper),
          ),
        )
      const count = roomFor(shape, MAX_ENEMIES) + folkRoom(shape) + perPlayer
      const overlaid = Math.max(roomFor(shape, MAX_OVERLAID) + perPlayer, 1)
      const { body, hotTool, silhouette, veil, outline } = materials
      const part = isUpper ? 1 : 0
      const own = createLayer(base, isHotShape(shape) ? hotTool : body, count, 8, 'actor', part)
      if (!isFolkShape(shape)) {
        const { position } = buildPartMesh(shape, PALETTE, 'trace')
        const trace = new BufferAttribute(position, 3)
        if (isCloth) addCloth(shape, trace, [])
        contour.add(own.mesh, trace)
      }
      // 떼의 먼 몸. 윤곽 밑그림도 같은 껍데기를 써야 테두리가 맞는다
      const enemies = roomFor(shape, MAX_ENEMIES)
      const far = enemies > 0 ? createLayer(shell, body, enemies, 8, 'actor', part) : null
      if (far) contour.add(far.mesh, shell.position)
      return [
        shape,
        {
          body: own,
          far,
          silhouette: createLayer(shell, silhouette, overlaid, 6, 'overlay', part),
          outline: createLayer(shell, outline, overlaid, 7, 'overlay', part),
          // 적의 몸을 다 그린 뒤에 덮는다. 플레이어만 쓴다
          veil: createLayer(shell, veil, Math.max(perPlayer, 1), 8.5, 'overlay', part),
        },
      ]
    }),
  ) as Record<
    ShapeId,
    { body: Layer; far: Layer | null; silhouette: Layer; outline: Layer; veil: Layer }
  >
  const layers = Object.values(shapes).flatMap((each) =>
    Object.values(each).filter((layer) => layer !== null),
  )

  /** 화면의 모형마다 한 줄 */
  const rows = createSkinRows(SKIN_ROWS)
  let row = 0
  const skins = new Map<SkinId, Record<'body' | 'far' | 'silhouette' | 'outline' | 'veil', Layer>>()
  const plainBones = new Float32Array(BONES.length * BONE_STRIDE)
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  const world = new Float32Array(16)
  const skirts = new Map<SkirtSpec, Skirt>()
  /** 자락이 있는 몸은 한 화면에 하나라, 형상의 버퍼를 바로 고친다 */
  const hang = (visual: Visual): Skirt | null => {
    if (!visual.skirt) return null
    let skirt = skirts.get(visual.skirt)
    if (!skirt) {
      skirt = createSkirt(visual.skirt, visual, PALETTE)
      skirts.set(visual.skirt, skirt)
    }
    skirt.solve(bones)
    return skirt
  }

  const put = (layer: Layer, look: ActorLook, y: number, rgb: Rgb, w: number, sheer: boolean) => {
    const { mesh, color, state, baked, foot } = layer
    const at = mesh.count
    if (at >= mesh.instanceMatrix.count) return
    mesh.count = at + 1
    ;(mesh.instanceMatrix.array as Float32Array).set(world, at * 16)
    const o = at * 4
    if (sheer) {
      color.array.set(rgb, o)
      color.array[o + 3] = w
    } else {
      for (let c = 0; c < 3; c++) color.array[o + c] = byte(Math.sqrt(rgb[c]))
      color.array[o + 3] = byte(w)
    }
    state.array[o] = byte(look.crack)
    state.array[o + 1] = byte(look.flash)
    state.array[o + 2] = byte(look.ash)
    state.array[o + 3] = look.entity
    baked.array.set(look.baked, o)
    baked.array[o + 3] = look.ready ? 1 : 0
    foot.array[at] = y
  }

  const addSkin = (
    visual: Visual,
    pose: Pose,
    x: number,
    y: number,
    z: number,
    facing: number,
    look: ActorLook,
  ) => {
    const { skin } = visual
    const own = skin && skins.get(skin.id)
    if (!skin || !own || row >= rows.count) return
    let from = bones
    if (skin.plain) {
      solveSkeleton(skin.plain, pose, plainBones)
      from = plainBones
    }
    writeSkin(skin, from, x, y, z, facing, look.size, rows.data, row * ROW_FLOATS)
    world.fill(0)
    world[12] = row
    world[15] = 1
    row += 1
    put(look.far ? own.far : own.body, look, y, skin.tint, 0, false)
    if (look.silhouette) put(own.silhouette, look, y, look.silhouette, 0.4, true)
    if (look.veil) put(own.veil, look, y, look.veil, 1, true)
    if (look.outlinePx > 0) put(own.outline, look, y, outlineColor, look.outlinePx, true)
  }

  return {
    materials,
    bases,
    bones,
    addSkins(models) {
      const { silhouette, outline, veil } = materials.skinOverlays(rows.texture)
      for (const model of models) {
        const { near, far } = model
        const count = skinRoom(model.id, MAX_ENEMIES)
        const some = Math.min(count, MAX_OVERLAID)
        const body = materials.skin(paintOf(model), rows.texture)
        const layer = (
          { attributes, index }: typeof near,
          material: ShaderMaterial,
          room: number,
          order: number,
          look: string,
        ) => createLayer({ ...attributes }, material, room, order, look, 1, index)
        const made = {
          body: layer(near, body, count, 8, 'actor'),
          far: layer(far, body, count, 8, 'actor'),
          silhouette: layer(far, silhouette, some, 6, 'overlay'),
          outline: layer(far, outline, some, 7, 'overlay'),
          veil: layer(far, veil, 1, 8.5, 'overlay'),
        }
        contour.addSkin(made.body.mesh, rows.texture)
        contour.addSkin(made.far.mesh, rows.texture)
        skins.set(model.id, made)
        layers.push(...Object.values(made))
      }
    },
    begin() {
      row = 0
      for (const { mesh } of layers) mesh.count = 0
    },
    add(visual, pose, x, y, z, facing, look, without = null) {
      solveSkeleton(visual.frame, pose, bones)
      if (visual.skin) addSkin(visual, pose, x, y, z, facing, look)
      const skirt = hang(visual)
      for (const part of visual.parts) {
        if (part.shape === without) continue
        if (skirt && part.drapes) {
          for (const { rest, position, normals } of cloths.get(part.shape) ?? []) {
            skirt.bend(part, rest, {
              position: position.array as Float32Array,
              normals: normals.map(({ array }) => array as Int8Array),
              from: 0,
            })
            for (const each of [position, ...normals]) each.needsUpdate = true
          }
        }
        const isPlate = part.plate !== undefined
        if (isPlate && (part.plate as number) >= look.plates) continue
        // 가장 나중에 돋은 판만 자라는 중이다
        const grown = isPlate ? look.plateGrown : 1
        const wide = part.swells ? 1 + pose[SWELL] : grown
        const tall = part.stretch === undefined ? grown : 1 + pose[part.stretch]
        writePart(part, bones, x, y, z, facing, world, wide, tall)
        if (look.size !== 1) resize(world, x, y, z, look.size)
        const own = shapes[part.shape]
        const isUpper = part.tint === 'upper'
        put(
          (look.far && own.far) || own.body,
          look,
          y,
          part.color ?? (isUpper ? look.upper : look.lower),
          part.rough ?? (isUpper ? look.upperRough : look.lowerRough),
          false,
        )
        if (look.silhouette) put(own.silhouette, look, y, look.silhouette, 0.4, true)
        if (look.veil) put(own.veil, look, y, look.veil, 1, true)
        if (look.outlinePx > 0) put(own.outline, look, y, outlineColor, look.outlinePx, true)
      }
    },
    finish() {
      if (row > 0) rows.texture.needsUpdate = true
      for (const { mesh, color, state, baked, foot } of layers) {
        mesh.visible = mesh.count > 0
        if (!mesh.visible) continue
        upload(mesh.instanceMatrix, mesh.count)
        upload(color, mesh.count)
        upload(state, mesh.count)
        upload(baked, mesh.count)
        upload(foot, mesh.count)
      }
    },
    dispose() {
      materials.dispose()
      rows.texture.dispose()
      for (const { mesh } of layers) {
        mesh.geometry.dispose()
        mesh.dispose()
        scene.remove(mesh)
      }
    },
  }
}
