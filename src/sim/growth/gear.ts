// 장비의 능력치와 가방(01의 12절, 03의 2절). 모두 받은 값을 고치지 않고 새 값을 돌려준다.
import { ATTRIBUTE_GAINS, STAT_CAPS } from '../../data/attributes.ts'
import { armorOf, heroHealth, heroPower } from '../../data/balance.ts'
import {
  BOOTS_SPEED,
  beltFlask,
  bootsArmor,
  hoodHealth,
  isExtraSlot,
  sealSkill,
  tagQuench,
} from '../../data/gearExtra.ts'
import { salvageOf } from '../../data/items.ts'
import { JOBS } from '../../data/jobs.ts'
import { SETS } from '../../data/sets.ts'
import { UNIQUE, UNIQUES } from '../../data/uniques.ts'
import type {
  AttributeId,
  GearAffixId,
  GearSlotId,
  GearTier,
  PassiveId,
  SetId,
  UniqueId,
} from '../../shared/growthIds.ts'
import type { SlotId } from '../../shared/ids.ts'
import type { JobId } from '../../shared/jobs.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { Item, SaveData } from '../save/schema.ts'
import type { GrowthState } from './state.ts'

export type Equipped = DeepReadonly<SaveData['equipped']>
export type Bag = DeepReadonly<SaveData['bag']>
export type Worn = DeepReadonly<GrowthState['worn']>
/** 수치를 정하는 성장. 없으면 점수를 나누지 않고 새 부위가 빈 몸이다 */
export type GrowthPart = DeepReadonly<Pick<GrowthState, 'attributes' | 'worn' | 'passives'>>

/** 레벨과 장비가 정하는 수치. 장비나 레벨이 바뀔 때만 다시 계산한다 */
export interface GearStats {
  /** W */
  power: number
  /** 열색의 보정과 더할 공격 속도(0.1이면 +10%). 상한을 이미 먹였다 */
  attackSpeed: number
  /** 메머리의 기본 확률과 날섬에 더할 치명타 확률 */
  crit: number
  healthMax: number
  armor: number
  /** 빛길과 더할 이동 속도(0.1이면 +10%) */
  moveSpeed: number
  /** 적 하나를 처치할 때 차는 생명 */
  healOnKill: number
  /** 처치로 얻는 쇳조각의 보정. 정수 셈에 쓰므로 %다 */
  scrapGain: number
  // ── 넓힌 성장. 모두 상한을 먹인 값이고 0.1이 10%다 ──
  skillPower: number
  quenchPower: number
  /** 기본 +50%를 뺀 치명타 피해 */
  critDamage: number
  /** 직접 적중과 스킬로 얻는 열기 */
  heatGain: number
  /** 스킬 재사용이 줄어드는 비율. 금 간 인장만 끼면 음수다 */
  cooldown: number
  temperTime: number
  ailResist: number
  flaskHeal: number
  /** 정예와 보스에게 주는 피해 */
  eliteDamage: number
}

/** 병 손질의 단계마다 더하는 못물병 회복(spec/growth.md의 5.4절) */
const BOTTLE_CRAFT: PassiveId = 'passive.bottleCraft'
const BOTTLE_CRAFT_HEAL = 0.08

