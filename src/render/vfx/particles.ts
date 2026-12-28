// 입자 풀(05의 13.5절). CPU는 태어날 때 한 번만 쓰고 움직임은 particle.vert가 만든다.
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
  type ShaderMaterial,
} from 'three'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createGlowMaterial, createMatterMaterial, GLOW, TINT } from '../materials/particle.ts'
import type { ParticleBurst, Quality, QuenchMoment, StrikeMoment } from '../types.ts'
import { AIR_COUNT } from './atmosphere.ts'

/** 화면 전체의 상한. 떠다니는 재(atmosphere.ts)의 몫이 들어 있다 */
export const PARTICLE_COUNT: Record<Quality, number> = { low: 600, medium: 1500, high: 3000 }
const MAX = PARTICLE_COUNT.high
/** 더하는 빛의 몫. 나머지는 알파다 */
const GLOW_SHARE = 1 / 3
/** 타격 핵은 덮여 사라지지 않게 자리를 따로 둔다 */
const MAX_CORES = 4
/** 구운 빛의 최댓값. 고정 불은 구운 몫 1.6과 장판의 몫 1.0의 합이다 */
const MAX_LAMP = 1.6
const MAX_FIRE = 2.6
/** 밝기는 8비트로 담는다. 더하는 빛의 최대 휘도다 */
const MAX_GLOW = 8

/** 셰이더(particle.vert)와 같은 번호 */
const SHAPE = { streak: 0, core: 1, spot: 2, chip: 3, puff: 4 } as const
const NAMES = ['pBirth', 'pMove', 'pLook', 'pColor', 'pBaked'] as const

type Kind = ParticleBurst['kind']
/** [가장 작은 값, 가장 큰 값] */
type Range = readonly [min: number, max: number]

interface Recipe {
  pool: 'glow' | 'matter'
  shape: number
  tints: readonly number[]
  /** glow는 휘도, matter는 불투명도 */
  bright: Range
  start: Range
  /** 끝 크기 ÷ 시작 크기 */
  grow: number
  gravity: number
  drag: number
  /** 수명 가운데 실제로 사는 비율 */
  life: Range
  /** ground: 지면을 따라 고르게 밀려난다. burst: 위로 튀며 흩어진다. rise: 제자리에서 솟는다 */
  motion: 'ground' | 'burst' | 'rise'
  /** 처음 오르는 속도(m/s) */
  lift: Range
  /** 지면을 따라 퍼질 때 앞날에 몰리는 정도. 0이면 고르게 깔린다 */
  front?: number
}

