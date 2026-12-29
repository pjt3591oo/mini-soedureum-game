// 모형을 우리 뼈대에 맞춘다: 손가락을 말아 쥐이고, 뼈 52개를 16개로 모으고, 삼각형을 줄인다.
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import {
  SKIN_BONES,
  type SkinHeader,
  VERTEX_BYTES,
} from '../../src/render/actors/skins/skinList.ts'
import { type Body, createFinder, type Lookup, lookup } from './bake.ts'
import { type Mat, multiply, type Source } from './glb.ts'
import { normalsOf, remesh } from './remesh.ts'
import { unwrap } from './unwrap.ts'

type Vec = [number, number, number]
type SkinBone = (typeof SKIN_BONES)[number]

/** 모형의 +z(앞), -x(오른쪽)를 우리 +x, +z로 돌린다 */
const toGame = (x: number, y: number, z: number): Vec => [z, y, -x]
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (v: Vec): Vec => {
  const long = Math.hypot(...v) || 1
  return [v[0] / long, v[1] / long, v[2] / long]
}
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

const OWNER: readonly [RegExp, string][] = [
  [/^Hips$/, 'hips'],
  [/^Spine$/, 'spine'],
  [/^(Spine[12]|.*Shoulder|Neck|Backpack.*)$/, 'chest'],
  [/^Head/, 'head'],
  [/ForeArm$/, 'lowerArm'],
  [/Arm$/, 'upperArm'],
  [/Hand/, 'hand'],
  [/UpLeg$/, 'thigh'],
  [/Leg$/, 'shin'],
  [/(Foot|Toe)/, 'foot'],
]
function boneOf(name: string): number {
  const side = name.startsWith('Right') ? 'R' : name.startsWith('Left') ? 'L' : ''
  const kind = OWNER.find(([test]) => test.test(name))?.[1]
  if (!kind) throw new Error(`모르는 뼈 ${name}`)
  const isLimb = !['hips', 'spine', 'chest', 'head'].includes(kind)
  return SKIN_BONES.indexOf(`${kind}${isLimb ? side : ''}` as SkinBone)
}

/** 축 `axis`를 `at`을 지나 돌리는 행렬 */
function turnAt(at: Vec, axis: Vec, angle: number): Float64Array {
  const [x, y, z] = axis
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const k = 1 - c
  const m = [
    ...[c + x * x * k, y * x * k + z * s, z * x * k - y * s, 0],
    ...[x * y * k - z * s, c + y * y * k, z * y * k + x * s, 0],
    ...[x * z * k + y * s, y * z * k - x * s, c + z * z * k, 0],
  ]
  const move = [0, 1, 2].map((r) => at[r] - (m[r] * at[0] + m[4 + r] * at[1] + m[8 + r] * at[2]))
  return Float64Array.from([...m, ...move, 1])
}

/** 마디마다 더 굽는 각. 자루를 쥔 주먹이다 */
const CURL = { finger: [0.95, 1.25, 0.8], thumb: [0.35, 0.5, 0.6] }
/** 손가락 관절을 손바닥 쪽으로 만다. 모형은 두 팔을 벌리고 섰다 */
function curl(source: Source): Mat[] {
  const at = new Map(source.names.map((name, i) => [name, i]))
  const placeOf = (i: number): Vec => [
    source.world[i][12],
    source.world[i][13],
    source.world[i][14],
  ]
  const out: Mat[] = source.skinning.map((m) => m.slice())
  for (const side of ['Right', 'Left']) {
    const spot = (name: string): Vec | null => {
      const i = at.get(`${side}Hand${name}`)
      return i === undefined ? null : placeOf(i)
    }
    const [wrist, middle, index, pinky] = ['', 'Middle1', 'Index1', 'Pinky1'].map(spot)
    if (!wrist || !middle || !index || !pinky) continue
    const along = unit(minus(middle, wrist))
    const facing = cross(along, minus(pinky, index))
    const palm = unit(side === 'Right' ? facing : [-facing[0], -facing[1], -facing[2]])
    for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      const [root, tip] = [spot(`${finger}1`), spot(`${finger}3`)]
      if (!root || !tip) continue
      // 손가락은 손바닥 쪽으로 말리고, 엄지는 그 위를 덮는다
      const isThumb = finger === 'Thumb'
      const axis = unit(cross(isThumb ? unit(minus(tip, root)) : along, palm))
      let turned: Mat | null = null
      for (const joint of [1, 2, 3]) {
        const i = at.get(`${side}Hand${finger}${joint}`)
        if (i === undefined) continue
        const own = turnAt(placeOf(i), axis, (isThumb ? CURL.thumb : CURL.finger)[joint - 1])
        turned = turned ? multiply(turned, own) : own
        out[i] = multiply(turned, source.skinning[i])
      }
    }
  }
  return out
}

