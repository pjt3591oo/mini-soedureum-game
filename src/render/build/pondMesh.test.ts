import { describe, expect, test } from 'vitest'
import { moduleAt } from '../../data/world/structures.ts'
import { createRng } from '../../shared/rng.ts'
import { collidersOf } from '../../sim/world/collide.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import type { MeshBuilder, MeshData } from './meshBuilder.ts'
import { beam, box, brick, lathe, PondKit, prism } from './pondKit.ts'
import {
  buildPondMesh as build,
  gateArch,
  gateLeafPoses,
  gateSidePanels,
  POND_KINDS,
  POND_MODELS,
  POND_VARIANTS,
  type PondKind,
  type PondOptions,
  sizeOf,
} from './pondMesh.ts'

const buildPondMesh = (kind: PondKind, options: PondOptions = {}) =>
  build(kind, options, POND_PAINTS)

/** 높이 `from`~`to` 사이의 정점이 차지하는 상자 */
function bounds({ position }: MeshData, from = -9, to = 99) {
  const low = [99, 99, 99]
  const high = [-99, -99, -99]
  for (let i = 0; i < position.length; i += 3) {
    if (position[i + 1] < from || position[i + 1] > to) continue
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], position[i + axis])
      high[axis] = Math.max(high[axis], position[i + axis])
    }
  }
  return { low, high }
}

const triangles = ({ position }: MeshData) => position.length / 9

/** 닫힌 메시의 부피. 면이 안으로 뒤집혔으면 음수다 */
function volume({ position: p }: MeshData): number {
  let sum = 0
  for (let t = 0; t < p.length; t += 9) {
    sum +=
      p[t] * (p[t + 4] * p[t + 8] - p[t + 5] * p[t + 7]) -
      p[t + 1] * (p[t + 3] * p[t + 8] - p[t + 5] * p[t + 6]) +
      p[t + 2] * (p[t + 3] * p[t + 7] - p[t + 4] * p[t + 6])
  }
  return sum / 6
}

/** (x, y)를 지나 z축과 나란한 광선이 맞힌 삼각형 수 */
function hits({ position: p }: MeshData, x: number, y: number): number {
  let count = 0
  for (let t = 0; t < p.length; t += 9) {
    const side = (a: number, b: number) =>
      (p[t + b] - p[t + a]) * (y - p[t + a + 1]) - (p[t + b + 1] - p[t + a + 1]) * (x - p[t + a])
    const s = [side(0, 3), side(3, 6), side(6, 0)]
    if (s.every((each) => each > 0) || s.every((each) => each < 0)) count += 1
  }
  return count
}

/** `turn` 쪽에서 게임의 기울기로 내려다본 화면에서 뒷면이 맨 앞에 오는 비율 */
function backsSeen({ position: p }: MeshData, turn: number): number {
  const [c, s, down, flat] = [Math.cos(turn), Math.sin(turn), Math.sin(0.92), Math.cos(0.92)]
  /** 작은 소품은 촘촘히 재야 모서리에 걸린 점 하나가 비율을 흔들지 않는다 */
  const STEP = 0.02
  const front = new Map<number, { depth: number; isBack: boolean }>()
  /** 화면의 가로, 세로와 카메라에서 먼 정도 */
  const see = (i: number) => {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2]]
    const near = x * s + z * c
    return [(x * c - z * s) / STEP, (y * flat - near * down) / STEP, -y * down - near * flat]
  }
  for (let t = 0; t < p.length; t += 9) {
    const [a, b, d] = [see(t), see(t + 3), see(t + 6)]
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
    if (Math.abs(area) < 1e-6) continue
    const range = (axis: number) => [
      Math.ceil(Math.min(a[axis], b[axis], d[axis])),
      Math.floor(Math.max(a[axis], b[axis], d[axis])),
    ]
    const [[left, right], [low, high]] = [range(0), range(1)]
    for (let x = left; x <= right; x++) {
      for (let y = low; y <= high; y++) {
        const u = ((x - a[0]) * (d[1] - a[1]) - (y - a[1]) * (d[0] - a[0])) / area
        const v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area
        if (u < 0 || v < 0 || u + v > 1) continue
        const depth = a[2] + u * (b[2] - a[2]) + v * (d[2] - a[2])
        const key = x * 4096 + y
        const seen = front.get(key)
        if (!seen || depth < seen.depth - 1e-5) front.set(key, { depth, isBack: area < 0 })
      }
    }
  }
  return [...front.values()].filter(({ isBack }) => isBack).length / front.size
}

