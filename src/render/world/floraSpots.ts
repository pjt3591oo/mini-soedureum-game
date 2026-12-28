// 풀과 나무가 서는 자리(04의 9.7절). 자리와 땅만으로 정해져 늘 같은 자리에 같은 포기가 선다. 막지 않는 그림이다.
// 키 큰 것은 걸을 수 없는 자리에만, 걸을 수 있는 자리에는 무릎 높이까지만 선다.

import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { hash } from '../../shared/hash.ts'
import type { RegionId } from '../../shared/ids.ts'
import { toRadians } from '../../shared/math.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { FloraKind } from '../build/floraMesh.ts'
import type { Rgb } from '../post/toneMap.ts'

/** 한꺼번에 정하는 정사각형의 한 변(m) */
export const FLORA_TILE = 8

export interface FloraLand {
  /** 걸을 수 있는 땅, 액체, 그 밖의 막힌 땅 */
  stateAt(x: number, z: number): 'open' | 'wet' | 'solid'
  /** `under`는 거리와 굴의 바닥이다 */
  regionAt(x: number, z: number): RegionId | 'under' | null
  /** 돌길의 가장자리까지의 거리(m). 길 안이 음수다 */
  pavedAt(x: number, z: number): number
  /** 시설과 터의 둘레에서 남기는 몫 0~1. 0이면 놓지 않는다 */
  keptAt(x: number, z: number): number
  heightAt(x: number, z: number): number
  /** 칸 안에 놓인 채움 돌의 가운데. 막힌 자리라 나무가 돌 틈을 뚫고 자란다 */
  readonly rubble: readonly Readonly<Vec2>[]
  /** 걷는 땅에 줄기가 선 나무(data/world/wayTrees.ts). 빼지도 옮기지도 않고 그대로 그린다 */
  readonly trunks: readonly Readonly<Vec2 & { isBare: boolean }>[]
}

export interface FloraSpot {
  kind: FloraKind
  /** 같은 종류의 몇째 벌인가를 고르는 난수 0~1 */
  variant: number
  x: number
  y: number
  z: number
  turn: number
  tint: Rgb
  high: number
  wide: number
  /** 품질의 밀도가 이보다 낮으면 뺀다. 큰 나무는 늘 0이다 */
  rank: number
}

type Mix = readonly (readonly [kind: FloraKind, weight: number])[]
interface Growth {
  /** 0.5 m 칸 하나에 포기가 설 확률 */
  density: number
  mix: Mix
  /** 풀이 마른 정도에 따라 두 색 사이에서 고른다(알베도) */
  tints: readonly [Rgb, Rgb]
  high: number
  /** 막힌 땅의 2.7 m 칸마다 큰 것이 설 확률 */
  tall: number
  tallMix: Mix
  leaves: readonly [Rgb, Rgb]
}

