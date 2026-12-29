// 정비 화면의 셈. 뷰와 표에서 글과 숫자를 만든다. 그리지 않고 상태도 없다.

import { armorOf } from '../../data/balance.ts'
import { craftLevel } from '../../data/echo.ts'
import {
  beltFlask,
  bootsArmor,
  GEAR_SLOT_IDS,
  hoodHealth,
  sealSkill,
  tagQuench,
} from '../../data/gearExtra.ts'
import { GOODS, REGION_MATERIALS } from '../../data/goods.ts'
import { salvageOf } from '../../data/items.ts'
import { jobHead } from '../../data/jobs.ts'
import { HELPS } from '../../data/quests.ts'
import {
  forgeScale,
  RAISE_COST,
  RENEW_COST,
  REROLL_COST,
  SALVAGE_SCALES,
} from '../../data/reforge.ts'
import { UNIQUES } from '../../data/uniques.ts'
import type { BulkTier, StatLineData, StatSource } from '../../shared/growth.ts'
import type {
  GearSlotId,
  GearTier,
  GoodId,
  MaterialId,
  SheetStatId,
  UsableGoodId,
} from '../../shared/growthIds.ts'
import { CORDS_MAX, GOODS_MAX } from '../../shared/growthLimits.ts'
import type { HeadId } from '../../shared/ids.ts'
import type { DeepReadonly, Item } from '../../shared/types.ts'
import type { RunView } from '../../sim/view.ts'
import { headName, jobNow } from '../jobs.tsx'
import { say } from '../pondStrings.ko.ts'

export type ItemView = DeepReadonly<Item>
type Line = DeepReadonly<StatLineData>

/** 방울을 달 수 있는 고리의 수. sim의 `rattleRings`와 같다(시험이 맞대어 본다) */
export const openRings = ({ wedgesDriven }: Pick<RunView, 'wedgesDriven'>) =>
  Math.min(1 + wedgesDriven, 3)

// ── 장비 ──

/** 이름 밑의 둘째 줄. 메머리는 계열을, 이름쇠는 바탕이 무엇인지 적는다 */
export function kindLine({ slot, head, tier, itemLevel, unique, set }: ItemView): string {
  const base = say('gear.kind', say(`tier.${set ? 'set' : tier}`), say(slot), itemLevel)
  // 직업의 것이면 그 직업의 무기 이름이다
  return unique && head ? `${base} · ${headName(head, UNIQUES[unique].job)}` : base
}

const percent = (share: number) => String(Math.round(share * 1000) / 10)

/** 부위가 주는 바탕의 한 줄 */
export function baseLine({ slot, itemLevel }: ItemView): string {
  switch (slot) {
    case 'slot.head':
      return say('slot.head.base')
    case 'slot.apron':
      return say('slot.apron.base', armorOf(itemLevel))
    case 'slot.tongGloves':
      return say('slot.tongGloves.base', 8 + itemLevel)
    case 'slot.hood':
      return say('slot.hood.base', hoodHealth(itemLevel))
    case 'slot.boots':
      return say('slot.boots.base', bootsArmor(itemLevel))
    case 'slot.belt':
      return say('slot.belt.base', percent(beltFlask(itemLevel)))
    case 'slot.seal':
      return say('slot.seal.base', percent(sealSkill(itemLevel)))
    case 'slot.nameTag':
      return say('slot.nameTag.base', percent(tagQuench(itemLevel)))
  }
}

/** 두건부터인 몸, 손에 쥐는 무기, 거는 장신구의 차례다 */
export const FILTERS = ['all', 'body', 'head', 'trinket', 'goods'] as const
export type Filter = (typeof FILTERS)[number]
const BODY: readonly GearSlotId[] = ['slot.apron', 'slot.tongGloves', 'slot.hood', 'slot.boots']
export function passes(filter: Filter, slot: GearSlotId): boolean {
  if (filter === 'all' || filter === 'goods') return true
  if (filter === 'head') return slot === 'slot.head'
  return BODY.includes(slot) === (filter === 'body')
}

/** 그 부위에 낀 것 */
export function wornAt({ equipped, growth }: RunView, slot: GearSlotId): ItemView | null {
  return (
    (equipped as Partial<Record<GearSlotId, ItemView>>)[slot] ??
    (growth?.worn as Partial<Record<GearSlotId, ItemView>> | undefined)?.[slot] ??
    null
  )
}

const TIERS: readonly GearTier[] = ['blackIron', 'redCopper', 'brass', 'quenchSteel', 'named']
/** 줍자마자 분해할 수 있는 등급 */
export const MANY = ['blackIron', 'redCopper', 'brass'] as const
/** 한꺼번에 분해할 수 있는 등급 */
export const BULK = [...MANY, 'quenchSteel'] as const satisfies readonly BulkTier[]