/** `job`을 주면 그 직업의 타고난 몫을 더한다 */
export function gearStats(
  level: number,
  equipped: Equipped,
  growth?: GrowthPart,
  job?: JobId,
): GearStats {
  const trait = job && JOBS[job].trait
  const { 'slot.head': head, 'slot.apron': apron, 'slot.tongGloves': gloves } = equipped
  const worn: Worn = growth?.worn ?? {}
  const affixes = [head, apron, gloves, ...Object.values(worn)].flatMap((item) => item.affixes)
  const sum = (id: GearAffixId) =>
    affixes.reduce((total, each) => total + (each.id === id ? each.value : 0), 0)
  const points = (id: AttributeId) => growth?.attributes[id] ?? 0
  const levelOf = (slot: keyof Worn) => worn[slot]?.itemLevel
  const base = (slot: keyof Worn, of: (itemLevel: number) => number) => {
    const itemLevel = levelOf(slot)
    return itemLevel === undefined ? 0 : of(itemLevel)
  }
  const might = points('attribute.might')
  const grit = points('attribute.grit')
  const deft = points('attribute.deft')
  const ember = points('attribute.ember')
  const quenching = points('attribute.quenching')
  const { deft: ofDeft, ember: ofEmber, quenching: ofQuenching } = ATTRIBUTE_GAINS
  const slower =
    worn['slot.seal']?.unique === 'unique.brokenSeal' ? UNIQUE.brokenSeal.cooldownMore : 0
  const health =
    heroHealth(level, gloves.itemLevel, grit) + base('slot.hood', hoodHealth) + sum('affix.health')
  return {
    power: heroPower(level, head.itemLevel, might, sum('affix.damage') / 100),
    attackSpeed: Math.min(
      sum('affix.attackSpeed') / 100 + ofDeft.attackSpeed * deft,
      STAT_CAPS.attackSpeed,
    ),
    crit: sum('affix.crit') / 100 + ofDeft.crit * deft + (trait?.crit ?? 0),
    // 접사의 %는 레벨 1의 생명 100에 대한 것이라 그대로 더한다
    healthMax: health + jobHealth(health, job),
    armor:
      armorOf(apron.itemLevel) +
      ATTRIBUTE_GAINS.grit.armor * grit +
      base('slot.boots', bootsArmor) +
      sum('affix.armor') +
      (trait?.armor ?? 0),
    // 타고난 몫은 장비의 상한 밖이다
    moveSpeed:
      Math.min(
        base('slot.boots', () => BOOTS_SPEED) + sum('affix.moveSpeed') / 100,
        STAT_CAPS.moveSpeed,
      ) + (trait?.moveSpeed ?? 0),
    healOnKill: sum('affix.healOnKill'),
    scrapGain: sum('affix.scrapGain'),
    skillPower:
      ofEmber.skillPower * ember +
      base('slot.seal', sealSkill) +
      sum('affix.skillPower') / 100 +
      (trait?.skillPower ?? 0),
    quenchPower:
      ofQuenching.quenchPower * quenching +
      base('slot.nameTag', tagQuench) +
      sum('affix.quenchPower') / 100 +
      (trait?.quenchPower ?? 0),
    critDamage: Math.min(
      ofDeft.critDamage * deft + sum('affix.critDamage') / 100,
      STAT_CAPS.critDamage,
    ),
    heatGain: Math.min(ofEmber.heatGain * ember + sum('affix.heatGain') / 100, STAT_CAPS.heatGain),
    cooldown: Math.min(
      ofEmber.cooldown * ember + sum('affix.cooldown') / 100 - slower,
      STAT_CAPS.cooldown,
    ),
    temperTime: ofQuenching.temperTime * quenching,
    ailResist: Math.min(sum('affix.ailResist') / 100, STAT_CAPS.ailResist),
    flaskHeal:
      base('slot.belt', beltFlask) +
      sum('affix.flaskHeal') / 100 +
      BOTTLE_CRAFT_HEAL * (growth?.passives[BOTTLE_CRAFT] ?? 0),
    eliteDamage:
      Math.min(sum('affix.eliteDamage') / 100, STAT_CAPS.eliteDamage) + (trait?.bigDamage ?? 0),
  }
}

/** 타고난 생명의 몫. 다른 것을 모두 더한 뒤의 비율이고 정수로 맞춘다 */
export const jobHealth = (health: number, job: JobId | undefined): number =>
  job ? Math.round(health * JOBS[job].trait.health) : 0

/** 그 이름쇠를 끼고 있고 그 효과가 지금 직업에 듣는가. 연습장과 처음 상태에는 회차가 없다 */
export const uniqueWorn = (
  run: DeepReadonly<{ equipped: Equipped; growth: { worn: Worn }; job?: JobId }> | null | undefined,
  id: UniqueId,
): boolean =>
  !!run &&
  (UNIQUES[id].job === undefined || UNIQUES[id].job === run.job) &&
  (Object.values(run.equipped).some(({ unique }) => unique === id) ||
    Object.values(run.growth.worn).some(({ unique }) => unique === id))

/** 최대 생명이 바뀐 뒤의 생명. 비율을 지킨다. 장비를 갈아 끼우는 것만으로 차거나 닳지 않는다 */
export const refitHealth = (health: number, before: number, after: number): number =>
  Math.min((health / before) * after, after)