const GROWTH: Readonly<Record<RegionId | 'under', Growth>> = {
  // 못골: 젖은 풀, 갈대, 이끼
  'region.pondVillage': {
    density: 0.8,
    mix: [
      ...([
        ['tuft', 30],
        ['tallTuft', 22],
        ['wisp', 10],
        ['reed', 9],
        ['moss', 9],
      ] as const),
      ...([
        ['bellStalk', 7],
        ['fern', 9],
        ['bush', 4],
        ['pebble', 3],
        ['shroom', 3.5],
      ] as const),
      ...([
        ['twigs', 1.6],
        ['log', 0.4],
      ] as const),
    ],
    tints: [
      [0.105, 0.142, 0.1],
      [0.242, 0.238, 0.168],
    ],
    high: 1.15,
    tall: 0.36,
    tallMix: [
      ['leafTree', 5],
      ['bareTree', 3],
      ['boulder', 3],
    ],
    leaves: [
      [0.08, 0.108, 0.082],
      [0.15, 0.146, 0.1],
    ],
  },
  // 숯막 숲: 탄 고사리, 재 위의 버섯, 검은 나무
  'region.charWood': {
    density: 0.6,
    mix: [
      ...([
        ['fern', 24],
        ['tuft', 22],
        ['shroom', 13],
        ['twigs', 12],
        ['wisp', 9],
      ] as const),
      ...([
        ['pebble', 6],
        ['moss', 5],
        ['bush', 2.5],
        ['log', 1.6],
        ['bellStalk', 1],
      ] as const),
    ],
    tints: [
      [0.092, 0.09, 0.086],
      [0.262, 0.252, 0.236],
    ],
    high: 1.1,
    tall: 0.16,
    tallMix: [
      ['bareTree', 6],
      ['leafTree', 1.5],
      ['boulder', 2],
    ],
    leaves: [
      [0.075, 0.072, 0.068],
      [0.15, 0.142, 0.13],
    ],
  },
  // 찌끼벌: 마른 억새, 쇠녹빛 덤불
  'region.slagFlat': {
    density: 0.58,
    mix: [
      ...([
        ['wisp', 30],
        ['tallTuft', 24],
        ['tuft', 18],
        ['pebble', 6],
        ['bush', 6],
      ] as const),
      ...([
        ['twigs', 4],
        ['bellStalk', 1.5],
      ] as const),
    ],
    tints: [
      [0.273, 0.222, 0.146],
      [0.262, 0.17, 0.113],
    ],
    high: 1.15,
    tall: 0.14,
    tallMix: [
      ['boulder', 6],
      ['bareTree', 3],
    ],
    leaves: [
      [0.215, 0.122, 0.073],
      [0.185, 0.137, 0.09],
    ],
  },
  // 식은 능선: 바람에 누운 짧은 풀, 바위 이끼
  'region.coldRidge': {
    density: 0.72,
    mix: [
      ...([
        ['tuft', 38],
        ['moss', 20],
        ['wisp', 14],
        ['pebble', 7],
        ['tallTuft', 13],
      ] as const),
      ...([
        ['bellStalk', 3],
        ['twigs', 1.5],
      ] as const),
    ],
    tints: [
      [0.242, 0.262, 0.256],
      [0.372, 0.384, 0.372],
    ],
    high: 0.9,
    tall: 0.16,
    tallMix: [
      ['boulder', 8],
      ['bareTree', 2],
    ],
    leaves: [
      [0.18, 0.198, 0.196],
      [0.232, 0.232, 0.218],
    ],
  },
  'region.greatFoundry': {
    density: 0.09,
    mix: [
      ['tuft', 40],
      ['moss', 24],
      ['pebble', 20],
      ['wisp', 10],
      ['twigs', 4],
    ],
    tints: [
      [0.15, 0.146, 0.118],
      [0.262, 0.226, 0.17],
    ],
    high: 0.75,
    tall: 0.05,
    tallMix: [['boulder', 1]],
    leaves: [
      [0.137, 0.13, 0.105],
      [0.176, 0.153, 0.112],
    ],
  },
  'region.sunkenStreet': {
    density: 0.09,
    mix: [
      ['moss', 40],
      ['tuft', 30],
      ['shroom', 10],
      ['pebble', 20],
    ],
    tints: [
      [0.115, 0.142, 0.128],
      [0.2, 0.21, 0.184],
    ],
    high: 0.7,
    tall: 0,
    tallMix: [],
    leaves: [
      [0.147, 0.147, 0.105],
      [0.189, 0.168, 0.105],
    ],
  },
  under: {
    density: 0.055,
    mix: [
      ['moss', 38],
      ['tuft', 24],
      ['shroom', 12],
      ['pebble', 26],
    ],
    tints: [
      [0.13, 0.14, 0.122],
      [0.21, 0.196, 0.166],
    ],
    high: 0.7,
    tall: 0,
    tallMix: [],
    leaves: [
      [0.147, 0.147, 0.105],
      [0.189, 0.168, 0.105],
    ],
  },
}
/** 새 게임이 열리는 자리의 둘레는 더 우거진다. 첫인상이다 */
const FIRST = { at: WORLD_DEF.start, radius: 26, more: 0.9 }
/** 물에 잠긴 물가 */
const SHORE = { density: 0.13, within: 2.2, depth: 0.55, water: -0.08 }
/** 돌길 위에 남기는 몫과, 길섶에서 다 자라기까지의 폭(m) */
const PAVED = { kept: 0.1, spread: 1.4 }
/** 키 큰 것이 걸을 수 있는 땅에서 떨어지는 거리(m)와 놓는 칸의 크기(m) */
const TALL = { away: 1.3, cell: FLORA_TILE / 3 }
/** 물에 잠긴 나무의 몫과, 채움 돌에서 나무가 자랄 확률 */
const DROWNED = 0.6
const RUBBLE = 0.3
/** 화면에서 땅을 가리는 자리의 나무를 이만큼만 남긴다. 가리는지 보는 거리(m) */
const SCREEN = { kept: 0.16, reach: [1.5, 3, 4.5] }
/** 화면 위쪽이 가리키는 땅의 방향 */
const UP = { x: Math.SQRT1_2, z: -Math.SQRT1_2 }