/** 발광이 있는 정점의 수와 부호 */
function glows({ normal }: MeshData) {
  let always = 0
  let byDistrict = 0
  for (let i = 3; i < normal.length; i += 4) {
    if (normal[i] > 0) always += 1
    if (normal[i] < 0) byDistrict += 1
  }
  return { always, byDistrict }
}

/** 종류마다 모든 상태와 변주 */
const each = (kind: PondKind, check: (mesh: MeshData, options: PondOptions) => void) => {
  for (const state of POND_MODELS[kind].states) {
    for (let variant = 0; variant < POND_VARIANTS; variant++) {
      check(buildPondMesh(kind, { state, variant }), { state, variant })
    }
  }
}

describe('못골의 도형', () => {
  const made = (draw: (kit: PondKit, mesh: MeshBuilder) => void) => {
    const kit = new PondKit(createRng(1))
    draw(kit, kit.of('stone'))
    return kit.build(POND_PAINTS)
  }
  test('면이 모두 바깥을 본다', () => {
    expect(volume(made((_, mesh) => box(mesh, [3, 2, 1], [1, 2, 3])))).toBeCloseTo(6, 4)
    const stone = volume(made((_, mesh) => brick(mesh, [3, 2, 1], [1, 2, 3])))
    expect(stone).toBeGreaterThan(5.7)
    expect(stone).toBeLessThan(6)
    const right = [
      [0, 0],
      [2, 0],
      [0, 1],
    ] as const
    expect(volume(made((_, mesh) => prism(mesh, right, 1, 4)))).toBeCloseTo(3, 4)
    const cone = [
      { y: 0, radius: 1 },
      { y: 3, radius: 0 },
    ]
    expect(volume(made((_, mesh) => lathe(mesh, 24, cone, { caps: 'both' })))).toBeCloseTo(3.1, 1)
    for (const to of [
      [1, 2, 3],
      [0, 5, 0],
      [0, -5, 0],
      [-4, 0, 1],
    ] as const) {
      const bar = made((kit) => beam(kit, 'stone', [0, 0, 0], to, [0.5, 0.2]))
      expect(volume(bar)).toBeCloseTo(Math.hypot(...to) * 0.1, 4)
    }
  })
})

