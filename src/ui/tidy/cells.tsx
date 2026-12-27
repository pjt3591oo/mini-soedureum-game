// 정비 화면의 칸. 크기는 놓인 자리의 `--cell`이 정한다. 고르고 끄는 규칙이 모두 같다.
import type { ComponentChildren } from 'preact'
import type { GearSlotId, GoodId } from '../../shared/growthIds.ts'
import { itemName, lookOf } from '../gear.ts'
import { GOOD_GLYPHS } from '../growthIcons.tsx'
import { GearGlyph, LockGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import { type Spot, spotText } from './dragItem.ts'
import type { ItemView } from './tidyModel.ts'
import { TierMark } from './tierMark.tsx'

export interface CellProps {
  spot?: Spot
  /** 끌 수 있다 */
  grab?: boolean
  pressed: boolean
  /** 끄는 동안 붙는 이름 */
  drop?: string
  onPick(): void
  /** Enter나 두 번 누르기 */
  onUse?(): void
}

function Cell({
  spot,
  grab = false,
  pressed,
  drop = '',
  onPick,
  onUse,
  name,
  tip,
  class: extra = '',
  children,
}: CellProps & { name: string; tip?: string; class?: string; children?: ComponentChildren }) {
  return (
    <button
      type="button"
      class={`cell ${extra}${drop}`}
      aria-pressed={pressed}
      aria-label={name}
      data-spot={spot && spotText(spot)}
      data-tip={tip}
      data-grab={grab ? '' : undefined}
      onFocus={onPick}
      // 키가 부른 click은 detail이 0이다. 그때만 바로 쓴다
      onClick={(event) => (event.detail === 0 && pressed ? onUse?.() : onPick())}
      onDblClick={onUse}
    >
      {children}
    </button>
  )
}

export function ItemCell({
  item,
  slot,
  dim = false,
  doomed = false,
  better = false,
  ...props
}: CellProps & {
  item: ItemView | null
  /** 비었을 때 보일 부위 */
  slot?: GearSlotId
  /** 거르기에서 빠졌다 */
  dim?: boolean
  /** 한꺼번에 분해하면 없어진다. 빗금을 긋는다 */
  doomed?: boolean
  /** 지금 낀 것보다 낫다 */
  better?: boolean
}) {
  if (!item) {
    return (
      <Cell {...props} name={say('goods.quickEmpty')} class="vacant">
        {slot && <GearGlyph item={{ slot, tier: 'blackIron', itemLevel: 1, affixes: [] }} />}
      </Cell>
    )
  }
  const name = [
    say('bag.itemLabel', itemName(item), item.itemLevel),
    item.locked && say('gear.lockedMark'),
    doomed && say('gear.many.doomed'),
    better && say('loot.better'),
  ]
  return (
    <Cell
      {...props}
      tip={props.spot && `spot ${spotText(props.spot)}`}
      name={name.filter(Boolean).join(', ')}
      class={`tier-${lookOf(item)}${dim ? ' dimmed' : ''}${doomed ? ' doomed' : ''}`}
    >
      <GearGlyph item={item} />
      <TierMark tier={lookOf(item)} />
      <small>{item.itemLevel}</small>
      {better && <i class="better">▲</i>}
      {item.locked && <LockGlyph />}
    </Cell>
  )
}

export function GoodCell({ good, count, ...props }: CellProps & { good: GoodId; count: number }) {
  return (
    <Cell
      {...props}
      tip={`good ${good}`}
      name={`${say(good)} ${count}`}
      class={count === 0 ? 'good none' : 'good'}
    >
      {GOOD_GLYPHS[good]()}
      <small>{count}</small>
    </Cell>
  )
}

/** 스킬과 지속 효과와 방울. 그림은 부르는 쪽이 준다 */
export const PlainCell = Cell