/** 접사 하나를 아이템 레벨 몇으로 치는가 */
const AFFIX_LEVELS = 2
const strengthOf = ({ itemLevel, affixes }: ItemView) => itemLevel + AFFIX_LEVELS * affixes.length
/** 지금 낀 것보다 세거나, 빈 부위에 낄 것이다. sim의 `isBetter`와 같다(시험이 맞대어 본다) */
export function isBetter(run: RunView, item: ItemView): boolean {
  const now = wornAt(run, item.slot)
  return now === null || strengthOf(item) > strengthOf(now)
}

/** 한꺼번에 분해하면 없어질 칸과 얻을 것. 잠근 것, 벌, 이름쇠, 낀 것보다 나은 것은 남는다. sim의 `bulkCells`와 같다 */
export function salvageMany(run: RunView, upTo: BulkTier) {
  const indices: number[] = []
  let scrap = 0
  let scales = 0
  run.bag.forEach((item, i) => {
    if (!item || item.locked || item.unique || item.set || isBetter(run, item)) return
    if (TIERS.indexOf(item.tier) > TIERS.indexOf(upTo)) return
    indices.push(i)
    scrap += salvageOf(item.tier, item.itemLevel)
    scales += SALVAGE_SCALES[item.tier]
  })
  return { indices, scrap, scales }
}

export interface Cost {
  scrap: number
  materials: readonly { id: MaterialId; count: number }[]
}
export const canPay = ({ scrap, growth }: RunView, cost: Cost, times = 1): boolean =>
  scrap >= cost.scrap * times &&
  cost.materials.every(({ id, count }) => (growth?.goods[id] ?? 0) >= count * times)

const some = (id: MaterialId, count: number) => (count > 0 ? [{ id, count }] : [])
/** 등급을 올릴 때 낼 지역 재료. 가장 많이 가진 한 종류이고, 같으면 표의 차례다 */
export function regionMaterial(goods: DeepReadonly<Partial<Record<GoodId, number>>>): MaterialId {
  let best: MaterialId = REGION_MATERIALS[0][1]
  for (const [, id] of REGION_MATERIALS) if ((goods[id] ?? 0) > (goods[best] ?? 0)) best = id
  return best
}

/** 벼림의 값과 되벼리는 레벨이 따르는 레벨. sim의 `craftLevel`과 같다 */
const forgeLevel = ({ level, echo }: Pick<RunView, 'level' | 'echo'>): number =>
  craftLevel(level, echo?.tier ?? 0)

/** 대장장이의 부탁을 다 마쳤으면 쇳조각이 준다. 규칙은 sim의 `forgeMul`과 같다 */
const smithMul = ({ quests }: Pick<RunView, 'quests'>): number =>
  quests?.helps.includes('npc.smith') ? HELPS.smith.scrapMul : 1

export function rerollCost({ tier }: ItemView, run: RunView): Cost | null {
  const cost = REROLL_COST[tier]
  if (!cost) return null
  return {
    scrap: Math.round(cost.scrap * forgeScale(forgeLevel(run)) * smithMul(run)),
    materials: some('material.ironScale', cost.scales),
  }
}

/** 올릴 등급과 값. 이름쇠와 벌은 등급 대신 레벨을 올린다 */
export function raiseOf(
  { tier, itemLevel, set }: ItemView,
  run: RunView,
): { to: GearTier; cost: Cost } | null {
  const { growth } = run
  const level = forgeLevel(run)
  if (tier === 'named' || set) {
    if (itemLevel >= level) return null
    const { scrap, cores } = RENEW_COST
    return { to: 'named', cost: { scrap, materials: some('material.foremanCore', cores) } }
  }
  const raise = RAISE_COST[tier]
  if (!raise) return null
  return {
    to: raise.to,
    cost: {
      scrap: Math.round(raise.scrap * forgeScale(level) * smithMul(run)),
      materials: [
        ...some('material.ironScale', raise.scales),
        ...some(regionMaterial(growth?.goods ?? {}), raise.region),
      ],
    },
  }
}

export function goodCost(good: UsableGoodId): Cost {
  const { scrap, material } = GOODS[good]
  return { scrap, materials: material ? [material] : [] }
}
export const costText = ({ scrap, materials }: Cost): string =>
  [
    say('forge.cost', scrap),
    ...materials.map(({ id, count }) => say('forge.part', say(id), count)),
  ].join(' · ')

/** 가질 수 있는 수. 일곱 주머니를 차면 둘이 는다 */
export const goodLimit = (good: UsableGoodId, run: RunView): number =>
  (good === 'good.returnCord' ? CORDS_MAX : GOODS_MAX) +
  (wornAt(run, 'slot.belt')?.unique === 'unique.sevenPouches' ? 2 : 0) +
  (run.quests?.helps.includes('npc.grocer') ? HELPS.grocer.more : 0)

// ── 세부 수치 ──