const RECIPES: Record<Kind, Recipe> = {
  spark: {
    pool: 'glow',
    shape: SHAPE.streak,
    tints: [GLOW.yellow, GLOW.yellow, GLOW.red],
    bright: [0.8, 2],
    start: [0.03, 0.05],
    grow: 0.4,
    gravity: 7,
    drag: 1.6,
    life: [0.5, 1],
    motion: 'burst',
    lift: [1.5, 4.5],
  },
  flame: {
    pool: 'glow',
    shape: SHAPE.spot,
    tints: [GLOW.yellow, GLOW.red],
    bright: [0.3, 0.8],
    start: [0.16, 0.3],
    grow: 0.3,
    gravity: 0,
    drag: 0.5,
    life: [0.4, 0.8],
    motion: 'rise',
    lift: [0.6, 1.4],
  },
  steam: {
    pool: 'matter',
    shape: SHAPE.puff,
    tints: [TINT.steam],
    bright: [0.08, 0.1],
    start: [1.27, 1.49],
    grow: 1.2,
    gravity: 0,
    drag: 9,
    life: [0.85, 1],
    motion: 'ground',
    lift: [0, 0.4],
    front: 0.45,
  },
  smoke: {
    pool: 'matter',
    shape: SHAPE.puff,
    tints: [TINT.smoke],
    bright: [0.12, 0.2],
    start: [0.4, 0.6],
    grow: 2.4,
    gravity: 0,
    drag: 0.8,
    life: [0.7, 1],
    motion: 'rise',
    lift: [0.5, 1],
  },
  rustChip: {
    pool: 'matter',
    shape: SHAPE.chip,
    tints: [TINT.rust, TINT.rust, TINT.shell],
    bright: [1, 1],
    start: [0.06, 0.13],
    grow: 1,
    gravity: 12,
    drag: 1.2,
    life: [0.6, 1],
    motion: 'burst',
    lift: [2.5, 6],
  },
  dust: {
    pool: 'matter',
    shape: SHAPE.puff,
    tints: [TINT.dust],
    bright: [0.1, 0.18],
    start: [0.3, 0.5],
    grow: 2,
    gravity: 0,
    drag: 7,
    life: [0.7, 1],
    motion: 'ground',
    lift: [0, 0.2],
  },
  ash: {
    pool: 'matter',
    shape: SHAPE.chip,
    tints: [TINT.ash],
    bright: [0.6, 0.9],
    start: [0.03, 0.05],
    grow: 1,
    gravity: 0.3,
    drag: 1.5,
    life: [0.7, 1],
    motion: 'burst',
    lift: [0.3, 1.2],
  },
  mudClod: {
    ...{ pool: 'matter', shape: SHAPE.chip, tints: [TINT.mud] },
    ...{ bright: [1, 1], start: [0.09, 0.2], grow: 0.8, gravity: 15, drag: 1 },
    ...{ life: [0.7, 1], motion: 'burst', lift: [2, 5] },
  },
  charBit: {
    ...{ pool: 'matter', shape: SHAPE.chip, tints: [TINT.char, TINT.char, TINT.ash] },
    ...{ bright: [0.9, 1], start: [0.04, 0.11], grow: 0.7, gravity: 8, drag: 2.2 },
    ...{ life: [0.6, 1], motion: 'burst', lift: [0.8, 3.4] },
  },
  iceShard: {
    ...{ pool: 'matter', shape: SHAPE.chip, tints: [TINT.ice] },
    ...{ bright: [0.8, 1], start: [0.05, 0.14], grow: 0.9, gravity: 14, drag: 0.8 },
    ...{ life: [0.6, 1], motion: 'burst', lift: [2.5, 6.5] },
  },
  splinter: {
    ...{ pool: 'matter', shape: SHAPE.chip, tints: [TINT.wood, TINT.wood, TINT.char] },
    ...{ bright: [1, 1], start: [0.06, 0.15], grow: 1, gravity: 12, drag: 1.2 },
    ...{ life: [0.6, 1], motion: 'burst', lift: [2, 5.5] },
  },
  // 찢긴 천 조각은 떠서 밀려간다
  rag: {
    ...{ pool: 'matter', shape: SHAPE.chip, tints: [TINT.cloth] },
    ...{ bright: [0.9, 1], start: [0.1, 0.22], grow: 1, gravity: 1.4, drag: 1.8 },
    ...{ life: [0.7, 1], motion: 'burst', lift: [1, 3.2] },
  },
}

/** 담금이 뿜는 것(04의 13.4절). 증기의 고리는 `ParticleBurst`가 따로 준다 */
const QUENCH = {
  jets: 16,
  sparks: 24,
  embers: 5,
  /** 땅을 훑으며 폭발 반경까지 달려 나가는 쇳불의 앞날 */
  front: [26, 12],
  /** 머리 위로 솟구치는 기둥 */
  column: 18,
  /** 느리게 내려앉는 불티. 암전 뒤의 어둠에 남는다 */
  drift: 12,
}

/** 때린 무게. 약공격 < 치명타 < 강공격과 담금의 차례로 커진다 */
export type StrikeWeight = 'light' | 'critical' | 'heavy'

/**
 * 무게마다 튀는 것. `core`와 `halo`는 핵과 번짐의 지름(m), `shine`은 불꽃의 밝기 배율이다.
 * 약공격과 치명타는 1초에 두 번 켜질 수 있어, 혼자서는 섬광의 넓이(반경 1.16 m의 원)에 이르지 않게 작다.
 * 강공격과 담금은 드물어 크게 둔다
 */
