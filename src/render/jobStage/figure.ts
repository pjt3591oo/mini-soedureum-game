// 인물 하나를 메시 하나로 묶는다. 파트마다의 행렬은 정점 셰이더의 유니폼이다. 넷이 한 화면에 서므로 그리기 네 번이면 된다.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Mesh,
  type ShaderMaterial,
  Vector4,
} from 'three'
import type { JobId } from '../../shared/jobs.ts'
import { PALETTE, writePart } from '../actors/partPool.ts'
import { chainPose, FULL_CHAINS, swungChain } from '../actors/rigs/chainer.ts'
import { bodyOf, JOB_CLOTH, type RigPart, type Visual } from '../actors/rigs.ts'
import { BONE_STRIDE, BONES, type Pose, solveSkeleton } from '../actors/skeleton.ts'
import { ROW_FLOATS, ROW_TEXELS, writeSkin } from '../actors/skins/fit.ts'
import { SKIN_BONES } from '../actors/skins/skinList.ts'
import type { SkinModel } from '../actors/skins/skinStore.ts'
import { createWardrobe } from '../actors/skins/wardrobe.ts'
import { type Cloth, copyCloth, createSkirt } from '../actors/skirt.ts'
import { TINT_RANGE } from '../build/partBuilder.ts'
import { buildPartMesh, isHotShape } from '../build/partMesh.ts'
import { ALBEDO } from '../materials/palette.ts'
import type { Rgb } from '../post/toneMap.ts'
import { STAGE_HEAD } from './stances.ts'

/** 한 벌이 쓰는 파트의 상한. 셰이더의 배열 길이다 */
export const PARTS = 48

