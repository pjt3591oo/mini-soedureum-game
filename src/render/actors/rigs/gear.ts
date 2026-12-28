// 끼운 장비를 몸에 붙인다(04의 10.2절). 부위마다 한 군데, 등급은 쇠붙이의 색이다. 빛나지 않는다.
import type { GearSlotId } from '../../../shared/growthIds.ts'
import type { Tier } from '../../../shared/ids.ts'
import { JOB_IDS, type JobId } from '../../../shared/jobs.ts'
import type { DeepReadonly } from '../../../shared/types.ts'
import type { SimView } from '../../../sim/view.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import { TIER_COLORS } from '../../materials/tierColors.ts'
import type { Rgb } from '../../post/toneMap.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

/** 등급의 색을 쇠의 알베도로 옮길 때의 밝기와 채도. 28 m에서는 붉은 등불에 물들어, 그대로 두면 서로 비슷해 보인다 */
const METAL = 0.95
const VIVID = 1.6
const ROUGH = 0.42
/** 이름쇠의 연한 자줏빛은 밝은 쇠에 얹으면 분홍으로 튄다. 어둡게 가라앉혀 검붉은 자줏빛 쇠로 둔다 */
const NAMED = 0.13

const PLACES: Readonly<Record<GearSlotId, readonly RigPart[]>> = {
  // 자루의 목. 메머리는 열색을 내므로 등급은 테가 알린다
  'slot.head': [0.58, 0.42, 0.26].map((y) =>
    part('gearBand', 'tool', 'none', false, { at: [0, y, 0], scale: [1.25, 1.1, 1.25] }),
  ),
  'slot.apron': [part('gearApron', 'drape', 'none', false, { drapes: true })],
  'slot.tongGloves': [
    part('gearBand', 'lowerArmR', 'none', false, {
      at: [-0.008, -0.1, 0],
      scale: [0.86, 1.5, 0.86],
    }),
  ],
  'slot.hood': [part('gearHood', 'head')],
  'slot.boots': [part('gearBoot', 'footR'), part('gearBoot', 'footL')],
  'slot.belt': [part('gearBelt', 'hips')],
  // 인장은 왼쪽 허리에, 목패는 가슴 앞에 단다
  'slot.seal': [
    part('gearTag', 'hips', 'none', false, {
      ...{ at: [0.13, 0.06, -0.225], basis: turned(-0.9, 0, 0.1), scale: [1.7, 1, 1.5] },
    }),
  ],
  'slot.nameTag': [
    part('gearTag', 'chest', 'none', false, {
      ...{ at: [0.186, 0.24, 0.07], basis: turned(0.12, -0.06), scale: [1.2, 1.05, 1.2] },
    }),
  ],
}
/** 직업마다 무기와 옷이 다른 자리. 적지 않은 부위는 담금장이의 자리다 */
type Places = Partial<Record<GearSlotId, readonly RigPart[]>>
const band = (bone: RigPart['bone'], y: number, wide: number): RigPart =>
  part('gearBand', bone, 'none', false, { at: [0, y, 0], scale: [wide, 0.9, wide] })
const scaled = (slot: GearSlotId, scale: readonly [number, number, number]): readonly RigPart[] =>
  PLACES[slot].map((each) => ({ ...each, scale }))