/** 주운 장비를 가장 앞의 빈 칸에 넣는다. 가득 찼으면 null이고 바닥에 남긴다 */
export function stow(bag: Bag, item: DeepReadonly<Item>): Bag | null {
  const index = bag.indexOf(null)
  return index < 0 ? null : bag.with(index, item)
}

/** 접사 하나를 아이템 레벨 몇으로 치는가. 피해 접사의 평균이 메머리 두 레벨쯤이다 */
const AFFIX_LEVELS = 2
/** 같은 부위끼리 견주는 어림값 */
const strengthOf = ({ itemLevel, affixes }: DeepReadonly<Item>): number =>
  itemLevel + AFFIX_LEVELS * affixes.length

/** 지금 낀 것보다 센가. 빈 부위에 낄 것도 낫다 */
export function isBetter(
  { equipped, growth: { worn } }: DeepReadonly<{ equipped: Equipped; growth: { worn: Worn } }>,
  item: DeepReadonly<Item>,
): boolean {
  const now = isExtraSlot(item.slot) ? worn[item.slot] : equipped[item.slot]
  return now === undefined || strengthOf(item) > strengthOf(now)
}

/** 낀 벌의 부위 */
export const setSlots = (
  run: DeepReadonly<{ equipped: Equipped; growth: { worn: Worn } }>,
  set: SetId,
): GearSlotId[] =>
  [...Object.values(run.equipped), ...Object.values(run.growth.worn)].flatMap((item) =>
    item.set === set ? [item.slot] : [],
  )

/** 지금 듣는 벌의 효과. 갖춘 수가 모자라거나 다른 직업의 벌이면 0이다 */
export function setActive(
  run: DeepReadonly<{ equipped: Equipped; growth: { worn: Worn }; job?: JobId }> | null | undefined,
  set: SetId,
): 0 | 2 | 4 {
  if (!run || (SETS[set].job !== undefined && SETS[set].job !== run.job)) return 0
  const count = setSlots(run, set).length
  return count >= 4 ? 4 : count >= 2 ? 2 : 0
}

/** 줍자마자 분해할 수 있는 등급. 낮은 것부터다. 담금강과 이름쇠는 없다 */
export const AUTO_TIERS = ['blackIron', 'redCopper', 'brass'] as const satisfies readonly GearTier[]

const SLOT_IDS: readonly SlotId[] = ['slot.head', 'slot.apron', 'slot.tongGloves']

/** 가방의 장비를 끼고, 벗은 장비를 그 칸에 넣는다. 빈 칸이면 null */
export function equip(
  equipped: Equipped,
  bag: Bag,
  index: number,
): { equipped: Equipped; bag: Bag } | null {
  const item = bag[index]
  const slot = SLOT_IDS.find((each) => each === item?.slot)
  // 새 부위는 `run.growth.worn`에 낀다(spec/growth.md)
  if (!item || !slot) return null
  return {
    equipped: { ...equipped, [slot]: item },
    bag: bag.with(index, equipped[slot]),
  }
}

/** 새 부위의 장비를 끼고, 벗은 것이 있으면 그 칸에 넣는다. 비어 있던 부위면 칸이 빈다 */
export function wearExtra(worn: Worn, bag: Bag, index: number): { worn: Worn; bag: Bag } | null {
  const item = bag[index]
  if (!item || !isExtraSlot(item.slot)) return null
  return { worn: { ...worn, [item.slot]: item }, bag: bag.with(index, worn[item.slot] ?? null) }
}

/** 가방의 장비를 쇳조각으로 바꾼다. 쇳조각 접사는 붙지 않는다. 빈 칸이면 null */
export function salvage(bag: Bag, index: number): { bag: Bag; scrap: number } | null {
  const item = bag[index]
  if (!item) return null
  return { bag: bag.with(index, null), scrap: salvageOf(item.tier, item.itemLevel) }
}

/** 줍자마자 분해할 장비인가. 잠근 것과, 지금 낀 것보다 세거나 빈 부위에 낄 것은 남긴다 */
export function meltsOnPickup(
  run: DeepReadonly<{ equipped: Equipped; growth: GrowthState }>,
  item: DeepReadonly<Item>,
): boolean {
  const { autoSalvage } = run.growth
  if (!autoSalvage || item.locked) return false
  const rank = (AUTO_TIERS as readonly GearTier[]).indexOf(item.tier)
  if (rank < 0 || rank > AUTO_TIERS.indexOf(autoSalvage)) return false
  return !isBetter(run, item)
}