const mixed = ([r, g, b]: Rgb, to: Rgb, t: number): Rgb => [
  r + (to[0] - r) * t,
  g + (to[1] - g) * t,
  b + (to[2] - b) * t,
]
const smooth = (t: number) => {
  const at = Math.min(Math.max(t, 0), 1)
  return at * at * (3 - 2 * at)
}

/** 격자점의 난수를 이은 잡음 0~1 */
function noise(x: number, z: number, name: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)]
  const [u, v] = [smooth(x - i), smooth(z - j)]
  const at = (di: number, dj: number) => (hash(name, i + di, j + dj) % 4096) / 4096
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * u
  return top + (bottom - top) * v
}

function pick(mix: Mix, at: number): FloraKind {
  let left = at * mix.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [kind, weight] of mix) {
    left -= weight
    if (left < 0) return kind
  }
  return mix[mix.length - 1][0]
}

/** `reach` m 안의 여덟 방향 가운데 `state`인 곳이 있는가 */
const touches = (
  land: FloraLand,
  x: number,
  z: number,
  reach: number,
  isWanted: (s: string) => boolean,
) => {
  for (let k = 0; k < 8; k++) {
    const angle = toRadians(45 * k)
    for (const away of [0.5 * reach, reach]) {
      if (isWanted(land.stateAt(x + away * Math.cos(angle), z + away * Math.sin(angle))))
        return true
    }
  }
  return false
}

const isDry = (state: string) => state !== 'wet'
const isOpen = (state: string) => state === 'open'

/** 한 칸(8 m)의 자리. `tx`, `tz`는 칸의 번호다 */
export function floraSpots(land: FloraLand, tx: number, tz: number): FloraSpot[] {
  const rng = createRng(hash('flora', tx, tz))
  const next = () => nextFloat(rng)
  const [west, north] = [tx * FLORA_TILE, tz * FLORA_TILE]
  return [...lowSpots(land, west, north, next), ...tallSpots(land, west, north, rng)]
}

function growthAt(land: FloraLand, x: number, z: number, next: () => number): Growth | null {
  // 지역의 경계를 자로 긋지 않고 몇 m에 걸쳐 섞는다
  const region = land.regionAt(x + 7 * (next() - 0.5), z + 7 * (next() - 0.5))
  return region && GROWTH[region]
}

function lowSpots(land: FloraLand, west: number, north: number, next: () => number): FloraSpot[] {
  const spots: FloraSpot[] = []
  const STEP = 0.5
  for (let j = 0; j < FLORA_TILE / STEP; j++) {
    for (let i = 0; i < FLORA_TILE / STEP; i++) {
      const x = west + (i + next()) * STEP
      const z = north + (j + next()) * STEP
      const [chance, sort, variant, turn, size, dry] = [
        next(),
        next(),
        next(),
        next(),
        next(),
        next(),
      ]
      const rank = next()
      const growth = growthAt(land, x, z, next)
      if (!growth) continue
      const state = land.stateAt(x, z)
      const [leaf, straw] = growth.tints
      // 포기가 무리 지어 우거지고 사이사이 땅이 드러난다
      const lush = smooth((noise(x / 4.2, z / 4.2, 71) - 0.24) / 0.5)
      const withered = 0.72 * noise(x / 7.5, z / 7.5, 72) + 0.4 * dry
      const tone = 0.82 + 0.36 * size
      const tint = mixed(leaf, straw, Math.min(withered, 1)).map((c) => c * tone) as unknown as Rgb
      const base = { variant, x, z, turn: 2 * Math.PI * turn, tint, rank }
      if (state === 'wet') {
        const y = land.heightAt(x, z)
        if (chance > SHORE.density * (0.4 + lush) || y < SHORE.water - SHORE.depth) continue
        if (!touches(land, x, z, SHORE.within, isDry)) continue
        // 걸을 수 있는 물가의 남서쪽에 서면 몸을 가린다
        const isTall = !touches(land, x, z, 1.6, isOpen)
        spots.push({
          ...{ ...base, kind: isTall ? 'bigReed' : 'reed', y },
          ...{ high: (isTall ? 0.8 : 1) + 0.35 * size, wide: 1 },
        })
        continue
      }
      const kept = land.keptAt(x, z)
      const paved = land.pavedAt(x, z)
      const verge =
        paved < -0.15
          ? PAVED.kept + 0.2 * smooth(1 + paved / 1.2)
          : 0.6 + 0.4 * smooth(paved / PAVED.spread)
      const first = 1 - Math.hypot(x - FIRST.at.x, z - FIRST.at.z) / FIRST.radius
      const wild = (state === 'solid' ? 1.15 : 1) + FIRST.more * smooth(2 * first)
      if (chance > growth.density * (0.34 + 0.9 * lush) * verge * kept * wild) continue
      let kind = pick(growth.mix, sort)
      // 길의 틈에는 낮은 것만 돋는다
      if (paved < 0.2 && kind !== 'pebble') kind = sort < 0.55 ? 'tuft' : 'moss'
      if ((kind === 'log' || kind === 'bush') && (paved < 1.6 || kept < 0.9)) kind = 'tuft'
      // 걷는 땅의 덤불은 반만 남긴다
      if (kind === 'bush' && state === 'open' && variant > 0.5) kind = 'fern'
      const low = paved < 0.2 ? 0.55 : 1
      const high = growth.high * low * (0.72 + 0.5 * size) * (0.75 + 0.35 * lush)
      const isStiff = kind === 'pebble' || kind === 'log' || kind === 'twigs' || kind === 'shroom'
      spots.push({
        ...{ ...base, kind, y: land.heightAt(x, z) - 0.015 },
        high: isStiff ? 0.75 + 0.6 * size : high,
        wide: (isStiff ? 0.75 + 0.6 * size : 1.1 + 0.4 * size) * (paved < 0.2 ? 0.7 : 1),
      })
    }
  }
  return spots
}