const JOB_PLACES: Readonly<Record<JobId, Places>> = {
  'job.quencher': {},
  'job.bellows': {
    'slot.head': [0.98, 0.86, 0.68].map((y) => band('tool', y, 0.98)),
    // 외투의 앞이 갈라져 있어 등 쪽 자락에 덧댄다
    'slot.apron': [
      part('gearApron', 'drape', 'none', false, {
        drapes: true,
        basis: turned(Math.PI),
        scale: [1.06, 1, 1],
      }),
    ],
    'slot.hood': scaled('slot.hood', [1, 1.04, 0.97]),
    'slot.belt': scaled('slot.belt', [0.9, 1, 0.89]),
  },
  'job.chain': {
    'slot.head': [0.0, 0.09, -0.09].map((y) => band('tool', y, 0.85)),
    'slot.apron': [
      part('gearApron', 'drape', 'none', false, { drapes: true, scale: [1.02, 0.72, 1.06] }),
    ],
    'slot.tongGloves': [band('lowerArmR', -0.045, 1.04)],
    'slot.hood': [
      part('gearHood', 'head', 'none', false, { at: [0, -0.012, 0], scale: [1.02, 1, 1.14] }),
    ],
    'slot.belt': scaled('slot.belt', [1.3, 1, 1.24]),
    'slot.seal': PLACES['slot.seal'].map((each) => ({ ...each, at: [0.15, 0.04, -0.29] })),
    'slot.nameTag': PLACES['slot.nameTag'].map((each) => ({ ...each, at: [0.21, 0.24, 0.09] })),
  },
  'job.edge': {
    // 테 하나마다 두 손에 하나씩이다
    'slot.head': [0.1, -0.1].flatMap((y) => [band('tool', y, 0.72), band('hang', y, 0.72)]),
    'slot.apron': [
      part('gearApron', 'hips', 'none', false, { drapes: true, scale: [0.7, 0.55, 0.7] }),
    ],
    'slot.tongGloves': [band('lowerArmR', -0.06, 0.74)],
    'slot.hood': [
      part('gearHood', 'head', 'none', false, { at: [0, -0.004, 0], scale: [0.94, 0.96, 0.92] }),
    ],
    'slot.belt': scaled('slot.belt', [0.88, 1, 0.85]),
    'slot.seal': PLACES['slot.seal'].map((each) => ({ ...each, at: [0.1, 0.04, -0.18] })),
    'slot.nameTag': PLACES['slot.nameTag'].map((each) => ({ ...each, at: [0.15, 0.2, 0.06] })),
  },
}
const placesOf = (job: JobId, slot: GearSlotId) => JOB_PLACES[job][slot] ?? PLACES[slot]
const SLOTS = Object.keys(PLACES) as GearSlotId[]

const metal = (color: Rgb, bright = METAL): Rgb => {
  const [r, g, b] = color
  const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const vivid = (c: number) => Math.min(Math.max(gray + VIVID * (c - gray), 0.01), 1) * bright
  return [vivid(r), vivid(g), vivid(b)]
}
/** 자루의 테. 바닥에 떨어진 장비의 고리 수와 같은 말이고, 맨 등급도 하나는 두른다 */
const BANDS: Readonly<Record<Tier, number>> = {
  ...{ blackIron: 1, redCopper: 1, brass: 2, silver: 2, quenchSteel: 3, named: 3 },
}

type Worn = DeepReadonly<Pick<NonNullable<SimView['run']>, 'equipped' | 'growth'>>

/** 낀 것이 바뀌었는지 알아보는 열쇠. 회차가 없으면 빈 글이다 */
export function gearKey(run: Worn | null | undefined): string {
  if (!run) return ''
  return SLOTS.map((slot) => tierOf(run, slot) ?? '-').join()
}
const tierOf = ({ equipped, growth }: Worn, slot: GearSlotId) =>
  (slot in equipped
    ? equipped[slot as keyof typeof equipped]
    : growth?.worn[slot as keyof typeof growth.worn]
  )?.tier

export function dressed(base: Visual, run: Worn, job: JobId): Visual {
  const parts = SLOTS.flatMap((slot) => {
    const tier = tierOf(run, slot)
    if (!tier) return []
    const color = metal(TIER_COLORS[tier], tier === 'named' ? NAMED : METAL)
    const shown = slot === 'slot.head' ? BANDS[tier] : undefined
    return placesOf(job, slot)
      .slice(0, shown && job === 'job.edge' ? 2 * Math.min(shown, 2) : shown)
      .map((each) => ({ ...each, color, rough: ROUGH }))
  })
  return { ...base, parts: [...base.parts, ...parts] }
}

/** 모두 낀 몸이 그 형상을 쓰는 수. 인스턴스의 칸을 셀 때만 쓴다 */
export const gearRoom = (shape: ShapeId): number =>
  Math.max(
    ...JOB_IDS.map(
      (job) =>
        SLOTS.flatMap((slot) => placesOf(job, slot)).filter((each) => each.shape === shape).length,
    ),
  )
