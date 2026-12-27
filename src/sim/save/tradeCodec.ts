// 저장의 선택 칸 `trade`를 검사해 고친다. 던지지 않는다. 틀이 깨졌으면 칸을 버려 첫 들임으로 돌아간다.
import { SHOP_MATERIALS, TRADE } from '../../data/trade.ts'
import type { TradeSave } from '../../shared/trade.ts'
import { fullShelf, isFreshTrade } from '../growth/tradeState.ts'

type Raw = Readonly<Record<string, unknown>>
const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function inspectTrade(
  root: Raw,
  level: number,
  /** 연 되울림까지 셈한 진열의 가장 높은 레벨 */
  most: number,
  repair: (path: string) => void,
): TradeSave | null {
  if (!Object.hasOwn(root, 'trade')) return null
  const raw = root.trade
  if (!isObject(raw)) {
    repair('trade')
    return null
  }
  /** 범위 안의 정수. 수가 아니면 `other`다 */
  const whole = (
    from: Raw,
    key: string,
    low: number,
    high: number,
    other: number,
    path: string,
  ) => {
    const value = Object.hasOwn(from, key) ? from[key] : undefined
    const isNumber = typeof value === 'number' && !Number.isNaN(value)
    const fixed = isNumber ? Math.min(Math.max(Math.floor(value), low), high) : other
    if (fixed !== value) repair(path)
    // −0은 0으로 읽는다
    return fixed + 0
  }
  const round = whole(raw, 'round', 0, Number.MAX_SAFE_INTEGER, 0, 'trade.round')
  const own = whole(raw, 'level', 1, most, level, 'trade.level')
  const age = whole(raw, 'age', 0, TRADE.restockTicks - 1, 0, 'trade.age')

  const rawSold = Object.hasOwn(raw, 'soldOut') ? raw.soldOut : undefined
  const list = Array.isArray(rawSold) ? rawSold : []
  const soldOut = Array.from({ length: TRADE.gear }, (_, i) => i).filter((i) => list.includes(i))
  if (rawSold !== list || soldOut.length !== list.length) repair('trade.soldOut')

  const materials = fullShelf()
  const rawLeft = Object.hasOwn(raw, 'materials') ? raw.materials : undefined
  if (!isObject(rawLeft)) repair('trade.materials')
  else {
    if (Object.keys(rawLeft).some((id) => !SHOP_MATERIALS.some((each) => each === id))) {
      repair('trade.materials')
    }
    const full = TRADE.materialStock
    for (const id of SHOP_MATERIALS) {
      materials[id] = whole(rawLeft, id, 0, full, full, `trade.materials.${id}`)
    }
  }
  const trade = { round, level: own, age, soldOut, materials }
  return isFreshTrade(trade, level) ? null : trade
}