const STRIKES = {
  light: { sparks: 16, chips: 10, reach: 1, core: 0.5, halo: 0.5, shine: 0.25 },
  critical: { sparks: 18, chips: 16, reach: 1.1, core: 0.5, halo: 0.5, shine: 0.25 },
  heavy: { sparks: 26, chips: 16, reach: 1.33, core: 0.8, halo: 1.3, shine: 0.5 },
} as const
/**
 * 타격 핵의 밝기. 이보다 밝혀도 핵은 흰색 그대로이고 둘레의 블룸만 넓어진다.
 * 7이면 강공격 한 번이 한 틱에 섬광의 넓이에 이른다(06의 18.6절)
 */
const CORE_BRIGHT = 3.5
/** 핵이 없는 적중의 불꽃. 잇단 타격이 때마다 번쩍이지 않게 어둡다 */
const DIM_SHINE = 0.2
/** 시계가 허락하지 않은 바람의 줄기 */
const DIM_GUST = 0.2
/** 이 열기부터 완전 담금으로 본다. 끓음은 100에서만 열린다 */
const PERFECT_HEAT = 1000
/** 완전 담금의 둘째 겹이 뒤따르는 시간(초) */
const SECOND_DELAY = 0.12
const FRONT_DRAG = 7

/** 버퍼에 쓰기 전의 입자 하나 */
export interface Grain {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  start: number
  end: number
  bright: number
  tint: number
  seed: number
}

const JET_DRAG = 6
/** 박힌 자리에서 뭉클 솟는 김. 고리의 빈 가운데를 채운다. 높이 1.2 m, 합친 불투명도 35%의 안이다 */
export function* jetsOf(x: number, y: number, z: number, tick: number): Generator<Grain> {
  const rng = createRng(hash('jets', tick))
  for (let i = 0; i < QUENCH.jets; i++) {
    const angle = i * GOLDEN
    const reach = 1.3 * Math.sqrt((i + 0.5) / QUENCH.jets)
    const start = inRange(rng, [0.45, 0.6])
    yield {
      x,
      y: y + 0.3,
      z,
      vx: reach * JET_DRAG * Math.cos(angle),
      vy: JET_DRAG * inRange(rng, [0.1, 0.35]),
      vz: reach * JET_DRAG * Math.sin(angle),
      life: inRange(rng, [0.6, 1]),
      start,
      end: start * 1.8,
      bright: inRange(rng, [0.045, 0.062]),
      tint: TINT.steam,
      seed: nextFloat(rng),
    }
  }
}

/** 완전 담금의 둘째 증기. 첫 고리가 지나간 안쪽에서 한 박자 늦게 부푼다. 합친 불투명도 35%의 안이다 */
export function* secondVeilOf(
  x: number,
  y: number,
  z: number,
  radius: number,
  tick: number,
): Generator<Grain> {
  const rng = createRng(hash('veil', tick))
  const count = 22
  for (let i = 0; i < count; i++) {
    const angle = i * GOLDEN
    const start = inRange(rng, [0.8, 1.05])
    const reach = (0.68 * radius - start) * Math.sqrt((i + 0.5) / count)
    yield {
      x,
      y: y + 0.2,
      z,
      vx: reach * JET_DRAG * Math.cos(angle),
      vy: JET_DRAG * inRange(rng, [0.05, 0.25]),
      vz: reach * JET_DRAG * Math.sin(angle),
      life: inRange(rng, [0.7, 1]),
      start,
      end: start * 1.5,
      bright: inRange(rng, [0.034, 0.045]),
      tint: TINT.steam,
      seed: nextFloat(rng),
    }
  }
}

/** 연기 한 장이 맡는 넓이(m² ÷ π)의 기준. 반경 6 m에 60장이다 */
const FULL_AREA = 0.6
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const inRange = (rng: RngState, [min, max]: Range) => min + nextFloat(rng) * (max - min)

