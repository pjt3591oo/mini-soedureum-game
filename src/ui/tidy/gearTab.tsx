// 장비와 가방(spec/growth.md의 7.3절). 왼쪽 공구 걸이, 가운데 가방이나 보관함이나 물건, 오른쪽 상세.
import { useState } from 'preact/hooks'
import { MATERIAL_IDS, USABLE_GOOD_IDS } from '../../data/goods.ts'
import { salvageOf } from '../../data/items.ts'
import {
  type BulkTier,
  type ItemPlace,
  LOOT_FILTERS,
  type QuickIndex,
} from '../../shared/growth.ts'
import type { GearSlotId, GoodId, UsableGoodId } from '../../shared/growthIds.ts'
import { EXTRA_SLOT_IDS } from '../../shared/growthIds.ts'
import { itemName, lookOf } from '../gear.ts'
import { GOOD_GLYPHS } from '../growthIcons.tsx'
import { HoldButton } from '../holdButton.tsx'
import { jobOf } from '../jobs.tsx'
import { opened } from '../openTabs.ts'
import { GearGlyph, LockGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import { setShift } from '../sets.tsx'
import { tapSound } from '../tapSound.ts'
import type { GearTabProps } from '../tidyTypes.ts'
import { BodyRail } from './bodyRail.tsx'
import { Card } from './card.tsx'
import { CarriedAt } from './carried.tsx'
import { GoodCell, ItemCell } from './cells.tsx'
import { dropClass, type Spot, spotText, useDrag } from './dragItem.ts'
import { FoeNear } from './foeNear.tsx'
import { Forge } from './forge.tsx'
import { CardHead, Changes, ItemCard } from './itemCard.tsx'
import { useKept } from './kept.ts'
import {
  BULK,
  canPay,
  costText,
  FILTERS,
  type Filter,
  goodCost,
  goodLimit,
  headChanges,
  type ItemView,
  isBetter,
  MANY,
  passes,
  salvageMany,
  sheetChanges,
  wornAt,
} from './tidyModel.ts'
import { useKeys } from './useKeys.ts'

type Picked =
  Extract<Spot, { in: 'bag' | 'stash' | 'worn' | 'quick' }> | { in: 'good'; good: GoodId }
type Panel = 'detail' | 'forge' | 'many' | 'auto'
const SORTS = ['slot', 'tier', 'level'] as const
const QUICKS = [0, 1, 2, 3] as const satisfies QuickIndex[]
const isUsable = (good: GoodId): good is UsableGoodId => good.startsWith('good.')
const isExtra = (slot: GearSlotId) => (EXTRA_SLOT_IDS as readonly GearSlotId[]).includes(slot)

export function GearTab(props: GearTabProps) {
  const { run, send } = props
  const { bag, growth } = run
  const open = opened(run)
  /** 보관함은 보관지기, 벼림과 만들기는 대장장이 곁에서도 연다 */
  const atStash = growth?.atStash ?? false
  const atForge = growth?.atForge ?? false
  const [where, look] = useKept<ItemPlace['in']>(
    'gear.where',
    // 보관지기에게서 열었으면 보관함부터 보인다
    growth?.atStash && !growth.atBell ? 'stash' : 'bag',
  )
  const [filter, sift] = useKept<Filter>('gear.filter', 'all')
  const [picked, choose] = useKept<Picked>('gear.picked', { in: 'worn', slot: 'slot.head' })
  const [sort, nextSort] = useKept('gear.sort', 0)
  const [wanted, turn] = useState<Panel>('detail')
  const [upTo, limit] = useState<BulkTier>('redCopper')
  const dragging = useDrag(run, (command) => {
    send(command)
    if (command.type === 'equip' || command.type === 'unequip') tapSound('wear')
  })

  const list = where === 'stash' && atStash ? 'stash' : 'bag'
  const items: readonly (ItemView | null)[] = list === 'stash' ? (growth?.stash ?? []) : bag
  const onGoods = filter === 'goods'
  const itemOf = (spot: Picked): ItemView | null => {
    if (spot.in === 'worn') return wornAt(run, spot.slot)
    if (spot.in === 'bag') return bag[spot.index] ?? null
    return spot.in === 'stash' && atStash ? (growth?.stash[spot.index] ?? null) : null
  }
  const item = itemOf(picked)
  const good =
    picked.in === 'good' ? picked.good : picked.in === 'quick' ? growth?.quick[picked.index] : null
  const panel = wanted === 'forge' && !(item && picked.in !== 'stash') ? 'detail' : wanted
  /** 한꺼번에 분해하면 없어질 칸 */
  const doomed = panel === 'many' && list === 'bag' ? salvageMany(run, upTo).indices : []

  const pick = (next: Picked) => {
    if (spotText(next as Spot) === spotText(picked as Spot)) return
    choose(next)
    if (panel === 'many' || panel === 'auto') turn('detail')
  }
  const isPicked = (spot: Picked) => spotText(spot as Spot) === spotText(picked as Spot)
  const equip = (index: number) => {
    if (!bag[index]) return
    send({ type: 'equip', index })
    if (!run.threatened) tapSound('wear')
  }
  const move = (from: ItemPlace) => {
    const to = from.in === 'bag' ? 'stash' : 'bag'
    const cells: readonly unknown[] = to === 'bag' ? bag : (growth?.stash ?? [])
    const index = cells.indexOf(null)
    // 자리가 없으면 첫 칸으로 보내 거절된 까닭을 듣지 않고, 바꾸지도 않는다
    if (index >= 0) send({ type: 'moveItem', from, to: { in: to, index } })
  }
  const place: ItemPlace | null =
    item && (picked.in === 'bag' || picked.in === 'stash')
      ? { in: picked.in, index: picked.index }
      : null
  const setQuick = (slot: QuickIndex) => {
    if (!good || !isUsable(good)) return
    send({ type: 'setQuick', slot, good: growth?.quick[slot] === good ? null : good })
  }
  useKeys({
    KeyH:
      place && item ? () => send({ type: 'lockItem', at: place, locked: !item.locked }) : undefined,
    KeyG: place && atStash ? () => move(place) : undefined,
    KeyB:
      item && atForge && open.forge && picked.in !== 'stash'
        ? () => turn(panel === 'forge' ? 'detail' : 'forge')
        : undefined,
    Digit1: () => setQuick(0),
    Digit2: () => setQuick(1),
    Digit3: () => setQuick(2),
    Digit4: () => setQuick(3),
  })

  /** 몸에서 비출 부위. 끄는 동안에는 끄는 것의 자리다 */
  const from = dragging?.from
  const held =
    from && 'index' in from && from.in !== 'quick' && from.in !== 'skillSlot' ? from : null
  const lit =
    (held && itemOf(held)?.slot) ?? (picked.in === 'worn' ? picked.slot : (item?.slot ?? null))

  const stashAll = () => {
    const free = (growth?.stash ?? []).flatMap((each, i) => (each ? [] : [i]))
    bag.forEach((each, index) => {
      const to = each && free.shift()
      if (typeof to === 'number') {
        send({ type: 'moveItem', from: { in: 'bag', index }, to: { in: 'stash', index: to } })
      }
    })
  }

  return (
    <>
      <BodyRail
        player={props.player}
        job={jobOf(run)}
        lit={lit}
        slotOf={(slot) => {
          const worn = wornAt(run, slot)
          const spot = { in: 'worn', slot } as const
          return (
            <>
              <ItemCell
                item={worn}
                slot={slot}
                spot={spot}
                grab={worn !== null && isExtra(slot)}
                pressed={isPicked(spot)}
                drop={dropClass(dragging, spot, run)}
                onPick={() => pick(spot)}
              />
              <p class={worn ? `tier-${lookOf(worn)}` : 'dim'}>
                <b>{worn ? itemName(worn) : say(slot)}</b>
                <span>
                  {worn ? say('bag.itemLevel', say(slot), worn.itemLevel) : say('gear.vacant')}
                </span>
              </p>
            </>
          )
        }}
      />

      <section class="pane store">
        <div class="store-head">
          <button
            type="button"
            class="plain"
            aria-current={list === 'bag'}
            onClick={() => look('bag')}
          >
            {say('gear.bag', bag.filter(Boolean).length, bag.length)}
          </button>
          {atStash && (
            <button
              type="button"
              class="plain"
              aria-current={list === 'stash'}
              onClick={() => look('stash')}
            >
              {say(
                'gear.stash',
                growth?.stash.filter(Boolean).length ?? 0,
                growth?.stash.length ?? 0,
              )}
            </button>
          )}
          {!atStash && (
            <p class="stash-closed">
              <LockGlyph />
              <span>
                <b>{say('gear.stashName')}</b>
                {say('tidy.atBellOnly')}
              </span>
            </p>
          )}
          <button
            type="button"
            class="plain sort"
            onClick={() => {
              send({ type: 'sortBag', by: SORTS[sort], in: list })
              nextSort((sort + 1) % SORTS.length)
            }}
          >
            {say('gear.sort', say(`gear.sort.${SORTS[sort]}`))}
          </button>
        </div>
        <div class="filters">
          {FILTERS.map((each) => (
            <button
              type="button"
              class="plain"
              key={each}
              aria-current={each === filter}
              onClick={() => {
                sift(each)
                // 물건을 열면 가진 첫 물건을 고른다. 빈 칸의 설명이 남지 않게 한다
                const first = USABLE_GOOD_IDS.find((id) => growth?.goods[id])
                if (each === 'goods' && first) choose({ in: 'good', good: first })
              }}
            >
              {say(`gear.filter.${each}`)}
            </button>
          ))}
        </div>

        {onGoods ? (
          <Goods
            {...props}
            pressed={isPicked}
            onPick={pick}
            onUse={(id) => send({ type: 'useGood', good: id })}
            dropOf={(spot) => dropClass(dragging, spot, run)}
          />
        ) : (
          <>
            <div class={`grid of-${list}`}>
              {items.map((each, index) => {
                const spot = { in: list, index } as const
                return (
                  <ItemCell
                    // biome-ignore lint/suspicious/noArrayIndexKey: 칸은 자리가 곧 이름이다
                    key={index}
                    item={each}
                    spot={spot}
                    grab={each !== null}
                    dim={each !== null && !passes(filter, each.slot)}
                    doomed={doomed.includes(index)}
                    better={each !== null && isBetter(run, each)}
                    pressed={isPicked(spot)}
                    drop={dropClass(dragging, spot, run)}
                    onPick={() => pick(spot)}
                    onUse={() => (list === 'bag' ? equip(index) : move(spot))}
                  />
                )
              })}
            </div>
            {!items.some(Boolean) && (
              <p class="dim">{say(list === 'bag' ? 'gear.empty' : 'gear.stashEmpty')}</p>
            )}
            <div class="store-foot">
              <button
                type="button"
                class="plain"
                onClick={() => {
                  // 분해는 가방의 것만 한다. 없어질 칸이 보이게 가방으로 돌아온다
                  look('bag')
                  turn(panel === 'many' ? 'detail' : 'many')
                }}
              >
                {say('gear.many.open', salvageMany(run, 'quenchSteel').indices.length)}
              </button>
              <button
                type="button"
                class="plain"
                aria-pressed={panel === 'auto'}
                onClick={() => turn(panel === 'auto' ? 'detail' : 'auto')}
              >
                {growth?.autoSalvage
                  ? say('gear.auto.now', say(`gear.many.${growth.autoSalvage}`))
                  : say('gear.auto')}
              </button>
              <button
                type="button"
                class="plain"
                aria-pressed={panel === 'auto'}
                onClick={() => turn(panel === 'auto' ? 'detail' : 'auto')}
              >
                {say('loot.showNow', say(`loot.${growth?.lootFilter ?? 'all'}`))}
              </button>
              {atStash && list === 'bag' && (
                <button type="button" class="plain" onClick={stashAll}>
                  {say('gear.allToStash')}
                </button>
              )}
            </div>
          </>
        )}
      </section>

      <section class="pane side">
        {panel === 'many' ? (
          <SalvageMany {...props} upTo={upTo} onLimit={limit} onBack={() => turn('detail')} />
        ) : panel === 'auto' ? (
          <AutoSalvagePanel {...props} onBack={() => turn('detail')} />
        ) : panel === 'forge' && item && picked.in !== 'stash' ? (
          <Forge
            {...props}
            item={item}
            at={picked.in === 'worn' ? { worn: picked.slot } : { bag: (picked as ItemPlace).index }}
            onBack={() => turn('detail')}
          />
        ) : item ? (
          <>
            <Card key={spotText(picked as Spot)}>
              <ItemCard item={item}>
                <Compare {...props} item={item} worn={picked.in === 'worn'} />
              </ItemCard>
            </Card>
            <div class="acts">
              {run.threatened && <FoeNear />}
              {place?.in === 'bag' && (
                <button
                  type="button"
                  aria-disabled={run.threatened}
                  data-tap="none"
                  onClick={() => equip(place.index)}
                >
                  {say('gear.equip')}
                  <kbd>Enter</kbd>
                </button>
              )}
              {picked.in === 'worn' && isExtra(picked.slot) && (
                <button
                  type="button"
                  aria-disabled={run.threatened}
                  data-tap="wear"
                  onClick={() => send({ type: 'unequip', slot: picked.slot })}
                >
                  {say('gear.unequip')}
                </button>
              )}
              {place && (
                <button
                  type="button"
                  onClick={() => send({ type: 'lockItem', at: place, locked: !item.locked })}
                >
                  {say(item.locked ? 'gear.unlock' : 'gear.lock')}
                  <kbd>H</kbd>
                </button>
              )}
              {place && atStash && (
                <button type="button" onClick={() => move(place)}>
                  {say(place.in === 'bag' ? 'gear.toStash' : 'gear.toBag')}
                  <kbd>G</kbd>
                </button>
              )}
              {atForge && place?.in !== 'stash' && (
                <button
                  type="button"
                  aria-disabled={!open.forge}
                  data-tip={open.forge ? undefined : 'say forge.closed'}
                  onClick={() => open.forge && turn('forge')}
                >
                  {say('gear.forge')}
                  <kbd>B</kbd>
                </button>
              )}
              {place?.in === 'bag' && (
                <HoldButton
                  class="wide"
                  code="KeyX"
                  locked={run.threatened || item.locked === true}
                  onHold={() => send({ type: 'salvage', index: place.index })}
                >
                  {say('gear.salvage', salvageOf(item.tier, item.itemLevel))}
                  <kbd>X</kbd>
                </HoldButton>
              )}
            </div>
          </>
        ) : good ? (
          <GoodSide {...props} good={good} atForge={atForge} onQuick={setQuick} />
        ) : (
          <p class="dim">{picked.in === 'worn' ? say('gear.vacant') : say('goods.quickEmpty')}</p>
        )}
      </section>

      {dragging && <Carried from={dragging.from} x={dragging.x} y={dragging.y} run={run} />}
    </>
  )
}

export function Compare({
  run,
  previewSheet,
  item,
  worn,
}: Pick<GearTabProps, 'run' | 'previewSheet'> & { item: ItemView; worn: boolean }) {
  const now = run.growth?.sheet ?? []
  if (now.length === 0) return null
  if (worn && !isExtra(item.slot)) return null
  const against = wornAt(run, item.slot)
  const next = previewSheet(worn ? null : item, item.slot)
  const effectOf = (each: ItemView | null) => (each?.unique ? say(each.unique) : null)
  const gains = worn ? null : effectOf(item)
  const loses = effectOf(against)
  const sets = setShift(item.slot, against?.set, worn ? undefined : item.set)
  return (
    <Changes
      title={say(worn ? 'gear.compareOff' : 'gear.compare')}
      changes={[
        ...(item.head && against?.head ? headChanges(now, next, against.head, item.head) : []),
        ...sheetChanges(now, next),
      ]}
      gains={[...(gains && gains !== loses ? [gains] : []), ...sets.gains]}
      loses={[...(loses && gains !== loses ? [loses] : []), ...sets.loses]}
    />
  )
}

function SalvageMany({
  run,
  send,
  upTo,
  onLimit,
  onBack,
}: GearTabProps & { upTo: BulkTier; onLimit(upTo: BulkTier): void; onBack(): void }) {
  const { indices, scrap, scales } = salvageMany(run, upTo)
  return (
    <>
      <Card>
        <h3>{say('gear.many')}</h3>
        <div class="choices-row">
          {BULK.map((each) => (
            <button
              type="button"
              class="plain"
              key={each}
              aria-pressed={each === upTo}
              onClick={() => onLimit(each)}
            >
              {say(
                'gear.many.count',
                say(`gear.many.${each}`),
                salvageMany(run, each).indices.length,
              )}
            </button>
          ))}
        </div>
        <p>
          {indices.length > 0
            ? say('gear.many.sum', indices.length, scrap, scales)
            : say('gear.many.none')}
        </p>
        <p class="dim">{say('gear.many.kept')}</p>
      </Card>
      <div class="acts">
        {run.threatened && <FoeNear />}
        <HoldButton
          class="wide"
          locked={indices.length === 0 || run.threatened}
          onHold={() => {
            send({ type: 'salvageTiers', upTo })
            onBack()
          }}
        >
          {say('gear.many.go')}
        </HoldButton>
        <button type="button" class="wide" onClick={onBack}>
          {say('gear.many.back')}
        </button>
      </div>
    </>
  )
}

/** 줍는 대로 분해할 등급과 바닥 장비를 거를 등급. 고르면 바로 들고, 싸우는 중에도 바꿀 수 있다 */
function AutoSalvagePanel({ run, send, labels, onBack }: GearTabProps & { onBack(): void }) {
  const now = run.growth?.autoSalvage ?? null
  return (
    <>
      <Card>
        <h3>{say('gear.auto')}</h3>
        <div class="choices-row">
          {[null, ...MANY].map((each) => (
            <button
              type="button"
              class="plain"
              key={each ?? 'off'}
              aria-pressed={each === now}
              onClick={() => send({ type: 'setAutoSalvage', upTo: each })}
            >
              {say(each ? `gear.many.${each}` : 'gear.auto.off')}
            </button>
          ))}
        </div>
        <p>{say('gear.auto.help')}</p>
        <h3>{say('loot.show')}</h3>
        <div class="choices-row">
          {LOOT_FILTERS.map((each) => (
            <button
              type="button"
              class="plain"
              key={each}
              aria-pressed={each === (run.growth?.lootFilter ?? 'all')}
              onClick={() => send({ type: 'setLootFilter', show: each })}
            >
              {say(`loot.${each}`)}
            </button>
          ))}
        </div>
        <p>{say('loot.help', labels.lootFilter)}</p>
      </Card>
      <div class="acts">
        <button type="button" class="wide" onClick={onBack}>
          {say('gear.forgeBack')}
        </button>
      </div>
    </>
  )
}

function Goods({
  run,
  pressed,
  onPick,
  onUse,
  dropOf,
}: GearTabProps & {
  pressed(spot: Picked): boolean
  onPick(spot: Picked): void
  onUse(good: UsableGoodId): void
  dropOf(spot: Spot): string
}) {
  const goods = run.growth?.goods ?? {}
  return (
    <div class="goods">
      <h4>{say('goods.usable')}</h4>
      <div class="usable">
        {USABLE_GOOD_IDS.map((good) => {
          const spot = { in: 'good', good } as const
          return (
            <div key={good}>
              <GoodCell
                good={good}
                count={goods[good] ?? 0}
                spot={spot}
                grab
                pressed={pressed(spot)}
                onPick={() => onPick(spot)}
                onUse={() => onUse(good)}
              />
              <span>{say(good)}</span>
            </div>
          )
        })}
      </div>
      <h4>{say('goods.materials')}</h4>
      <div class="materials">
        {MATERIAL_IDS.map((good) => (
          <GoodCell
            key={good}
            good={good}
            count={goods[good] ?? 0}
            pressed={pressed({ in: 'good', good })}
            onPick={() => onPick({ in: 'good', good })}
          />
        ))}
      </div>
      <h4>{say('goods.quick')}</h4>
      <div class="materials quicks">
        {QUICKS.map((index) => {
          const good = run.growth?.quick[index] ?? null
          const spot = { in: 'quick', index } as const
          const shared = { spot, pressed: pressed(spot), drop: dropOf(spot) }
          return (
            <div key={index}>
              {good ? (
                <GoodCell
                  {...shared}
                  grab
                  good={good}
                  count={goods[good] ?? 0}
                  onPick={() => onPick(spot)}
                  onUse={() => onUse(good)}
                />
              ) : (
                <ItemCell {...shared} item={null} onPick={() => onPick(spot)} />
              )}
              <kbd>{index + 1}</kbd>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const COUNTS = [1, 2, 3, 4, 5] as const
function GoodSide({
  run,
  send,
  labels,
  good,
  atForge,
  onQuick,
}: GearTabProps & { good: GoodId; atForge: boolean; onQuick(slot: QuickIndex): void }) {
  const [count, choose] = useState(1)
  const have = run.growth?.goods[good] ?? 0
  const head = (kind: string) => (
    <CardHead glyph={GOOD_GLYPHS[good]()} name={say(good)} kind={kind} />
  )
  if (!isUsable(good)) {
    return (
      <Card>
        {head(`${say('goods.materials')} · ${have}`)}
        <p>{say(`${good}.effect`)}</p>
      </Card>
    )
  }
  const cost = goodCost(good)
  const limit = goodLimit(good, run)
  const total = {
    scrap: cost.scrap * count,
    materials: cost.materials.map((each) => ({ ...each, count: each.count * count })),
  }
  const canMake = canPay(run, cost, count) && have + count <= limit
  return (
    <>
      <Card>
        {head(say('goods.count', have, limit))}
        <p>{say(`${good}.effect`)}</p>
        <p class="dim">{say('goods.shared')}</p>
        {atForge && (
          <section class="craft">
            <h4>{say('goods.cost', costText(cost))}</h4>
            <div class="choices-row">
              {COUNTS.map((each) => (
                <button
                  type="button"
                  class="plain"
                  key={each}
                  aria-pressed={each === count}
                  onClick={() => choose(each)}
                >
                  {each}
                </button>
              ))}
            </div>
            <button
              type="button"
              class="wide"
              aria-disabled={!canMake}
              onClick={() => send({ type: 'craftGood', good, count })}
            >
              {say('goods.craft', count)} · {costText(total)}
            </button>
          </section>
        )}
      </Card>
      <div class="acts">
        <button
          type="button"
          class="wide"
          aria-disabled={have === 0}
          onClick={() => send({ type: 'useGood', good })}
        >
          {say('goods.use')}
          <kbd>Enter</kbd>
        </button>
        {QUICKS.map((slot) => {
          const label = labels[`quick${slot}`] ?? String(slot + 1)
          return (
            <button type="button" key={slot} onClick={() => onQuick(slot)}>
              {say(run.growth?.quick[slot] === good ? 'goods.offQuick' : 'goods.toQuick', label)}
            </button>
          )
        })}
      </div>
    </>
  )
}

/** 끌려 다니는 그림. 포인터를 가리지 않는다 */
function Carried({
  from,
  x,
  y,
  run,
}: {
  from: Spot
  x: number
  y: number
  run: GearTabProps['run']
}) {
  const item =
    from.in === 'bag'
      ? run.bag[from.index]
      : from.in === 'stash'
        ? run.growth?.stash[from.index]
        : from.in === 'worn'
          ? wornAt(run, from.slot)
          : null
  const good =
    from.in === 'good' ? from.good : from.in === 'quick' ? run.growth?.quick[from.index] : null
  return (
    <CarriedAt x={x} y={y}>
      {item ? <GearGlyph item={item} /> : good && GOOD_GLYPHS[good]()}
    </CarriedAt>
  )
}
