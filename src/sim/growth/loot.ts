// 처치와 상자의 보상(01의 12.3절, 03의 5.2절). `rng`는 늘 전리품 스트림이다. 부르는 순서가 결과를 정한다.
import {
  type DropDef,
  type DropSource,
  FOREMAN_DROPS,
  POND_DROPS,
  WILD_DROPS,
} from '../../data/drops.ts'
import { TIER_DROPS, TIER_HIGH, tierNamed } from '../../data/echo.ts'
import { enemyOf, type ReadyEnemyId } from '../../data/enemies.ts'
import {
  affixPool,
  affixWeight,
  gearAffixRange,
  HIGH_CHANCE,
  HIGH_FROM_LEVEL,
  NAMED_CHANCE,
  NAMED_FROM_LEVEL,
  WILD_SLOT_WEIGHTS,
} from '../../data/gearExtra.ts'
import {
  GOOD_DROPS,
  MATERIAL_DROPS,
  POND_CHEST_SALVES,
  REGION_MATERIALS,
  USABLE_GOOD_IDS,
} from '../../data/goods.ts'
import { HEAD_IDS } from '../../data/heads.ts'
import { AFFIX_COUNTS, type ItemTier, SLOT_WEIGHTS } from '../../data/items.ts'
import {
  ELITE_REWARD_MUL,
  POND_LEVELS,
  REWARD_GRADES,
  type RewardSite,
  SITE_GRADES,
  scrapOf,
  xpOf,
} from '../../data/levels.ts'
import { UNIQUE_IDS, UNIQUES } from '../../data/uniques.ts'
import type { GearSlotId, GoodId, UniqueId } from '../../shared/growthIds.ts'
import type { ForemanId, RegionId } from '../../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../../shared/jobs.ts'
import { nextInt, type RngState } from '../../shared/rng.ts'
import type { Affix, Item } from '../save/schema.ts'
import { pickUnique } from './uniquePool.ts'

export interface Kill {
  id: ReadyEnemyId
  level: number
  elite: boolean
  /** 되울림의 단계. 이야기는 0이다 */
  tier?: number
}
export interface KillReward {
  xp: number
  scrap: number
  /** 바닥에 놓을 장비. 줍기 전에는 가방에 들어가지 않는다 */
  items: Item[]
}

/**
 * 적 하나가 주는 것. 같은 틱에 죽은 적은 풀의 번호 순으로 부른다.
 * 이미 보상을 준 파도의 자리와 보스전의 적에는 부르지 않는다. 처치 열기는 전투가 준다.
 * `scrapGain`은 `GearStats`의 값(%)이다
 */
export function rewardKill(
  rng: RngState,
  { id, level, elite, tier }: Readonly<Kill>,
  scrapGain: number,
): KillReward {
  // 원형이 정예면 등급에 배율이 이미 들어 있고, 장비는 정예의 표를 쓴다
  const scale = elite && enemyOf(id).elite !== true ? ELITE_REWARD_MUL : 1
  const grade = REWARD_GRADES[id] * scale
  return {
    xp: xpOf(level, grade),
    scrap: withGain(rng, scrapOf(level, grade), scrapGain),
    items: rollDrops(rng, elite ? 'elite' : 'common', level, tier),
  }
}

/** 쇳조각은 정수다. 2개에 +12%처럼 모자란 몫은 그 확률로 하나 더 준다. 반올림하면 접사가 듣지 않는다 */
function withGain(rng: RngState, scrap: number, percent: number): number {
  const hundredths = scrap * (100 + percent)
  const rest = hundredths % 100
  return Math.floor(hundredths / 100) + (rest > 0 && nextInt(rng, 100) < rest ? 1 : 0)
}

/** 1회성 지점이 주는 경험치. 레벨은 `siteLevels`가 정한다 */
export const siteXp = (site: RewardSite, level: number): number => xpOf(level, SITE_GRADES[site])