export interface Shaped {
  header: Omit<SkinHeader, 'images'>
  lods: { vertices: Uint8Array; index: Uint16Array }[]
  /** 새 그림의 화소마다 본디 그림에서 읽을 자리 */
  lookup: Lookup
  charts: number
}

/** 관절의 자리와 그 뼈의 축. skeleton.ts의 뼈와 같은 뜻이라 자세를 그대로 입힌다 */
function jointsOf(source: Source): number[][] {
  const at = new Map(source.names.map((name, i) => [name, i]))
  const place = (name: string): Vec => {
    const i = at.get(name)
    if (i === undefined) throw new Error(`${name} 뼈가 없다`)
    const m = source.world[i]
    return toGame(m[12], m[13], m[14])
  }
  const middle = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const straight = (p: Vec) => [...p, 1, 0, 0, 0, 1, 0, 0, 0, 1]
  /** +y는 몸 쪽으로, +x는 앞을 본다 */
  const limb = (from: Vec, to: Vec) => {
    const y = unit(minus(from, to))
    const along = y[0]
    const x = unit([1 - y[0] * along, -y[1] * along, -y[2] * along])
    return [...from, ...x, ...y, ...cross(x, y)]
  }
  const sided = (side: 'Right' | 'Left') => {
    const [arm, elbow, wrist, knuckle] = ['Arm', 'ForeArm', 'Hand', 'HandMiddle1'].map((name) =>
      place(`${side}${name}`),
    )
    const [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map((name) => place(`${side}${name}`))
    return {
      arm: [limb(arm, elbow), limb(elbow, wrist), limb(wrist, knuckle)],
      leg: [limb(hip, knee), limb(knee, ankle), straight(ankle)],
      hip,
    }
  }
  const [right, left] = [sided('Right'), sided('Left')]
  return [
    straight(middle(right.hip, left.hip)),
    straight(place('Spine')),
    straight(place('Spine2')),
    straight(place('Neck')),
    ...right.arm,
    ...left.arm,
    ...right.leg,
    ...left.leg,
  ]
}

/** 다시 뜬 겉의 점마다 법선과 뼈의 무게를 본디 겉에서 옮긴다 */
function dress(
  high: Body,
  extra: Float32Array,
  width: number,
  position: Float32Array,
  index: Uint32Array,
) {
  const facing = normalsOf(position, index)
  const { search, share } = createFinder(high)
  const out = new Float32Array((position.length / 3) * width)
  const q = new Float64Array(3)
  const n = new Float64Array(3)
  for (let i = 0; i < position.length / 3; i++) {
    q.set(position.subarray(i * 3, i * 3 + 3))
    n.set(facing.subarray(i * 3, i * 3 + 3))
    const hit = search(q, n)
    out.set(facing.subarray(i * 3, i * 3 + 3), i * width)
    if (hit < 0) {
      out[i * width + 3] = 1
      continue
    }
    for (let k = 3; k < width; k++) {
      for (let v = 0; v < 3; v++) {
        out[i * width + k] += extra[high.index[hit * 3 + v] * width + k] * share[v]
      }
    }
  }
  return out
}

/** 얼굴과 손은 그림에서 크게 편다 */
const LARGER: Partial<Record<SkinBone, number>> = { head: 1.5, handR: 1.1, handL: 1.1 }

export async function shape(
  source: Source,
  targets: readonly [number, number],
  side: number,
  /** 겉을 다시 뜨는 격자의 한 칸(m) */
  cell: number,
): Promise<Shaped> {
  await MeshoptSimplifier.ready
  const count = source.position.length / 3
  const matrices = curl(source)
  const owner = source.names.map(boneOf)
  const position = new Float32Array(count * 3)
  // 줄일 때 지키는 것: 법선과 뼈의 무게
  const width = 3 + SKIN_BONES.length
  const extra = new Float32Array(count * width)
  for (let i = 0; i < count; i++) {
    const p = [0, 0, 0]
    const n = [0, 0, 0]
    const o = i * 3
    const [x, y, z] = [source.position[o], source.position[o + 1], source.position[o + 2]]
    const [a, b, c] = [source.normal[o], source.normal[o + 1], source.normal[o + 2]]
    for (let k = 0; k < 4; k++) {
      const w = source.weights[i * 4 + k]
      if (w === 0) continue
      const joint = source.joints[i * 4 + k]
      const m = matrices[joint]
      for (let r = 0; r < 3; r++) {
        p[r] += w * (m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r])
        n[r] += w * (m[r] * a + m[4 + r] * b + m[8 + r] * c)
      }
      extra[i * width + 3 + owner[joint]] += w
    }
    position.set(toGame(p[0], p[1], p[2]), i * 3)
    extra.set(unit(toGame(n[0], n[1], n[2])), i * width)
  }
  const low: Vec = [Infinity, Infinity, Infinity]
  const top: Vec = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i])
    top[i % 3] = Math.max(top[i % 3], position[i])
  }
  const size = minus(top, low)
  const normals = (from: Float32Array, stride: number) => {
    const out = new Float32Array((from.length / stride) * 3)
    for (let i = 0; i < out.length / 3; i++) {
      out.set(from.subarray(i * stride, i * stride + 3), i * 3)
    }
    return out
  }
  const high: Body = { position, normal: normals(extra, width), uv: source.uv, index: source.index }
  const net = remesh(high, cell)
  const welded = { ...net, extra: dress(high, extra, width, net.position, net.index) }
  const reduce = (
    index: Uint32Array,
    at: Float32Array,
    more: Float32Array,
    stride: number,
    weights: number[],
    target: number,
  ) =>
    index.length <= target * 3
      ? index
      : MeshoptSimplifier.simplifyWithAttributes(
          ...([index, at, 3, more, stride, weights, null, target * 3, 1] as const),
        )[0]
  const near = reduce(
    ...([welded.index, welded.position, welded.extra, width] as const),
    [0.4, 0.4, 0.4, ...SKIN_BONES.map(() => 0.2)],
    targets[0],
  )
  const weightOf = (i: number) =>
    SKIN_BONES.reduce(
      (sum, bone, k) => sum + welded.extra[i * width + 3 + k] * (LARGER[bone] ?? 1),
      0,
    )
  const opened = unwrap(welded.position, near, side, weightOf)
  // 뼈의 무게 앞에 uv를 끼운다
  const wide = width + 2
  const at = new Float32Array(opened.origin.length * 3)
  const more = new Float32Array(opened.origin.length * wide)
  opened.origin.forEach((old, i) => {
    at.set(welded.position.subarray(old * 3, old * 3 + 3), i * 3)
    more.set(welded.extra.subarray(old * width, old * width + 3), i * wide)
    more.set(opened.uv.subarray(i * 2, i * 2 + 2), i * wide + 3)
    more.set(welded.extra.subarray(old * width + 3, (old + 1) * width), i * wide + 5)
  })
  const distant = reduce(
    ...([opened.index, at, more, wide] as const),
    [0.3, 0.3, 0.3, 0.6, 0.6, ...SKIN_BONES.map(() => 0.2)],
    targets[1],
  )
  const lods = [opened.index, distant].map((each) => pack(each.slice(), at, more, wide, low, size))
  const thin: Body = {
    position: at,
    normal: normals(more, wide),
    uv: opened.uv,
    index: opened.index,
  }
  return {
    header: {
      joints: jointsOf(source).map((each) => each.map((v) => Math.round(v * 1e5) / 1e5)),
      height: top[1],
      from: low,
      size,
      lods: lods.map(({ vertices, index: each }) => ({
        vertices: vertices.length / VERTEX_BYTES,
        indices: each.length,
      })),
    },
    lods,
    lookup: lookup(high, thin, side),
    charts: opened.charts,
  }
}

