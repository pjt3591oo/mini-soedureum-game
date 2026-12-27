// 능력치 화면의 세부 수치 17줄과 그 까닭(spec/growth.md의 1.1절). `gearStats`와 같은 항을 쓴다.
import { ATTRIBUTE_GAINS, STAT_CAPS } from '../../data/attributes.ts'
import { armorOf } from '../../data/balance.ts'
import {
  BOOTS_SPEED,
  beltFlask,
  bootsArmor,
  GEAR_SLOT_IDS,
  hoodHealth,
  sealSkill,
  tagQuench,
} from '../../data/gearExtra.ts'
import { CRIT_MUL } from '../../data/heads.ts'
import { JOBS, jobHead } from '../../data/jobs.ts'
import { PASSIVES } from '../../data/passives.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { StatLineData, StatPart } from '../../shared/growth.ts'
import type { AttributeId, GearAffixId, GearSlotId, SheetStatId } from '../../shared/growthIds.ts'
import type { HeadId } from '../../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../../shared/jobs.ts'
import type { DeepReadonly, Item } from '../../shared/types.ts'
import { type Equipped, type GrowthPart, jobHealth } from './gear.ts'

type Source = StatPart['source']
const BASE: Source = { from: 'base' }
const LEVEL: Source = { from: 'level' }

/** 0인 몫은 적지 않고, 상한에 걸린 만큼은 음수로 적는다 */
function line(
  id: SheetStatId,
  unit: StatLineData['unit'],
  rows: readonly (readonly [Source, number])[],
  cap = Number.POSITIVE_INFINITY,
  /** 상한 밖에서 더하는 몫 */
  after: readonly (readonly [Source, number])[] = [],
): StatLineData {
  const parts = rows
    .filter(([, amount]) => amount !== 0)
    .map(([source, amount]): StatPart => ({ source, amount }))
  const sum = parts.reduce((total, { amount }) => total + amount, 0)
  if (sum > cap) parts.push({ source: { from: 'cap' }, amount: cap - sum })
  let value = Math.min(sum, cap)
  for (const [source, amount] of after) {
    if (amount === 0) continue
    parts.push({ source, amount })
    value += amount
  }
  return { id, value, unit, parts }
}