/**
 * 떨어지는 장비. 아이템 레벨은 떨어뜨린 적의 레벨이고 상자는 `siteLevels`다. 못골의 적과 상자만 레벨 2 이하라
 * 레벨로 표를 고른다. 못골의 적이 쫓아 나와도 제 표를 쓴다
 */
export function rollDrops(rng: RngState, source: DropSource, itemLevel: number, tier = 0): Item[] {
  const def: DropDef = (isPond(itemLevel) ? POND_DROPS : WILD_DROPS)[source]
  const { chance, count } = def
  const tiers = tier > 0 ? TIER_DROPS[source] : def.tiers
  if (chance < 100 && nextInt(rng, 100) >= chance) return []
  return Array.from({ length: count }, () => rollItem(rng, pickWeighted(rng, tiers), itemLevel))
}

/** 도편수의 장비. 그 레벨로 셋이다 */
export const rollForemanDrops = (rng: RngState, itemLevel: number, tier = 0): Item[] => {
  const tiers = tier > 0 ? TIER_DROPS.foreman : FOREMAN_DROPS.tiers
  return Array.from({ length: FOREMAN_DROPS.count }, () =>
    rollItem(rng, pickWeighted(rng, tiers), itemLevel),
  )
}

/** 못골의 적과 상자만 레벨 2 이하다 */
export const isPond = (itemLevel: number): boolean => itemLevel <= POND_LEVELS.common[1]

export function rollItem(rng: RngState, tier: ItemTier, itemLevel: number): Item {
  const slot: GearSlotId = isPond(itemLevel)
    ? pickWeighted(rng, SLOT_WEIGHTS)
    : pickWeighted(rng, WILD_SLOT_WEIGHTS)
  return makeItem(rng, slot, tier, itemLevel)
}

/** 부위를 정해 둔 장비. 계열, 접사의 차례로 뽑는다 */
export function makeItem(rng: RngState, slot: GearSlotId, tier: ItemTier, itemLevel: number): Item {
  return {
    slot,
    ...(slot === 'slot.head' ? { head: HEAD_IDS[nextInt(rng, HEAD_IDS.length)] } : {}),
    tier,
    itemLevel,
    affixes: rollAffixes(rng, slot, itemLevel, AFFIX_COUNTS[tier]),
  }
}

/** 부위에 붙는 것에서 겹치지 않게 비중대로 뽑는다. 못골의 레벨이면 수치형만이고, 그때의 뽑기는 옛 뽑기와 같다. `taken`은 이미 붙어 있거나 다시 뽑지 않을 것이다 */
export function rollAffixes(
  rng: RngState,
  slot: GearSlotId,
  itemLevel: number,
  count: number,
  taken: readonly string[] = [],
): Affix[] {
  const left = affixPool(slot, !isPond(itemLevel)).filter((id) => !taken.includes(id))
  return Array.from({ length: count }, () => {
    let draw = nextInt(
      rng,
      left.reduce((sum, id) => sum + affixWeight(id), 0),
    )
    const at = left.findIndex((id) => {
      draw -= affixWeight(id)
      return draw < 0
    })
    const [id] = left.splice(at, 1)
    const [min, max] = gearAffixRange(id, itemLevel)
    return { id, value: min + nextInt(rng, max - min + 1) }
  })
}

// ── 옛 뽑기가 끝난 뒤의 새 뽑기(spec/growth.md의 2.2, 2.5, 2.6절) ──

/** 황동을 한 번 더 뽑아 담금강으로 올린다. 앞의 접사는 그대로고 하나가 더 붙는다 */
export const temperItems = (
  rng: RngState,
  source: DropSource | 'foreman',
  items: readonly Item[],
  echo = 0,
): Item[] =>
  items.map((item) => {
    const { tier, slot, itemLevel, affixes } = item
    if (tier !== 'brass' || itemLevel < HIGH_FROM_LEVEL) return item
    if (nextInt(rng, 100) >= HIGH_CHANCE[source] + TIER_HIGH * echo) return item
    const taken = affixes.map(({ id }) => id)
    return {
      ...item,
      tier: 'quenchSteel',
      affixes: [...affixes, ...rollAffixes(rng, slot, itemLevel, 1, taken)],
    }
  })