/** 묶음을 입자로 푼다. 같은 묶음은 언제나 같은 입자가 된다 */
export function* grainsOf(burst: DeepReadonly<ParticleBurst>): Generator<Grain> {
  const recipe = RECIPES[burst.kind]
  const rng = createRng(hash(burst.id, burst.kind, burst.bornTick))
  const seconds = burst.lifeTicks / TICKS_PER_SEC
  // 지면에 깔리는 연기는 넓이에 견준 장수만큼 옅게 한다. 겹친 불투명도가 묶음의 크기와 상관없이 같다
  const area = burst.radius ** 2 / Math.max(burst.count, 1)
  // 안쪽을 비운 넓이만큼 장수를 남겨 앞날이 짙은 고리로 만든다
  const front = recipe.front ?? 0
  const thin = recipe.motion === 'ground' ? Math.min(area / FULL_AREA, 1) : 1
  for (let i = 0; i < burst.count; i++) {
    const life = seconds * inRange(rng, recipe.life)
    const start = inRange(rng, recipe.start) * (burst.size ?? 1)
    const end = start * recipe.grow
    // 해바라기 배열. 뭉친 곳이 없어 겹치는 장수가 고르다
    const angle = i * GOLDEN + 0.6 * nextFloat(rng)
    const reach =
      Math.max(burst.radius - end / 2, 0) *
      Math.sqrt(front + (1 - front) * ((i + 0.5) / burst.count))
    const spread = 1 - Math.exp(-recipe.drag * life)
    const isRise = recipe.motion === 'rise'
    const speed = isRise ? 0 : (reach * recipe.drag) / spread
    const out = isRise ? reach : 0
    yield {
      x: burst.x + out * Math.cos(angle),
      y: burst.y,
      z: burst.z + out * Math.sin(angle),
      vx: speed * Math.cos(angle),
      vy: inRange(rng, recipe.lift),
      vz: speed * Math.sin(angle),
      life,
      start,
      end,
      bright: thin * inRange(rng, recipe.bright),
      tint: recipe.tints[Math.floor(nextFloat(rng) * recipe.tints.length)],
      seed: nextFloat(rng),
    }
  }
}

/** 구운 빛(달빛 가시도, 가로등, 고정 불)을 `out`에 쓴다 */
export type SampleLight = (x: number, z: number, out: Float32Array) => void

export interface Particles {
  /** 처음 보는 묶음이면 뿌린다 */
  show(bursts: DeepReadonly<ParticleBurst[]>): void
  /** 묶음 하나를 바로 뿌린다. 사건에서 만든 것은 이쪽으로 온다 */
  burst(burst: DeepReadonly<ParticleBurst>): void
  /**
   * 핵, 불꽃, 녹 조각. (dirX, dirZ)는 때린 방향의 단위 벡터다. 무거울수록 크고 오래 남는다.
   * `core`를 끄면 핵과 번짐 없이 어두운 불꽃과 조각만 튄다. 섬광 시계가 허락하지 않은 적중과 먼 적이다
   */
  strike(
    moment: DeepReadonly<StrikeMoment>,
    dirX: number,
    dirZ: number,
    weight?: StrikeWeight,
    core?: boolean,
    halo?: boolean,
  ): void
  /** 방패에 막혔다. 되튀는 흰 불똥뿐이다 */
  clang(moment: DeepReadonly<StrikeMoment>, dirX: number, dirZ: number): void
  /** 박힌 자리에서 솟는 김, 사방으로 튀는 쇳불, 식어 가는 불씨 */
  quench(moment: DeepReadonly<QuenchMoment>): void
  /**
   * 스킬의 바람. 부채꼴을 따라 뻗는 불꽃 줄기와 김이다. 360°면 고리가 된다.
   * `isBright`가 아니면 김 없이 어두운 줄기만 뻗는다
   */
  gust(
    moment: DeepReadonly<StrikeMoment>,
    facing: number,
    degrees: number,
    radius: number,
    isBright?: boolean,
  ): void
  setQuality(quality: Quality): void
  dispose(): void
}

interface Pool {
  write(grain: Grain, born: number, gravity: number, drag: number, shape: number): void
  resize(size: number): void
  dispose(): void
}