/** 인스턴스가 주던 색(rigs의 tint)을 정점에 굽는다. 넷째 법선 칸에는 달아오르는 무기인지를 적는다 */
export function mergeParts(parts: readonly RigPart[], job: JobId): BufferGeometry {
  const meshes = parts.map((part) => buildPartMesh(part.shape, PALETTE, 'full'))
  const count = meshes.reduce((sum, { position }) => sum + position.length / 3, 0)
  const position = new Float32Array(count * 3)
  const normal = new Int8Array(count * 4)
  const color = new Uint8Array(count * 4)
  const soft = new Int8Array(count * 4)
  const index = new Float32Array(count)
  let from = 0
  meshes.forEach((mesh, i) => {
    const { tint, color: own, rough, shape } = parts[i]
    const given: Rgb =
      own ?? (tint === 'upper' ? (JOB_CLOTH[job] ?? ALBEDO.playerCloth) : ALBEDO.trousers)
    const long = mesh.position.length / 3
    position.set(mesh.position, from * 3)
    normal.set(mesh.normal, from * 4)
    color.set(mesh.color, from * 4)
    soft.set(mesh.smooth, from * 4)
    index.fill(i, from, from + long)
    for (let k = from; k < from + long; k++) {
      const amount = normal[k * 4 + 3] / 127
      if (amount > 0) {
        for (let c = 0; c < 3; c++) {
          const mine = (color[k * 4 + c] / 255) ** 2
          const mixed =
            amount > 0.99 ? mine * TINT_RANGE * given[c] : mine + (given[c] - mine) * amount
          color[k * 4 + c] = Math.round(255 * Math.sqrt(Math.min(mixed, 1)))
        }
        color[k * 4 + 3] = Math.round(255 * (rough ?? 0.9))
      }
      normal[k * 4 + 3] = isHotShape(shape) ? 127 : 0
    }
    from += long
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aNormal', new BufferAttribute(normal, 4, true))
  geometry.setAttribute('aColor', new BufferAttribute(color, 4, true))
  geometry.setAttribute('aSoft', new BufferAttribute(soft, 4, true))
  geometry.setAttribute('aPart', new BufferAttribute(index, 1))
  return geometry
}

export const partRows = () => Array.from({ length: PARTS * 3 }, () => new Vector4())
type Rows = ReturnType<typeof partRows>

const world = new Float32Array(16)
function writeRows(
  rows: Rows,
  parts: readonly (RigPart | null)[],
  bones: Float32Array,
  x: number,
  z: number,
  facing: number,
): void {
  parts.forEach((part, i) => {
    if (part) writePart(part, bones, x, 0, z, facing, world)
    else world.fill(0)
    for (let r = 0; r < 3; r++) {
      rows[i * 3 + r].set(world[r], world[4 + r], world[8 + r], part ? world[12 + r] : -50)
    }
  })
}

/** 자락의 정점을 지금 뼈대에 맞춰 고치는 함수 */
function clothOf(visual: Visual, geometry: BufferGeometry): () => void {
  if (!visual.skirt) return () => {}
  const skirt = createSkirt(visual.skirt, visual, PALETTE)
  const place = geometry.getAttribute('position') as BufferAttribute
  const turns = ['aNormal', 'aSoft'].map((name) => geometry.getAttribute(name) as BufferAttribute)
  const all = [place, ...turns]
  for (const each of all) each.setUsage(DynamicDrawUsage)
  const hems: { part: RigPart; rest: Cloth; from: number; count: number }[] = []
  let from = 0
  for (const part of visual.parts) {
    const { position, normal, smooth } = buildPartMesh(part.shape, PALETTE, 'full')
    const count = position.length / 3
    if (part.drapes) {
      hems.push({ part, rest: copyCloth(position, [normal, smooth]), from, count })
    }
    from += count
  }
  const position = place.array as Float32Array
  const normals = turns.map(({ array }) => array as Int8Array)
  return () => {
    skirt.solve(bones)
    for (const each of all) each.clearUpdateRanges()
    for (const hem of hems) {
      skirt.bend(hem.part, hem.rest, { position, normals, from: hem.from })
      for (const each of all) {
        each.addUpdateRange(hem.from * each.itemSize, hem.count * each.itemSize)
        each.needsUpdate = true
      }
    }
  }
}

const bones = new Float32Array(BONES.length * BONE_STRIDE)
const strand = new Float32Array(BONES.length * BONE_STRIDE)

export interface Figure {
  readonly meshes: readonly Mesh[]
  /** 지금 자세로 놓는다. 때리는 끝의 자리를 `tip`에 적는다 */
  place(pose: Pose, x: number, z: number, facing: number, tip: Vector4): void
  dispose(): void
}

const skinRow = new Float32Array(ROW_FLOATS)
/** 모형의 뼈 행렬을 유니폼에 옮긴다. 뼈마다 행 셋이라 파트와 같은 배열을 쓴다 */
function writeBones(rows: Rows): void {
  for (let i = 0; i < SKIN_BONES.length; i++) {
    for (let r = 0; r < 3; r++) rows[i * 3 + r].fromArray(skinRow, (i * ROW_TEXELS + r) * 4)
  }
}
function skinMesh({ near }: SkinModel, material: ShaderMaterial) {
  const geometry = new BufferGeometry()
  for (const [name, each] of Object.entries(near.attributes)) {
    // 무대가 닫히면 버퍼를 지운다. 게임의 몸이 쓰는 것과 나눠 갖지 않는다
    geometry.setAttribute(name, each.clone())
  }
  geometry.setIndex(near.index.clone())
  return new Mesh(geometry, material)
}

/** `materialOf`는 파트의 행렬을 든 재질을 만든다. 몸, 모형, 사슬이 따로 하나씩 쓴다 */
export function createFigure(
  job: JobId,
  worn: SkinModel | null,
  materialOf: (rows: Rows, worn: SkinModel | null) => ShaderMaterial,
): Figure {
  const wardrobe = createWardrobe()
  if (worn) wardrobe.open([[worn.id, worn.header]])
  const visual: Visual = wardrobe.player(bodyOf(job, STAGE_HEAD), job)
  const hot = visual.parts.findIndex(({ shape }) => isHotShape(shape))
  const bodyRows = partRows()
  const made = [new Mesh(mergeParts(visual.parts, job), materialOf(bodyRows, null))]
  // 추는 넓적추 한 벌(FULL_CHAINS의 첫째)이다. 마디가 남으면 접어 감춘다
  const chain = job === 'job.chain' ? FULL_CHAINS[0].parts : null
  const chainRows = chain && partRows()
  const cloth = clothOf(visual, made[0].geometry)
  if (chain && chainRows) made.push(new Mesh(mergeParts(chain, job), materialOf(chainRows, null)))
  const skinRows = worn && partRows()
  if (worn && skinRows) made.push(skinMesh(worn, materialOf(skinRows, worn)))
  for (const mesh of made) mesh.frustumCulled = false
  return {
    meshes: made,
    place(pose, x, z, facing, tip) {
      solveSkeleton(visual.frame, pose, bones)
      writeRows(bodyRows, visual.parts, bones, x, z, facing)
      cloth()
      if (visual.skin && skinRows) {
        writeSkin(visual.skin, bones, x, 0, z, facing, 1, skinRow, 0)
        writeBones(skinRows)
      }
      let rows = bodyRows
      let at = hot
      let ahead = 0.1
      if (chain && chainRows) {
        const shown = swungChain(pose, bones, STAGE_HEAD)
        solveSkeleton(shown.frame, chainPose, strand)
        // 마디는 앞에서부터 채우고 추는 맨 끝이다
        const links = shown.parts.length - 1
        const laid = chain.map((part, i) =>
          i < links ? shown.parts[i] : i === chain.length - 1 ? part : null,
        )
        writeRows(chainRows, laid, strand, x, z, facing)
        rows = chainRows
        at = chain.length - 1
        ahead = 0.3
      }
      if (at < 0) return
      const [a, b, c] = [rows[at * 3], rows[at * 3 + 1], rows[at * 3 + 2]]
      // 추는 +x, 메머리는 가운데 높이, 나머지는 +y로 뻗는다
      const [px, py] = chain ? [ahead, 0] : job === 'job.quencher' ? [0, 0.84] : [0, 0.34]
      tip.x = a.x * px + a.y * py + a.w
      tip.y = b.x * px + b.y * py + b.w
      tip.z = c.x * px + c.y * py + c.w
    },
    dispose() {
      for (const mesh of made) {
        mesh.geometry.dispose()
        ;(mesh.material as ShaderMaterial).dispose()
      }
    },
  }
}