describe('못골의 모델', () => {
  test.each(POND_KINDS)('%s은 삼각형 상한 안이고 같은 입력에 같은 메시가 나온다', (kind) => {
    each(kind, (mesh, options) => {
      expect(triangles(mesh)).toBeGreaterThan(20)
      expect(triangles(mesh)).toBeLessThanOrEqual(POND_MODELS[kind].budget)
      expect(mesh.position.every(Number.isFinite)).toBe(true)
      expect(buildPondMesh(kind, options)).toEqual(mesh)
    })
  })

  // 앞면만 그리므로, 카메라 쪽에서 처음 만나는 면이 등을 보이면 속이 비쳐 보인다
  test.each(POND_KINDS)('%s은 어느 쪽에서 내려다보아도 뒤집힌 면이 보이지 않는다', (kind) => {
    for (const state of POND_MODELS[kind].states) {
      const mesh = buildPondMesh(kind, { state })
      for (let i = 0; i < 4; i++)
        expect(backsSeen(mesh, 0.4 + (i * Math.PI) / 2)).toBeLessThan(0.004)
    }
  })

  // 허리 높이의 몸이 충돌체와 맞아야 허공에 막히거나 벽에 파묻히지 않는다. 발치의 돌은 뺀다
  const SOLID = POND_KINDS.filter((kind) => POND_MODELS[kind].solid !== 'none')
  test.each(SOLID)('%s의 몸은 표의 폭과 깊이를 벗어나지 않고 거의 채운다', (kind) => {
    const { width, height, depth } = sizeOf(kind)
    // 뒤로 기운 수차는 땅에 닿는 곳만 견준다
    const upTo = kind === 'waterWheel' || kind === 'greatWheel' ? 0.5 : 1.8
    each(kind, (mesh, { state }) => {
      const { high, low } = bounds(mesh, 0.36, upTo)
      const spare = 0.06
      expect(high[0]).toBeLessThan(width / 2 + spare)
      expect(-low[0]).toBeLessThan(width / 2 + spare)
      // 떨어진 종은 틀보다 두껍다. 싸움 중에만 그렇고 규칙은 틀의 기둥만 막는다
      const isFallen = state === 'fallen'
      if (!isFallen) expect(high[2]).toBeLessThan(depth / 2 + spare)
      // 열린 문짝과 뚜껑은 뒤로 나간다
      if (state !== 'open' && !isFallen) expect(-low[2]).toBeLessThan(depth / 2 + spare)
      const whole = bounds(mesh)
      expect(whole.high[0] - whole.low[0]).toBeGreaterThan(0.85 * width)
      if (state !== 'open') {
        // 불붙은 굴뚝은 불꽃이 아가리 위로 솟는다
        const flame = state === 'lit' && kind === 'chimney' ? 1 : 0
        expect(whole.high[1]).toBeLessThan(height + 0.06 + flame)
        expect(whole.high[1]).toBeGreaterThan(0.94 * height)
      }
    })
  })

  test('발치의 돌까지 넣어도 표의 크기에서 0.6 m 넘게 나가지 않는다', () => {
    for (const kind of POND_KINDS) {
      if (['waterWheel', 'greatWheel', 'coldLeaf', 'wedgeLeaf'].includes(kind)) continue
      const { width, depth } = sizeOf(kind)
      each(kind, (mesh, { state }) => {
        const { high, low } = bounds(mesh)
        expect(Math.max(high[0], -low[0])).toBeLessThan(width / 2 + 0.6)
        expect(high[2]).toBeLessThan(depth / 2 + 0.6)
        if (state !== 'open') expect(-low[2]).toBeLessThan(depth / 2 + 0.6)
      })
    }
  })

  test.each([
    ['plainWall', { width: 7, height: 3, depth: 0.8 }],
    ['brokenWallEnd', { width: 3, height: 2.4, depth: 0.8 }],
    ['railing', { width: 5, height: 0.8, depth: 0.4 }],
    ['steps', { width: 5, height: 0.5, depth: 1.2 }],
    ['jetty', { width: 3, height: 0.12, depth: 9 }],
    ['coldGate', { width: 6, height: 5.5, depth: 1 }],
    ['quenchVat', { width: 2.4, height: 0.9, depth: 2 }],
  ] as const)('%s은 준 크기로 늘어난다', (kind, size) => {
    const { low, high } = bounds(buildPondMesh(kind, { size }))
    expect(high[0] - low[0]).toBeGreaterThan(size.width * 0.9)
    expect(high[0] - low[0]).toBeLessThan(size.width + 1.1)
    expect(high[2] - low[2]).toBeGreaterThan(size.depth * 0.85)
    expect(high[2] - low[2]).toBeLessThan(size.depth + 1.1)
    if (kind !== 'jetty') expect(high[1]).toBeCloseTo(size.height, 0)
  })

  // 05의 11.8절. 앞을 가리는 돌은 한 덩이씩 통째로 빠진다
  test.each(['plainWall', 'brokenWallEnd', 'buttress'] as const)(
    '%s의 모든 면은 저마다 1.4 m를 넘지 않는 한 돌에 속한다',
    (kind) => {
      each(kind, ({ position, anchor }) => {
        const stones = new Map<string, { low: number; high: number }[]>()
        for (let i = 0; i < position.length / 3; i++) {
          expect(anchor[i * 4 + 3]).toBe(1)
          const key = [...anchor.subarray(i * 4, i * 4 + 3)].map((v) => v.toFixed(3)).join()
          const stone = stones.get(key) ?? [0, 1, 2].map(() => ({ low: 99, high: -99 }))
          stones.set(key, stone)
          stone.forEach((axis, k) => {
            axis.low = Math.min(axis.low, position[i * 3 + k])
            axis.high = Math.max(axis.high, position[i * 3 + k])
          })
        }
        expect(stones.size).toBeGreaterThan(8)
        for (const stone of stones.values()) {
          for (const { low, high } of stone) expect(high - low).toBeLessThanOrEqual(1.4)
        }
      })
    },
  )
})