export function createParticles(
  scene: Scene,
  shared: SharedUniforms,
  sample: SampleLight,
  quality: Quality,
): Particles {
  const corners = new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
  const baked = new Float32Array(3)

  const createPool = (material: ShaderMaterial, max: number, order: number, look?: string) => {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', corners)
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    const attributes = NAMES.map((name) => {
      const isByte = name === 'pColor' || name === 'pBaked'
      const array = isByte ? new Uint8Array(max * 4) : new Float32Array(max * 4)
      const attribute = new InstancedBufferAttribute(array, 4, isByte)
      attribute.setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, attribute)
      return attribute
    })
    const [birth, move, form, tint, light] = attributes
    geometry.instanceCount = 0
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = order
    mesh.userData.look = look
    scene.add(mesh)
    let size = max
    let next = 0
    const pool: Pool = {
      write(grain, born, gravity, drag, shape) {
        const at = next
        next = (next + 1) % size
        const life = grain.life
        birth.setXYZW(at, grain.x, grain.y, grain.z, born)
        move.setXYZW(at, grain.vx, grain.vy, grain.vz, life)
        form.setXYZW(at, grain.start, grain.end, gravity, drag)
        const bright = material.defines?.ADDITIVE ? grain.bright / MAX_GLOW : grain.bright
        ;(tint.array as Uint8Array).set(
          [grain.tint, Math.round(bright * 255), shape, Math.floor(grain.seed * 255)],
          at * 4,
        )
        // 거의 다 밀려난 자리의 빛을 받는다
        const gone = (1 - Math.exp(-drag * life)) / drag
        sample(grain.x + grain.vx * gone, grain.z + grain.vz * gone, baked)
        ;(light.array as Uint8Array).set(
          [
            Math.round(255 * baked[0]),
            Math.round((255 * Math.min(baked[1], MAX_LAMP)) / MAX_LAMP),
            Math.round((255 * Math.min(baked[2], MAX_FIRE)) / MAX_FIRE),
            0,
          ],
          at * 4,
        )
        for (const each of attributes) {
          // 이어 쓰면 마지막 구간을 늘린다. 올릴 때 three가 비운다
          const last = each.updateRanges.at(-1)
          if (last && last.start + last.count === at * 4) last.count += 4
          else each.addUpdateRange(at * 4, 4)
          each.needsUpdate = true
        }
        geometry.instanceCount = Math.max(geometry.instanceCount, at + 1)
        mesh.visible = true
      },
      resize(count) {
        size = count
        next = Math.min(next, count) % count
        geometry.instanceCount = Math.min(geometry.instanceCount, count)
      },
      dispose() {
        geometry.dispose()
        scene.remove(mesh)
      },
    }
    return pool
  }

  const glowMaterial = createGlowMaterial(shared)
  const matterMaterial = createMatterMaterial(shared)
  const matter = createPool(matterMaterial, MAX * (1 - GLOW_SHARE), 9)
  const glow = createPool(glowMaterial, MAX * GLOW_SHARE, 10, 'marker')
  const cores = createPool(glowMaterial, MAX_CORES, 10.1, 'marker')
  let seen = new Set<number>()

  const setQuality = (next: Quality) => {
    const count = PARTICLE_COUNT[next]
    glow.resize(count * GLOW_SHARE)
    matter.resize(count - count * GLOW_SHARE - AIR_COUNT[next])
  }
  setQuality(quality)

  const spread = (burst: DeepReadonly<ParticleBurst>) => {
    const { pool, gravity, drag, shape } = RECIPES[burst.kind]
    const to = pool === 'glow' ? glow : matter
    const born = burst.bornTick / TICKS_PER_SEC
    for (const grain of grainsOf(burst)) to.write(grain, born, gravity, drag, shape)
  }

  return {
    burst: spread,
    show(bursts) {
      for (const burst of bursts) {
        if (seen.has(burst.id)) continue
        spread(burst)
        seen.add(burst.id)
      }
      // 사라진 묶음의 번호를 쌓아 두지 않는다
      if (seen.size > 2 * bursts.length + 16) seen = new Set(bursts.map((each) => each.id))
    },
    clang({ tick, x, y, z }, dirX, dirZ) {
      const born = tick / TICKS_PER_SEC
      const rng = createRng(hash('clang', tick, x, z))
      for (let i = 0; i < 14; i++) {
        // 판을 따라 좌우로 갈라지며 때린 쪽으로 되튄다
        const side = i % 2 === 0 ? 1 : -1
        const turn = side * inRange(rng, [1.5, 2.7])
        const speed = inRange(rng, [4, 11])
        const [c, s] = [Math.cos(turn), Math.sin(turn)]
        glow.write(
          {
            x,
            y,
            z,
            vx: speed * (dirX * c - dirZ * s),
            vy: inRange(rng, [0.5, 5]),
            vz: speed * (dirX * s + dirZ * c),
            life: inRange(rng, [0.1, 0.26]),
            start: 0.06,
            end: 0.02,
            bright: inRange(rng, [1.0, 2.0]),
            tint: i % 3 === 0 ? GLOW.yellow : GLOW.white,
            seed: nextFloat(rng),
          },
          born,
          9,
          5,
          SHAPE.streak,
        )
      }
      glow.write(
        {
          x: x - 0.1 * dirX,
          y,
          z: z - 0.1 * dirZ,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 5 / TICKS_PER_SEC,
          start: 0.4,
          end: 0.3,
          bright: 0.8,
          tint: GLOW.white,
          seed: nextFloat(rng),
        },
        born,
        0,
        1,
        SHAPE.spot,
      )
    },
    strike({ tick, x, y, z }, dirX, dirZ, weight = 'light', core = true, halo = true) {
      const born = tick / TICKS_PER_SEC
      const { sparks, chips, reach: big, ...size } = STRIKES[weight]
      const isLight = weight === 'light'
      const rng = createRng(core && isLight ? hash('strike', tick) : hash('strike', tick, x, z))
      const base = { x, y, z, seed: nextFloat(rng) }
      // 핵은 때리는 면과 적의 몸이 맞닿은 앞쪽에 뜬다. 메머리의 앞면을 덮지 않는다
      const contact = { ...base, x: x + 0.24 * dirX, y: y + 0.16, z: z + 0.24 * dirZ }
      if (core) {
        cores.write(
          {
            ...contact,
            vx: dirX * 0.01,
            vy: 0,
            vz: dirZ * 0.01,
            life: 5 / TICKS_PER_SEC,
            start: size.core,
            end: size.core,
            bright: CORE_BRIGHT,
            tint: GLOW.white,
          },
          born,
          0,
          1,
          SHAPE.core,
        )
      }
      /** 때린 방향에서 옆으로 `wide`까지 벌어진 수평 속도 */
      const aim = (wide: number, speed: number) => {
        const turn = wide * (2 * nextFloat(rng) - 1)
        const [c, s] = [Math.cos(turn), Math.sin(turn)]
        return { vx: speed * (dirX * c - dirZ * s), vz: speed * (dirX * s + dirZ * c) }
      }
      // 핵 둘레의 옅은 번짐. 여럿이 함께 켜지면 섬광의 넓이에 이르므로 한 틱에 하나만 켠다
      if (core && halo) {
        glow.write(
          {
            ...contact,
            vx: dirX * 0.01,
            vy: 0,
            vz: dirZ * 0.01,
            life: 9 / TICKS_PER_SEC,
            start: size.halo,
            end: 0.7 * size.halo,
            bright: 0.42,
            tint: GLOW.yellow,
          },
          born,
          0,
          1,
          SHAPE.spot,
        )
      }
      const shine = core ? size.shine : DIM_SHINE
      for (let i = 0; i < sparks; i++) {
        // 앞의 여섯은 때린 쪽으로 곧게, 나머지는 넓게 흩어져 떨어진다
        const lead = i < 6
        glow.write(
          {
            ...base,
            ...aim(lead ? 0.7 : 1.5, big * inRange(rng, lead ? [7, 13] : [2.5, 8])),
            vy: inRange(rng, lead ? [0, 4] : [1, 6.5]),
            life: inRange(rng, lead ? [0.12, 0.22] : [0.22, 0.42]),
            start: lead ? 0.085 : 0.055,
            end: 0.03,
            bright: shine * inRange(rng, lead ? [2.5, 4.5] : [1.2, 2.6]),
            tint: i % 3 === 2 ? GLOW.red : GLOW.yellow,
            seed: nextFloat(rng),
          },
          born,
          9,
          5,
          SHAPE.streak,
        )
      }
      for (let i = 0; i < chips; i++) {
        const chip = big * inRange(rng, [0.05, 0.09])
        matter.write(
          {
            ...base,
            ...aim(1, inRange(rng, [3, 7])),
            vy: inRange(rng, [0.5, 4]),
            life: (isLight ? 1 : 1.28) * inRange(rng, [0.28, 0.35]),
            start: chip,
            end: chip,
            bright: 1,
            tint: i % 2 === 0 ? TINT.rust : TINT.shell,
            seed: nextFloat(rng),
          },
          born,
          9.8,
          1.5,
          SHAPE.chip,
        )
      }
    },
    quench({ tick, x, y, z, heat, radius }) {
      const born = tick / TICKS_PER_SEC
      const rng = createRng(hash('quench', tick))
      const round = (speed: number) => {
        const angle = nextFloat(rng) * 2 * Math.PI
        return { vx: speed * Math.cos(angle), vz: speed * Math.sin(angle) }
      }
      for (const jet of jetsOf(x, y, z, tick)) matter.write(jet, born, 0, JET_DRAG, SHAPE.puff)
      for (let i = 0; i < QUENCH.sparks; i++) {
        glow.write(
          {
            x,
            y: y + 0.9,
            z,
            ...round(inRange(rng, [3, 12])),
            vy: inRange(rng, [1, 8]),
            life: inRange(rng, [0.25, 0.65]),
            start: 0.07,
            end: 0.03,
            bright: inRange(rng, [1.4, 4]),
            tint: i % 4 === 3 ? GLOW.red : GLOW.yellow,
            seed: nextFloat(rng),
          },
          born,
          10,
          3.5,
          SHAPE.streak,
        )
      }
      const perfect = heat >= PERFECT_HEAT
      if (perfect) {
        for (const puff of secondVeilOf(x, y, z, radius, tick)) {
          matter.write(puff, born + SECOND_DELAY, 0, JET_DRAG, SHAPE.puff)
        }
      }
      // 앞날은 폭발 반경에서 정확히 멎는다. 어디까지 맞았는지가 불빛의 고리로 읽힌다
      for (let wave = 0; wave < (perfect ? 2 : 1); wave++) {
        for (let i = 0; i < QUENCH.front[wave]; i++) {
          // 고르게 돌리면 시계 눈금으로 보인다. 뭉치고 성긴 데를 두고 셋에 하나만 끝까지 간다
          const angle = 2 * Math.PI * nextFloat(rng)
          const speed = radius * inRange(rng, i % 3 === 0 ? [0.92, 1] : [0.5, 0.9]) * FRONT_DRAG
          glow.write(
            {
              x: x + 0.3 * Math.cos(angle),
              y: y + inRange(rng, [0.12, 0.4]),
              z: z + 0.3 * Math.sin(angle),
              vx: speed * Math.cos(angle),
              vy: inRange(rng, [0.2, 0.9]),
              vz: speed * Math.sin(angle),
              life: inRange(rng, [0.2, 0.46]),
              start: inRange(rng, [0.045, 0.075]),
              end: 0.025,
              bright: inRange(rng, [0.8, 2.4]),
              tint: i % 5 === 0 ? GLOW.white : i % 5 === 1 ? GLOW.red : GLOW.yellow,
              seed: nextFloat(rng),
            },
            born + wave * SECOND_DELAY,
            0,
            FRONT_DRAG,
            SHAPE.streak,
          )
        }
      }
      for (let i = 0; i < QUENCH.column * (perfect ? 2 : 1); i++) {
        glow.write(
          {
            x,
            y: y + 0.6,
            z,
            ...round(inRange(rng, [0.3, 2.6])),
            vy: inRange(rng, [7, perfect ? 19 : 14]),
            life: inRange(rng, [0.35, 0.8]),
            start: 0.08,
            end: 0.03,
            bright: inRange(rng, [1.4, 3.4]),
            tint: i % 4 === 0 ? GLOW.white : GLOW.yellow,
            seed: nextFloat(rng),
          },
          born,
          13,
          2.6,
          SHAPE.streak,
        )
      }
      for (let i = 0; i < QUENCH.drift * (perfect ? 2 : 1); i++) {
        glow.write(
          {
            x,
            y: y + inRange(rng, [0.8, 2.2]),
            z,
            ...round(inRange(rng, [0.4, 1]) * radius * 0.9 * 2.2),
            vy: inRange(rng, [1.5, 4.5]),
            life: inRange(rng, [0.9, 1.7]),
            start: 0.055,
            end: 0.03,
            bright: inRange(rng, [0.9, 2.2]),
            tint: i % 2 === 0 ? GLOW.red : GLOW.yellow,
            seed: nextFloat(rng),
          },
          born,
          1.6,
          2.2,
          SHAPE.streak,
        )
      }
      for (let i = 0; i < QUENCH.embers; i++) {
        glow.write(
          {
            x,
            y: y + 0.9,
            z,
            ...round(0.6),
            vy: 0.4,
            life: inRange(rng, [0.3, 0.6]),
            start: 1.1,
            end: 0.5,
            bright: inRange(rng, [0.12, 0.22]),
            tint: i % 2 === 0 ? GLOW.yellow : GLOW.red,
            seed: nextFloat(rng),
          },
          born,
          0,
          2,
          SHAPE.spot,
        )
      }
    },
    gust({ tick, x, y, z }, facing, degrees, radius, isBright = true) {
      const born = tick / TICKS_PER_SEC
      const rng = createRng(hash('gust', tick, x, z))
      const half = (degrees * Math.PI) / 360
      const write = (
        pool: Pool,
        i: number,
        count: number,
        drag: number,
        reach: Range,
        shape: number,
        grain: Omit<Grain, 'x' | 'y' | 'z' | 'vx' | 'vz' | 'seed'>,
      ) => {
        // 고르게 펴되 조금씩 흩뜨린다. 부채꼴의 가장자리까지 닿아야 넓이가 읽힌다
        const at = facing + half * (((2 * i + 1) / count - 1) * 0.96 + inRange(rng, [-0.04, 0.04]))
        const speed = inRange(rng, reach) * (radius - 0.6) * drag
        const [c, s] = [Math.cos(at), Math.sin(at)]
        pool.write(
          {
            ...grain,
            x: x + 0.6 * c,
            y: y + inRange(rng, [-0.25, 0.25]),
            z: z + 0.6 * s,
            vx: speed * c,
            vz: speed * s,
            seed: nextFloat(rng),
          },
          born,
          0,
          drag,
          shape,
        )
      }
      for (let i = 0; i < 40; i++) {
        write(glow, (i * 17) % 40, 40, 5, [0.45, 1.05], SHAPE.streak, {
          vy: inRange(rng, [-0.6, 0.6]),
          life: inRange(rng, [0.22, 0.42]),
          start: 0.09,
          end: 0.03,
          bright: (isBright ? 1 : DIM_GUST) * inRange(rng, [0.8, 2]),
          tint: i % 3 === 0 ? GLOW.red : GLOW.yellow,
        })
      }
      if (!isBright) return
      for (let i = 0; i < 14; i++) {
        write(matter, (i * 5) % 14, 14, 6, [0.35, 0.9], SHAPE.puff, {
          vy: 0.3,
          life: inRange(rng, [0.4, 0.7]),
          start: 0.6,
          end: 1.7,
          bright: inRange(rng, [0.12, 0.18]),
          tint: TINT.steam,
        })
      }
    },
    setQuality,
    dispose() {
      for (const each of [glow, matter, cores]) each.dispose()
      glowMaterial.dispose()
      matterMaterial.dispose()
    },
  }
}
