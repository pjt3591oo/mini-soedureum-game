// 어느 몸에 어느 모형을 입히고, 리그의 파트 가운데 무엇을 남길지 정한다.
// 손에 든 것, 남은 판, 정예와 현상범의 표는 놀이에서 읽는 것이라 남긴다.
import type { NpcId, RegionId } from '../../../shared/ids.ts'
import type { JobId } from '../../../shared/jobs.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import { ALBEDO } from '../../materials/palette.ts'
import type { Rgb } from '../../post/toneMap.ts'
import { SHAMBLER_REGIONS } from '../regionLooks.ts'
import type { RigPart, Visual } from '../rigs/visual.ts'
import { type Coat, type FitOptions, fitSkin } from './fit.ts'
import type { SkinHeader, SkinId } from './skinList.ts'

export const JOB_SKINS: Readonly<Record<JobId, SkinId>> = {
  'job.quencher': 'quencher',
  'job.bellows': 'stoker',
  'job.chain': 'chainer',
  'job.edge': 'edger',
}
export const FOLK_SKINS: Readonly<Record<NpcId, SkinId>> = {
  'npc.smith': 'smith',
  'npc.grocer': 'grocer',
  'npc.peddler': 'peddler',
  'npc.keeper': 'keeper',
  'npc.elder': 'elder',
  'npc.guide': 'guide',
}
/** 모습이 여럿이면 `lookOf`의 번호로 고른다 */
export const FOE_SKINS: Readonly<Record<string, readonly SkinId[]>> = {
  'enemy.shambler': ['shamblerA', 'shamblerB', 'shamblerC'],
  'enemy.lidbearer': ['lidbearer'],
  'enemy.needler': ['needler'],
  'enemy.kindler': ['kindler'],
  'enemy.scrapThief': ['scrapThief'],
  'enemy.gaffer': ['gaffer'],
  'enemy.logThrower': ['logThrower'],
  'enemy.castGuard': ['castGuard'],
  'enemy.lampBearer': ['lampBearer'],
  'enemy.sootSweep': ['sootSweep'],
  'enemy.netCaster': ['netCaster'],
  'enemy.ironCart': ['ironCart'],
  'enemy.sledger': ['sledger'],
  'enemy.lump': ['lump'],
  'boss.cauldronKeeper': ['cauldronKeeper'],
  'boss.oldRinger': ['oldRinger'],
}

/** 손과 뒤춤에 든 것의 뼈. 여기 붙은 파트는 몸이 바뀌어도 남는다 */
const HELD: ReadonlySet<string> = new Set(['tool', 'hang'])
/** 몸에 붙었지만 놀이에서 읽는 것 */
const KEPT: ReadonlySet<ShapeId> = new Set([
  ...(['heldWedge', 'gearTag', 'lumpPlate', 'keeperPlate', 'bountyBoard'] as const),
  ...(['eliteBell', 'eliteIcicles', 'eliteHook', 'needlerSheaf', 'logPack'] as const),
  ...([
    'folkPack',
    'netRoll',
    'netTrail',
    'keeperLadle',
    'keeperTackle',
    'folkBasket',
    'folkKeys',
  ] as const),
  ...(['ringerMallet', 'ringerBell', 'ringerClapper', 'ringerChain', 'ringerYoke'] as const),
])
const isKept = ({ shape, bone }: RigPart) => HELD.has(bone) || KEPT.has(shape)

const HUNCHED: FitOptions = { stoop: 0.15, head: 1.32 }
const FITS: Partial<Record<SkinId, FitOptions>> = {
  shamblerA: HUNCHED,
  shamblerB: HUNCHED,
  shamblerC: HUNCHED,
  logThrower: { stoop: 0.6 },
  castGuard: { stoop: 0.4, head: 1.2 },
  lump: { size: 1.18, girth: 1.3 },
  sledger: { girth: 1.3 },
  cauldronKeeper: { girth: 1.2 },
  oldRinger: { girth: 1.15, settles: true },
}

/** 지역의 색을 엷게 얹는다. 모형의 칠을 덮지 않고 그 지역의 공기만 띠게 한다 */
function airOf(region: RegionId | null): Rgb {
  if (!region) return [1, 1, 1]
  const shell = SHAMBLER_REGIONS[region].shell
  const most = Math.max(...shell)
  const gray = shell[0] * 0.2126 + shell[1] * 0.7152 + shell[2] * 0.0722
  // 밝은 지역(서리)은 더 밝고 어두운 지역(숯)은 더 어둡다
  const level = Math.min(Math.max(0.72 + 1.6 * gray, 0.7), 1)
  return shell.map((c) => level * (0.45 + (0.55 * c) / most)) as unknown as Rgb
}

const coatOf = (color: Rgb, share: number): Coat => [...color, share]
/** 끼운 장비는 부위의 색으로 알린다. 몸의 모양이 직업마다 달라 덧댄 조각은 맞지 않는다 */
function gearCoats(parts: readonly RigPart[]): FitOptions['coats'] {
  const coats: NonNullable<FitOptions['coats']> = {}
  for (const { shape, bone, color } of parts) {
    if (!color) continue
    if (shape === 'gearBoot') {
      coats[bone === 'footR' ? 'footR' : 'footL'] = coatOf(color, 0.62)
      coats[bone === 'footR' ? 'shinR' : 'shinL'] = coatOf(color, 0.42)
    } else if (shape === 'gearApron') {
      coats.thighR = coatOf(color, 0.34)
      coats.thighL = coats.thighR
    } else if (shape === 'gearBelt') coats.hips = coatOf(color, 0.4)
    else if (shape === 'gearHood') coats.chest = coatOf(color, 0.24)
    else if (shape === 'gearBand' && bone.startsWith('lowerArm')) {
      coats.lowerArmR = coatOf(color, 0.55)
      coats.handR = coatOf(color, 0.55)
    }
  }
  // 굳은 왼팔은 장갑을 끼지 않는다
  if (parts.some(({ shape }) => shape === 'ironUpperArm')) {
    const iron = ALBEDO.ironArm
    coats.upperArmL = coatOf(iron, 0.8)
    coats.lowerArmL = coatOf(iron, 0.92)
    coats.handL = coatOf(iron, 0.92)
  }
  return coats
}

export interface Wardrobe {
  /** 받은 모형의 머리글을 알린다. 이때부터 그 몸이 모형을 입는다 */
  open(headers: Iterable<readonly [SkinId, SkinHeader]>): void
  player(visual: Visual, job: JobId): Visual
  folk(visual: Visual, npc: NpcId): Visual
  foe(visual: Visual, id: string, look: number, region: RegionId | null): Visual
}

export function createWardrobe(): Wardrobe {
  const known = new Map<SkinId, SkinHeader>()
  const made = new WeakMap<Visual, Visual>()
  const wear = (visual: Visual, id: SkinId | undefined, more: () => FitOptions): Visual => {
    const header = id && known.get(id)
    if (!header) return visual
    const found =
      made.get(visual) ??
      fitSkin(visual, visual.parts.filter(isKept), id, header, { ...FITS[id], ...more() })
    made.set(visual, found)
    return found
  }
  return {
    open(headers) {
      for (const [id, header] of headers) known.set(id, header)
    },
    player: (visual, job) =>
      wear(visual, JOB_SKINS[job], () => ({ coats: gearCoats(visual.parts) })),
    folk: (visual, npc) => wear(visual, FOLK_SKINS[npc], () => ({})),
    foe(visual, id, look, region) {
      const skins = FOE_SKINS[id]
      return wear(visual, skins?.[look % skins.length], () => ({ tint: airOf(region) }))
    },
  }
}