describe('못골의 상태', () => {
  const { half } = gateArch(sizeOf('coldGate'))

  test('쇠문은 닫히면 막히고 열리면 문짝이 옆으로 비켜 구멍이 빈다', () => {
    for (const kind of ['coldGate', 'wedgeGate'] as const) {
      const [shut, open] = ['cold', 'open'].map((state) => buildPondMesh(kind, { state }))
      for (const x of [-1.5, -0.6, 0.6, 1.5]) {
        for (const y of [0.4, 1.33, 2.1]) {
          expect(hits(shut, x, y)).toBeGreaterThan(0)
          expect(hits(open, x, y)).toBe(0)
        }
      }
      // 설주 바깥은 열려도 서 있다
      expect(hits(open, half + 0.3, 1)).toBeGreaterThan(0)
    }
  })

  test('두 문짝은 닫히면 가운데에서 만나고 열리면 뒤로 간다', () => {
    const [left, right] = gateLeafPoses(5, 0)
    expect(left.x + half * Math.cos(left.turn)).toBeCloseTo(0, 6)
    expect(right.x + half * Math.cos(right.turn)).toBeCloseTo(0, 6)
    for (const pose of gateLeafPoses(5, 1)) {
      expect(pose.z + half * Math.sin(pose.turn)).toBeLessThan(-0.95 * half)
      expect(Math.abs(pose.x + half * Math.cos(pose.turn))).toBeGreaterThan(half - 0.01)
    }
  })

  test('쇠문의 열은 두드릴수록 넓어지고 식은 문에는 없다', () => {
    const spread = ['cold', 'warm', 'hot', 'bright'].map(
      (state) => glows(buildPondMesh('coldGate', { state })).always,
    )
    expect(spread[0]).toBe(0)
    for (let i = 1; i < spread.length; i++) expect(spread[i]).toBeGreaterThan(spread[i - 1])
    expect(glows(buildPondMesh('coldGate', { state: 'open' })).always).toBe(0)
  })

  test('등롱과 곁종은 구역의 불을 따르고 화로는 늘 켜져 있다', () => {
    expect(glows(buildPondMesh('lamp')).byDistrict).toBeGreaterThan(0)
    expect(glows(buildPondMesh('sideBellFrame')).byDistrict).toBeGreaterThan(0)
    expect(glows(buildPondMesh('brazier')).always).toBeGreaterThan(0)
    for (const kind of POND_KINDS) {
      const lit = ['lamp', 'sideBellFrame', 'brazier', 'coldGate', 'coldLeaf', 'wedge']
      lit.push('charKiln', 'chimney')
      lit.push('forgeShed', 'shopStall', 'packCart', 'storeHut', 'firepit', 'lanternRope')
      lit.push('cauldronRig', 'feastTable', 'loadWagon')
      lit.push('castWall', 'castShutter', 'meltRun', 'crucible', 'meltVat', 'moldRow')
      lit.push('chainHoist', 'delveMouth', 'siegeCart', 'rift', 'delveLift')
      lit.push('houseFront', 'shopFront', 'coldFlow', 'flowPillar', 'streetLamp', 'hangingBell')
      lit.push('belfry', 'streetMouth', 'streetStair', 'questBoard')
      lit.push('logHut')
      lit.push('ladleHouse', 'pipeFlare', 'scrapLine')
      lit.push('leeHouse', 'leeTent')
      lit.push('blastFurnace', 'campTent')
      if (lit.includes(kind)) continue
      each(kind, (mesh) => expect(glows(mesh)).toEqual({ always: 0, byDistrict: 0 }))
    }
  })

  test('곁종 틀의 구멍은 충돌체의 두 설주 사이와 같다', () => {
    const [left, right] = collidersOf(moduleAt('sideBellFrame', { x: 0, z: 0 }, 0))
    const mesh = buildPondMesh('sideBellFrame')
    const inner = Math.max(left.x + left.halfX, -(right.x - right.halfX))
    expect(inner).toBeCloseTo(-0.62, 6)
    // 종 밑은 비어 있고 설주는 막혀 있다
    expect(hits(mesh, 0.5, 0.8)).toBe(0)
    expect(hits(mesh, 0.76, 0.8)).toBeGreaterThan(0)
  })

  test('열린 상자는 뚜껑이 뒤로 젖혀져 속이 드러난다', () => {
    const [shut, open] = ['closed', 'open'].map((state) =>
      bounds(buildPondMesh('chest', { state })),
    )
    expect(shut.high[1]).toBeLessThan(0.76)
    expect(open.high[1]).toBeGreaterThan(1)
    expect(open.low[2]).toBeLessThan(shut.low[2] - 0.1)
  })

  test('빈 통은 겉면이 내려가고, 고르고 난 시렁에는 방울이 없다', () => {
    const count = (kind: PondKind, state: string) => triangles(buildPondMesh(kind, { state }))
    expect(count('rattleRack', 'taken')).toBeLessThan(count('rattleRack', 'full') - 200)
    expect(buildPondMesh('quenchVat', { state: 'empty' })).not.toEqual(buildPondMesh('quenchVat'))
  })

  test('창살은 문의 양옆을 틈 없이 채우고 열리면 발목 아래로 내려간다', () => {
    for (const total of [7, 10]) {
      for (const { x, width } of gateSidePanels(total)) {
        expect(Math.abs(x) - width / 2).toBeCloseTo(2.5, 6)
        expect(Math.abs(x) + width / 2).toBeCloseTo(total / 2, 6)
        const size = { width }
        const { low, high } = bounds(buildPondMesh('gateGrille', { size }))
        expect(high[0] - low[0]).toBeCloseTo(width, 1)
        expect(bounds(buildPondMesh('gateGrille', { size, state: 'open' })).high[1]).toBeLessThan(
          0.2,
        )
      }
    }
    expect(gateSidePanels(5)).toEqual([])
  })

  test('쐐기는 빈 자리, 끼운 것, 박힌 것의 높이가 다르고 달굴수록 빛난다', () => {
    const top = (state: string) => bounds(buildPondMesh('wedge', { state })).high[1]
    expect(top('socket')).toBeLessThan(0.25)
    expect(top('cold')).toBeCloseTo(1.6, 1)
    expect(top('driven')).toBeLessThan(0.6)
    const lit = ['cold', 'warm', 'hot', 'bright'].map(
      (state) => glows(buildPondMesh('wedge', { state })).always,
    )
    expect(lit[0]).toBe(0)
    for (let i = 1; i < lit.length; i++) expect(lit[i]).toBeGreaterThan(lit[i - 1])
  })

  test('숯가마는 불이 남은 것만 아궁이가 빛난다', () => {
    const glow = (state: string) => glows(buildPondMesh('charKiln', { state }))
    expect(glow('cold')).toEqual({ always: 0, byDistrict: 0 })
    expect(glow('lit').always).toBeGreaterThan(0)
    expect(glow('lit').byDistrict).toBe(0)
  })

  test('굴뚝은 불붙은 것만 끝이 빛나고 불빛은 구역의 등과 상관없다', () => {
    expect(glows(buildPondMesh('chimney'))).toEqual({ always: 0, byDistrict: 0 })
    const lit = glows(buildPondMesh('chimney', { state: 'lit' }))
    expect(lit.always).toBeGreaterThan(0)
    expect(lit.byDistrict).toBe(0)
  })

  test('쐐기문은 박은 수만큼 쐐기 자리가 튀어나와 찬다', () => {
    const front = (state: string, low: number) =>
      bounds(buildPondMesh('wedgeLeaf', { state }), low + 0.1, low + 0.65).high[2]
    const filled = ['cold', 'one', 'two', 'three'].map((state) =>
      [0.55, 1.5, 2.45].map((y) => front(state, y) > front('cold', y) + 0.05),
    )
    expect(filled).toEqual([
      [false, false, false],
      [true, false, false],
      [true, true, false],
      [true, true, true],
    ])
  })

  test('숲의 덤불은 무릎보다 낮다', () => {
    expect(bounds(buildPondMesh('waterReed', { state: 'char' })).high[1]).toBeLessThan(0.55)
  })

  test('모르는 상태는 알린다', () => {
    expect(() => buildPondMesh('chest', { state: 'ajar' })).toThrow('ajar')
  })
})