/** `head`는 메머리의 종류가 적히지 않은 장비에 쓴다 */
export function sheetOf(
  level: number,
  equipped: Equipped,
  growth: GrowthPart,
  head: HeadId = 'head.pick',
  job: JobId = DEFAULT_JOB,
): StatLineData[] {
  const { worn, passives } = growth
  const { trait } = JOBS[job]
  const born = (amount: number): [Source, number] => [{ from: 'job', id: job }, amount]
  const itemIn = (slot: GearSlotId): DeepReadonly<Item> | undefined =>
    slot === 'slot.head' || slot === 'slot.apron' || slot === 'slot.tongGloves'
      ? equipped[slot]
      : worn[slot]
  const affix = (slot: GearSlotId, id: GearAffixId) =>
    (itemIn(slot)?.affixes ?? []).reduce((sum, each) => sum + (each.id === id ? each.value : 0), 0)
  /** 부위마다 한 줄. `own`은 접사가 아닌 부위의 기본 수치다 */
  const gear = (
    id: GearAffixId,
    scale: number,
    own: Partial<Record<GearSlotId, (itemLevel: number, item: DeepReadonly<Item>) => number>> = {},
  ) =>
    GEAR_SLOT_IDS.map((slot): [Source, number] => {
      const item = itemIn(slot)
      const base = item ? (own[slot]?.(item.itemLevel, item) ?? 0) : 0
      return [{ from: 'gear', slot }, base + affix(slot, id) * scale]
    })
  const attribute = (id: AttributeId, gain: number): [Source, number] => [
    { from: 'attribute', id },
    gain * growth.attributes[id],
  ]
  const { might, grit, deft, ember, quenching } = ATTRIBUTE_GAINS

  // W = 10 × 메머리 × (1 + 레벨 + 완력 + 접사). 곱을 차례대로 늘어난 만큼으로 편다
  const forged = 10 * (1 + 0.04 * (equipped['slot.head'].itemLevel - 1))
  const power = line('sheet.power', 'number', [
    [BASE, 10],
    ...gear('affix.damage', forged / 100, { 'slot.head': () => forged - 10 }).slice(0, 1),
    [LEVEL, forged * 0.02 * (level - 1)],
    attribute('attribute.might', forged * might.power),
    ...gear('affix.damage', forged / 100).slice(1),
  ])
  const health: [Source, number][] = [
    [BASE, 100],
    [LEVEL, 4 * (level - 1)],
    attribute('attribute.grit', 100 * grit.health),
    ...gear('affix.health', 1, {
      'slot.tongGloves': (itemLevel) => 8 + itemLevel,
      'slot.hood': hoodHealth,
    }),
  ]
  return [
    power,
    line(
      'sheet.attackSpeed',
      'percent',
      [attribute('attribute.deft', deft.attackSpeed), ...gear('affix.attackSpeed', 0.01)],
      STAT_CAPS.attackSpeed,
    ),
    line(
      'sheet.critChance',
      'percent',
      [
        [BASE, jobHead(job, equipped['slot.head'].head ?? head).critChance],
        attribute('attribute.deft', deft.crit),
        ...gear('affix.crit', 0.01),
        born(trait.crit),
      ],
      STAT_CAPS.critChance,
    ),
    line(
      'sheet.critDamage',
      'percent',
      [
        [BASE, CRIT_MUL - 1],
        attribute('attribute.deft', deft.critDamage),
        ...gear('affix.critDamage', 0.01),
      ],
      CRIT_MUL - 1 + STAT_CAPS.critDamage,
    ),
    line('sheet.skillPower', 'percent', [
      attribute('attribute.ember', ember.skillPower),
      ...gear('affix.skillPower', 0.01, { 'slot.seal': sealSkill }),
      born(trait.skillPower),
    ]),
    line('sheet.quenchPower', 'percent', [
      attribute('attribute.quenching', quenching.quenchPower),
      ...gear('affix.quenchPower', 0.01, { 'slot.nameTag': tagQuench }),
      born(trait.quenchPower),
    ]),
    line(
      'sheet.heatGain',
      'percent',
      [attribute('attribute.ember', ember.heatGain), ...gear('affix.heatGain', 0.01)],
      STAT_CAPS.heatGain,
    ),
    line('sheet.healthMax', 'number', [
      ...health,
      born(
        jobHealth(
          health.reduce((sum, [, amount]) => sum + amount, 0),
          job,
        ),
      ),
    ]),
    line('sheet.armor', 'number', [
      attribute('attribute.grit', grit.armor),
      ...gear('affix.armor', 1, { 'slot.apron': armorOf, 'slot.boots': bootsArmor }),
      born(trait.armor),
    ]),
    line(
      'sheet.moveSpeed',
      'percent',
      gear('affix.moveSpeed', 0.01, { 'slot.boots': () => BOOTS_SPEED }),
      STAT_CAPS.moveSpeed,
      [born(trait.moveSpeed)],
    ),
    line(
      'sheet.cooldown',
      'percent',
      [
        attribute('attribute.ember', ember.cooldown),
        ...gear('affix.cooldown', 0.01, {
          'slot.seal': (_, { unique }) =>
            unique === 'unique.brokenSeal' ? -UNIQUE.brokenSeal.cooldownMore : 0,
        }),
      ],
      STAT_CAPS.cooldown,
    ),
    line('sheet.temperTime', 'percent', [attribute('attribute.quenching', quenching.temperTime)]),
    line('sheet.ailResist', 'percent', gear('affix.ailResist', 0.01), STAT_CAPS.ailResist),
    line('sheet.flaskHeal', 'percent', [
      ...gear('affix.flaskHeal', 0.01, { 'slot.belt': beltFlask }),
      [
        { from: 'passive', id: 'passive.bottleCraft' },
        PASSIVES.bottleCraft[passives['passive.bottleCraft'] ?? 0],
      ],
    ]),
    line('sheet.eliteDamage', 'percent', gear('affix.eliteDamage', 0.01), STAT_CAPS.eliteDamage, [
      born(trait.bigDamage),
    ]),
    line('sheet.healOnKill', 'number', gear('affix.healOnKill', 1)),
    line('sheet.scrapGain', 'percent', gear('affix.scrapGain', 0.01)),
  ]
}