/** 이름쇠 하나. 처음부터 잠겨 있다 */
export function rollNamed(rng: RngState, unique: UniqueId, itemLevel: number): Item {
  const { slot, head } = UNIQUES[unique]
  return {
    slot,
    ...(head && { head }),
    tier: 'named',
    itemLevel,
    affixes: rollAffixes(rng, slot, itemLevel, AFFIX_COUNTS.named),
    unique,
    locked: true,
  }
}

/**
 * 정예와 상자가 덤으로 주는 이름쇠. 갖지 않은 것부터이고, 도편수의 것은 그를 꺾은 뒤에만 나온다.
 * 되울림에서는 확률이 단계마다 오르고 일반 적도 준다. 무엇이 나올지는 uniquePool.ts가 고른다
 */
export function rollBonus(
  rng: RngState,
  source: DropSource,
  itemLevel: number,
  owned: readonly UniqueId[],
  beaten: readonly ForemanId[],
  { job = DEFAULT_JOB, tier = 0 }: { job?: JobId; tier?: number } = {},
): Item | null {
  if (tier > 0) {
    if (nextInt(rng, 1000) >= tierNamed(source, tier)) return null
  } else {
    const chance = NAMED_CHANCE[source]
    if (chance === 0 || itemLevel < NAMED_FROM_LEVEL || nextInt(rng, 100) >= chance) return null
  }
  const unique = pickUnique(rng, { job, tier, owned, beaten })
  return unique && rollNamed(rng, unique, itemLevel)
}

/** 그 도편수의 이름쇠. 처음 꺾을 때 반드시 준다 */
export const foremanUnique = (foreman: ForemanId): UniqueId | undefined =>
  UNIQUE_IDS.find((id) => UNIQUES[id].foreman === foreman)

export interface GoodGain {
  good: GoodId
  count: number
}

/** 처치와 상자의 재료와 물건. 쇠비늘, 지역의 재료, 쓰는 물건의 차례로 뽑는다 */
export function rollGoods(
  rng: RngState,
  source: DropSource,
  region: RegionId | null,
  pond: boolean,
): GoodGain[] {
  const gains: GoodGain[] = []
  const passes = (chance: number) => chance >= 100 || (chance > 0 && nextInt(rng, 100) < chance)
  const { scale, region: local } = MATERIAL_DROPS[source]
  if (passes(scale.chance)) gains.push({ good: 'material.ironScale', count: scale.count })
  const own = REGION_MATERIALS.find(([id]) => id === region)
  if (own && passes(local.chance)) gains.push({ good: own[1], count: local.count })
  if (source === 'chest' && pond) {
    gains.push({ good: 'good.salve', count: POND_CHEST_SALVES })
    return gains
  }
  const { chance, count } = GOOD_DROPS[source]
  if (!passes(chance)) return gains
  for (let i = 0; i < count; i++) {
    const good =
      source === 'common' ? 'good.salve' : USABLE_GOOD_IDS[nextInt(rng, USABLE_GOOD_IDS.length)]
    gains.push({ good, count: 1 })
  }
  return gains
}

/** 비중은 정수이고 합이 0보다 크다 */
export function pickWeighted<T extends string>(
  rng: RngState,
  weights: Readonly<Record<T, number>>,
): T {
  const ids = Object.keys(weights) as T[]
  let left = nextInt(
    rng,
    ids.reduce((sum, id) => sum + weights[id], 0),
  )
  const found = ids.find((id) => {
    left -= weights[id]
    return left < 0
  })
  if (found === undefined) throw new Error('비중의 합이 0이다')
  return found
}