function tallSpots(land: FloraLand, west: number, north: number, rng: RngState): FloraSpot[] {
  const spots: FloraSpot[] = []
  const next = () => nextFloat(rng)
  const put = (kind: FloraKind, { leaves, tints }: Growth, x: number, z: number) => {
    const [variant, turn, size, dry] = [next(), next(), next(), next()]
    const isRock = kind === 'boulder'
    const base = isRock ? mixed(...tints, 0.4 * dry) : mixed(...leaves, dry)
    const scale = isRock ? 0.7 + 0.7 * size : 0.82 + 0.28 * size
    // 비탈에 서도 밑동이 뜨지 않는다
    const heights = [0, 0.5, -0.5].map((away) => land.heightAt(x + away, z + away))
    spots.push({
      ...{ kind, variant, x, y: Math.min(...heights) - 0.06, z, turn: 2 * Math.PI * turn },
      tint: base.map((c) => c * (0.85 + 0.3 * size)) as unknown as Rgb,
      ...{ high: scale, wide: scale, rank: 0 },
    })
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const x = west + (i + 0.1 + 0.8 * next()) * TALL.cell
      const z = north + (j + 0.1 + 0.8 * next()) * TALL.cell
      const [chance, sort] = [next(), next()]
      const growth = growthAt(land, x, z, next)
      if (!growth || growth.tallMix.length === 0) continue
      const state = land.stateAt(x, z)
      const kind = pick(growth.tallMix, sort)
      const isRock = kind === 'boulder'
      const isWet = state === 'wet'
      if (state === 'open' || land.keptAt(x, z) < 1) continue
      if (isWet && (isRock || land.heightAt(x, z) < SHORE.water - SHORE.depth)) continue
      const hides = SCREEN.reach.some((away) =>
        isOpen(land.stateAt(x + away * UP.x, z + away * UP.z)),
      )
      const kept = (hides && !isRock ? SCREEN.kept : 1) * (isWet ? DROWNED : 1)
      if (chance > growth.tall * kept || touches(land, x, z, TALL.away, isOpen)) continue
      put(kind, growth, x, z)
    }
  }
  for (const { x, z } of land.rubble) {
    const growth = growthAt(land, x, z, next)
    const trees = growth?.tallMix.filter(([kind]) => kind !== 'boulder') ?? []
    const [chance, sort] = [next(), next()]
    const isFirst = Math.hypot(x - FIRST.at.x, z - FIRST.at.z) < FIRST.radius
    if (!growth || trees.length === 0 || (!isFirst && chance > RUBBLE)) continue
    put(pick(trees, sort), growth, x, z)
  }
  for (const { x, z, isBare } of land.trunks) {
    const region = land.regionAt(x, z)
    if (region) put(isBare ? 'bareTree' : 'leafTree', GROWTH[region], x, z)
  }
  return spots
}