/** 소수 한 자리까지 적는 것. 나머지 수는 정수다 */
const FINE: readonly SheetStatId[] = ['sheet.power']
/** 화면에 보이는 자리까지 맞춘 정수. 보이는 숫자끼리 빼야 차이가 어긋나지 않는다 */
function rounded({ id, unit }: Pick<Line, 'id' | 'unit'>, value: number): number {
  return Math.round(value * (unit === 'percent' ? 1000 : FINE.includes(id) ? 10 : 1))
}
function shown({ id, unit }: Pick<Line, 'id' | 'unit'>, whole: number): string {
  if (unit === 'percent') return `${whole / 10}%`
  return FINE.includes(id) ? (whole / 10).toFixed(1) : String(whole)
}
export const statText = (line: Line, value = line.value): string =>
  shown(line, rounded(line, value))

export interface SheetChange {
  id: SheetStatId | 'stat.damage' | 'stat.rate' | 'stat.heat'
  was: string
  next: string
  by: string
  up: boolean
}
/** 두 표에서 달라지는 줄만 */
export function sheetChanges(now: readonly Line[], next: readonly Line[]): SheetChange[] {
  return now.flatMap((line) => {
    const other = next.find(({ id }) => id === line.id)
    if (!other) return []
    const from = rounded(line, line.value)
    const to = rounded(line, other.value)
    if (from === to) return []
    return [
      {
        id: line.id,
        was: shown(line, from),
        next: shown(line, to),
        by: shown(line, Math.abs(to - from)),
        up: to > from,
      },
    ]
  })
}

/** 메머리의 계열이 다르면 힘이 같아도 한 대의 피해와 빠르기가 다르다. 달라지는 줄만 */
export function headChanges(
  now: readonly Line[],
  next: readonly Line[],
  from: HeadId,
  to: HeadId,
): SheetChange[] {
  const read = (sheet: readonly Line[], head: HeadId) => {
    const of = (id: SheetStatId) => sheet.find((line) => line.id === id)?.value ?? 0
    const { windup, strike, recover, lightMul, lightHeat } = jobHead(jobNow.value, head)
    return [
      ['stat.damage', of('sheet.power') * lightMul, 1],
      ['stat.rate', (60 * (1 + of('sheet.attackSpeed'))) / (windup + strike + recover), 2],
      ['stat.heat', lightHeat / 10, 1],
    ] as const
  }
  const after = read(next, to)
  return read(now, from).flatMap(([id, value, digits], i) => {
    const [was, will] = [value, after[i][1]].map((each) => Math.round(each * 10 ** digits))
    const text = (whole: number) => (whole / 10 ** digits).toFixed(digits)
    if (was === will) return []
    return [
      { id, was: text(was), next: text(will), by: text(Math.abs(will - was)), up: will > was },
    ]
  })
}

export const SHEET_GROUPS = [
  {
    title: 'sheet.group.strike',
    ids: [
      'sheet.power',
      'sheet.attackSpeed',
      'sheet.critChance',
      'sheet.critDamage',
      'sheet.eliteDamage',
    ],
  },
  {
    title: 'sheet.group.quench',
    ids: [
      'sheet.quenchPower',
      'sheet.heatGain',
      'sheet.temperTime',
      'sheet.skillPower',
      'sheet.cooldown',
    ],
  },
  {
    title: 'sheet.group.endure',
    ids: [
      'sheet.healthMax',
      'sheet.armor',
      'sheet.moveSpeed',
      'sheet.ailResist',
      'sheet.flaskHeal',
      'sheet.healOnKill',
      'sheet.scrapGain',
    ],
  },
] as const satisfies readonly { title: string; ids: readonly SheetStatId[] }[]

export function sourceText(
  source: DeepReadonly<StatSource>,
  points: (id: Extract<StatSource, { from: 'attribute' }>['id']) => number,
): string {
  switch (source.from) {
    case 'base':
      return say('part.base')
    case 'level':
      return say('part.level')
    case 'attribute':
      return say('part.attribute', say(source.id), points(source.id))
    case 'gear':
      return say('part.gear', say(source.slot))
    case 'job':
      return say('part.job', say(source.id))
    case 'passive':
      return say(source.id)
    case 'effect':
      return say('part.effect', say(source.id))
    case 'mastery':
      return say('mastery.part', say(source.id))
    case 'cap':
      return say('part.cap')
  }
}

/** 큰 것부터. 상한은 늘 마지막이다 */
export const partsOf = ({ parts }: Line) =>
  parts.toSorted(
    (a, b) =>
      Number(a.source.from === 'cap') - Number(b.source.from === 'cap') ||
      Math.abs(b.amount) - Math.abs(a.amount),
  )
export const signed = (line: Line, amount: number): string => {
  const whole = rounded(line, amount)
  return `${whole < 0 ? '-' : '+'}${shown(line, Math.abs(whole))}`
}

export { GEAR_SLOT_IDS }