function pack(
  index: Uint32Array,
  position: Float32Array,
  extra: Float32Array,
  width: number,
  from: Vec,
  size: Vec,
): Shaped['lods'][number] {
  const [remap, unique] = MeshoptSimplifier.compactMesh(index)
  if (unique > 65535) throw new Error('점이 너무 많다')
  const vertices = new Uint8Array(unique * VERTEX_BYTES)
  const view = new DataView(vertices.buffer)
  for (let i = 0; i < remap.length; i++) {
    const to = remap[i]
    if (to >= unique) continue
    const o = to * VERTEX_BYTES
    for (let k = 0; k < 3; k++) {
      // 다시 뜬 겉은 본디 크기를 조금 벗어날 수 있다
      const share = Math.min(Math.max((position[i * 3 + k] - from[k]) / size[k], 0), 1)
      view.setUint16(o + k * 2, Math.round(65535 * share), true)
      view.setInt8(o + 8 + k, Math.round(127 * extra[i * width + k]))
    }
    for (let k = 0; k < 2; k++) {
      const uv = Math.min(Math.max(extra[i * width + 3 + k], 0), 1)
      view.setUint16(o + 12 + k * 2, Math.round(65535 * uv), true)
    }
    const most = SKIN_BONES.map((_, bone) => ({ bone, w: extra[i * width + 5 + bone] }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 4)
    const total = most.reduce((sum, { w }) => sum + w, 0)
    let left = 255
    most.forEach(({ bone, w }, k) => {
      const share = k === 3 ? left : Math.min(Math.round((255 * w) / total), left)
      left -= share
      view.setUint8(o + 16 + k, bone)
      view.setUint8(o + 20 + k, share)
    })
    if (left > 0) view.setUint8(o + 20, view.getUint8(o + 20) + left)
  }
  return { vertices, index: Uint16Array.from(index) }
}
