// 마을 사람과 이야기하고 사고파는 화면. 값과 규칙은 sim이 정하고, 여기서는 보이고 고르기만 한다.
// 이야기만 하는 사람은 작은 판 하나, 상점은 초상 · 진열 · 상세의 세 판이다.
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { serviceOf } from '../data/village.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { GearSlotId, GoodId, UsableGoodId } from '../shared/growthIds.ts'
import { MATERIALS_MAX } from '../shared/growthLimits.ts'
import type { NpcId } from '../shared/ids.ts'
import type { TradeView } from '../shared/trade.ts'
import { Art, artOf } from './art.tsx'
import { itemName, lookOf } from './gear.ts'
import { GOOD_GLYPHS } from './growthIcons.tsx'
import { HoldButton } from './holdButton.tsx'
import { MapGlyph } from './map/mapTab.tsx'
import './npcScreen.css'
import { type TalkProgress, talkOf } from './npcStrings.ko.ts'
import { opened } from './openTabs.ts'
import { GearGlyph, LockGlyph, ScrapGlyph } from './pondIcons.tsx'
import './pondScreens.css'
import { say } from './pondStrings.ko.ts'
import type { KeyLabels } from './text.tsx'
import { HEAD_TO_FOOT } from './tidy/bodySpots.ts'
import { Card } from './tidy/card.tsx'
import { Compare } from './tidy/gearTab.tsx'
import { CardHead, ItemCard } from './tidy/itemCard.tsx'
import './tidy/tidy.css'
import type { FavorId } from '../shared/quests.ts'
import { FavorAct, favorIn, favorSpeech } from './quests/favorTalk.tsx'
import { goodLimit, type ItemView, MANY, salvageMany, wornAt } from './tidy/tidyModel.ts'
import { useFit } from './tidy/tidyScreen.tsx'
import { TierMark } from './tidy/tierMark.tsx'
import { useKeys } from './tidy/useKeys.ts'
import type { GearTabProps, TabProps } from './tidyTypes.ts'
import { useNearFocus } from './useNearFocus.ts'

export interface NpcScreenProps {
  npc: NpcId
  run: TabProps['run']
  /** 지킨 수레의 덤으로 방금 받은 것 */
  gift?: readonly { good: GoodId; amount: number }[]
  /** 상점 셋의 곁에 있을 때만 있다 */
  trade: TradeView | null
  progress: TalkProgress
  send: TabProps['send']
  labels: KeyLabels
  backCodes: readonly string[]
  /** 끼웠을 때의 세부 수치. 없으면 견주지 않는다 */
  previewSheet?: GearTabProps['previewSheet']
  /** 마지막 명령이 거절된 까닭 */
  rejected?: string | null
  /** 명령을 받을 때마다 오른다. 뷰가 같은 객체라 이것으로 다시 그린다 */
  revision?: number
  /** 정비 화면의 장비 탭을 연다 */
  onForge(): void
  onStash(): void
  onClose(): void
}
type ShopProps = NpcScreenProps & { trade: TradeView; mode: Mode }
type Mode = 'buy' | 'sell'

const num = (value: number) => value.toLocaleString('ko-KR')
const isMaterial = (good: GoodId) => good.startsWith('material.')

export function NpcScreen(props: NpcScreenProps) {
  const { npc, trade, rejected, backCodes, onClose } = props
  const service = serviceOf(npc)
  const isShop = trade !== null && service !== 'talk' && service !== 'keeper'
  const [mode, turn] = useState<Mode>('buy')
  const root = useRef<HTMLDivElement>(null)
  const fit = useFit()

  useNearFocus(root, { backCodes: [...backCodes, 'Escape'], onBack: onClose })
  const swap = isShop ? () => turn(mode === 'buy' ? 'sell' : 'buy') : undefined
  useKeys({ KeyQ: swap, KeyE: swap })

  // 진열을 바꾸면 첫 칸에, 이야기만 하면 첫 단추에 포커스를 둔다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 사람이나 진열이 바뀔 때만 옮긴다
  useLayoutEffect(() => {
    const first = isShop ? '.wares button' : '.favor-act button, .talk-menu button'
    root.current?.querySelector<HTMLElement>(first)?.focus()
  }, [npc, isShop, mode])
  // 누른 단추가 사라졌으면 고른 칸으로 돌아간다
  useLayoutEffect(() => {
    if (root.current?.contains(document.activeElement)) return
    const back = root.current?.querySelector<HTMLElement>('.looked, .wares button, button')
    back?.focus()
  })

  const talk = <Talk key={npc} {...props} mode={isShop ? mode : null} onMode={turn} />
  return (
    <main class="screen tidy-screen">
      <div
        class={isShop ? 'tidy npc shop' : 'tidy npc chat'}
        ref={root}
        style={{ zoom: fit.zoom }}
        data-npc={npc}
      >
        {isShop ? (
          <div class="shop-body">
            {talk}
            {mode === 'sell' ? (
              <Sell {...props} trade={trade} mode={mode} />
            ) : service === 'smith' ? (
              <Smith {...props} trade={trade} mode={mode} />
            ) : service === 'grocer' ? (
              <Grocer {...props} trade={trade} mode={mode} />
            ) : (
              <Peddler {...props} trade={trade} mode={mode} />
            )}
          </div>
        ) : (
          talk
        )}
        {isShop && (
          <Till scrap={props.run.scrap} rejected={rejected ?? null}>
            {service !== 'peddler' && mode === 'buy' && (
              <p>{say('shop.restock', restockText(trade.restockIn))}</p>
            )}
          </Till>
        )}
      </div>
    </main>
  )
}

/** 1분 아래는 초로 적는다 */
export function restockText(ticks: number): string {
  const seconds = Math.max(Math.ceil(ticks / TICKS_PER_SEC), 1)
  return seconds < 60 ? say('shop.seconds', seconds) : say('shop.minutes', Math.ceil(seconds / 60))
}

/** 아래의 돈궤. 가진 쇳조각과 새 물건이 들어올 때 */
function Till({
  scrap,
  rejected,
  children,
}: {
  scrap: number
  rejected: string | null
  children?: ComponentChildren
}) {
  return (
    <footer class="tidy-foot till">
      <p class="till-scrap">
        <ScrapGlyph />
        <span>{say('shop.scrap')}</span>
        <b>{num(scrap)}</b>
      </p>
      {children}
      <p class="rejected" aria-live="polite">
        {rejected}
      </p>
      <p class="dim">{say('talk.shopKeys')}</p>
    </footer>
  )
}

// ── 초상과 이야기 ──

function Talk({
  npc,
  run,
  gift = [],
  send,
  progress,
  mode,
  onMode,
  onForge,
  onStash,
  onClose,
}: NpcScreenProps & { mode: Mode | null; onMode(mode: Mode): void }) {
  const lines = talkOf(npc, progress, run.stage)
  const [at, step] = useState(0)
  const favor = favorIn(run.quests, npc)
  const helped = run.quests?.helps.some((id) => id === npc) ?? false
  /** 방금 알린 부탁. 고맙다는 말을 먼저 한다 */
  const [told, tell] = useState<FavorId | null>(null)
  /** 늘 하던 이야기로 넘어갔다 */
  const [chatting, chat] = useState(false)
  const speech = chatting ? null : favorSpeech(favor, told)
  const isLast = speech === null && at >= lines.length - 1
  const tellSend: TabProps['send'] = (command) => {
    if (command.type === 'finishFavor' && favor) tell(favor.favor)
    else tell(null)
    chat(false)
    send(command)
  }
  const forge = opened(run).forge
  const service = serviceOf(npc)
  return (
    <section class="pane talk">
      <figure class="portrait">
        {/* 초상을 아직 칠하지 않은 사람은 지도의 표식으로 선다 */}
        {artOf(npc) ? <Art id={npc} /> : <MapGlyph id={npc} filled />}
        <figcaption>
          <small>{say(`${npc}.trade`)}</small>
          <h2>{say(npc)}</h2>
        </figcaption>
      </figure>
      <div class="talk-words">
        <p class="speech" key={speech ?? at} aria-live="polite">
          {speech ?? lines[at]}
        </p>
        {favor && !(helped && gift.length > 0) && (
          <FavorAct favor={favor} helped={helped} send={tellSend} />
        )}
        {gift.length > 0 && (
          <div class="gift">
            <Art id="event.siege" />
            <p>
              <b>{say('hud.gift')}</b>
              {gift.map(({ good, amount }) => (
                <span key={good}>{say('hud.goodGained', say(good), amount)}</span>
              ))}
            </p>
          </div>
        )}
        <div class="talk-menu">
          {mode && (
            <>
              <button type="button" aria-current={mode === 'buy'} onClick={() => onMode('buy')}>
                {say(service === 'peddler' ? 'talk.bundle' : 'talk.buy')}
              </button>
              <button type="button" aria-current={mode === 'sell'} onClick={() => onMode('sell')}>
                {say('talk.sell')}
              </button>
            </>
          )}
          {service === 'smith' && (
            <button
              type="button"
              class={forge ? undefined : 'with-why'}
              aria-disabled={!forge}
              onClick={() => forge && onForge()}
            >
              {say('talk.forge')}
              {!forge && <small>{say('talk.forgeClosed')}</small>}
            </button>
          )}
          {service === 'keeper' && (
            <button type="button" onClick={onStash}>
              {say('talk.stash')}
            </button>
          )}
          <button
            type="button"
            aria-disabled={isLast}
            onClick={() => (speech ? (told ? tell(null) : chat(true)) : !isLast && step(at + 1))}
          >
            {say(isLast ? 'talk.noMore' : 'talk.more')}
          </button>
          <button type="button" onClick={onClose}>
            {say('talk.leave')}
            <kbd>Esc</kbd>
          </button>
        </div>
        {!mode && <p class="dim talk-keys">{say('talk.keys')}</p>}
      </div>
    </section>
  )
}

// ── 함께 쓰는 조각 ──

/** 값. 모자라면 흐리고 줄을 긋는다 */
function Price({ value, scrap }: { value: number; scrap?: number }) {
  const short = scrap !== undefined && value > scrap
  return (
    <span class={short ? 'price short' : 'price'}>
      <ScrapGlyph />
      {num(value)}
    </span>
  )
}

/** 진열의 한 자리. 포커스를 주면 상세가 뜨고, 이미 고른 것을 Enter나 두 번 누르기로 산다 */
function Ware({
  looked,
  label,
  off = false,
  class: extra = '',
  tier,
  onLook,
  onUse,
  children,
}: {
  looked: boolean
  label: string
  /** 살 수 없다. 까닭은 상세가 적는다 */
  off?: boolean
  class?: string
  tier?: string
  onLook(): void
  onUse?(): void
  children: ComponentChildren
}) {
  return (
    <button
      type="button"
      class={['ware', extra, tier && `tier-${tier}`, looked && 'looked', off && 'off']
        .filter(Boolean)
        .join(' ')}
      aria-label={label}
      onFocus={onLook}
      onClick={(event) => (event.detail === 0 && looked ? onUse?.() : onLook())}
      onDblClick={onUse}
    >
      {children}
    </button>
  )
}

const ItemFace = ({ item }: { item: ItemView }) => (
  <span class={`cell tier-${lookOf(item)}`}>
    <GearGlyph item={item} />
    <TierMark tier={lookOf(item)} />
    <small>{item.itemLevel}</small>
    {item.locked && <LockGlyph />}
  </span>
)

/** 살 수 없는 까닭. 살 수 있으면 null이다 */
export function whyNot(
  { scrap, bag }: Pick<TabProps['run'], 'scrap' | 'bag'>,
  price: number,
  needsRoom: boolean,
): string | null {
  if (needsRoom && !bag.includes(null)) return say('shop.bagFull')
  return price > scrap ? say('shop.short', num(price - scrap)) : null
}

/** 사는 단추와 까닭 */
function BuyActs({
  label,
  price,
  why,
  onBuy,
  children,
}: {
  label: string
  price: number
  why: string | null
  onBuy(): void
  children?: ComponentChildren
}) {
  return (
    <div class="acts">
      {why && (
        <p class="why">
          <LockGlyph />
          {why}
        </p>
      )}
      {children}
      <button
        type="button"
        class="wide buy"
        aria-disabled={why !== null}
        onClick={() => !why && onBuy()}
      >
        {label}
        <Price value={price} />
      </button>
    </div>
  )
}

const Detail = ({
  item,
  run,
  previewSheet,
}: Pick<ShopProps, 'run' | 'previewSheet'> & { item: ItemView }) => (
  <ItemCard item={item}>
    {previewSheet && <Compare run={run} previewSheet={previewSheet} item={item} worn={false} />}
  </ItemCard>
)

// ── 대장장이 ──

function Smith(props: ShopProps) {
  const { npc, run, trade, send } = props
  const [at, look] = useState(0)
  const now = trade.gear[at] ?? null
  const why = now && whyNot(run, now.price, true)
  const buy = (index: number) => {
    const ware = trade.gear[index]
    if (ware && !whyNot(run, ware.price, true)) send({ type: 'buyGear', index })
  }
  return (
    <>
      <section class="pane wares">
        <h3>{say('shop.smith', say(npc))}</h3>
        <div class="gear-wares">
          {trade.gear.map((ware, index) => (
            <Ware
              // biome-ignore lint/suspicious/noArrayIndexKey: 진열은 자리가 곧 이름이다
              key={index}
              looked={index === at}
              tier={ware?.item.tier}
              off={ware !== null && ware.price > run.scrap}
              class={ware ? '' : 'sold'}
              label={
                ware
                  ? `${say('bag.itemLabel', itemName(ware.item), ware.item.itemLevel)}, ${say('shop.price', num(ware.price))}`
                  : say('shop.sold')
              }
              onLook={() => look(index)}
              onUse={() => buy(index)}
            >
              {ware ? (
                <>
                  <ItemFace item={ware.item} />
                  <b>{itemName(ware.item)}</b>
                  <small>{say(ware.item.slot)}</small>
                  <Price value={ware.price} scrap={run.scrap} />
                </>
              ) : (
                <>
                  <span class="cell vacant" />
                  <b class="dim">{say('shop.sold')}</b>
                </>
              )}
            </Ware>
          ))}
        </div>
      </section>
      <section class="pane side">
        {now ? (
          <>
            <Card key={at}>
              <Detail {...props} item={now.item} />
            </Card>
            <BuyActs label={say('shop.buy')} price={now.price} why={why} onBuy={() => buy(at)} />
          </>
        ) : (
          <p class="dim">{say('shop.emptySlot')}</p>
        )}
      </section>
    </>
  )
}

// ── 잡화상 ──

const COUNTS = [1, 2, 3, 4, 5] as const
function Grocer({ run, trade, send }: ShopProps) {
  const [good, look] = useState<GoodId>(trade.goods[0].good)
  const [wanted, want] = useState(1)
  const haveOf = (id: GoodId) => run.growth?.goods[id] ?? 0
  const capOf = (id: GoodId) =>
    isMaterial(id) ? MATERIALS_MAX : goodLimit(id as UsableGoodId, run)
  const whyOf = (ware: TradeView['goods'][number], count: number) => {
    if (ware.left === 0) return say('shop.out')
    if (haveOf(ware.good) >= capOf(ware.good)) return say('shop.cap')
    return whyNot(run, ware.price * count, false)
  }
  const now = trade.goods.find((each) => each.good === good) ?? trade.goods[0]
  /** 한 번에 살 수 있는 가장 큰 수. 남은 수와 상한까지다 */
  const most = Math.min(now.left ?? 5, capOf(now.good) - haveOf(now.good), 5)
  const count = Math.max(Math.min(wanted, most), 1)
  const buy = (ware: TradeView['goods'][number], many: number) => {
    if (!whyOf(ware, many)) send({ type: 'buyGood', good: ware.good, count: many })
  }
  const shelf = (materials: boolean) => (
    <div class="good-wares">
      {trade.goods
        .filter((ware) => isMaterial(ware.good) === materials)
        .map((ware) => (
          <Ware
            key={ware.good}
            looked={ware.good === now.good}
            off={whyOf(ware, 1) !== null}
            label={`${say(ware.good)}, ${say('shop.price', num(ware.price))}`}
            onLook={() => look(ware.good)}
            onUse={() => buy(ware, ware.good === now.good ? count : 1)}
          >
            <span class="cell good">
              {GOOD_GLYPHS[ware.good]()}
              <small>
                {materials
                  ? haveOf(ware.good)
                  : say('shop.have', haveOf(ware.good), capOf(ware.good))}
              </small>
            </span>
            <b>{say(ware.good)}</b>
            {ware.left !== null && (
              <small>{ware.left > 0 ? say('shop.left', ware.left) : say('shop.out')}</small>
            )}
            <Price value={ware.price} scrap={run.scrap} />
          </Ware>
        ))}
    </div>
  )
  return (
    <>
      <section class="pane wares">
        <h4>{say('shop.usable')}</h4>
        {shelf(false)}
        <h4>{say('shop.materials')}</h4>
        {shelf(true)}
      </section>
      <section class="pane side">
        <Card key={now.good}>
          <CardHead
            glyph={GOOD_GLYPHS[now.good]()}
            name={say(now.good)}
            kind={
              isMaterial(now.good)
                ? say('shop.owned', haveOf(now.good))
                : say('goods.count', haveOf(now.good), capOf(now.good))
            }
          />
          <p>{say(`${now.good}.effect`)}</p>
        </Card>
        <BuyActs
          label={say('shop.buyMany', count)}
          price={now.price * count}
          why={whyOf(now, count)}
          onBuy={() => buy(now, count)}
        >
          <div class="choices-row counts">
            {COUNTS.map((each) => (
              <button
                type="button"
                class="plain"
                key={each}
                aria-pressed={each === count}
                aria-disabled={each > most}
                onClick={() => each <= most && want(each)}
              >
                {each}
              </button>
            ))}
          </div>
        </BuyActs>
      </section>
    </>
  )
}

// ── 보따리장수 ──

function Peddler(props: ShopProps) {
  const { run, trade, send } = props
  const [slot, look] = useState<GearSlotId>(HEAD_TO_FOOT[0])
  const [got, open] = useState<ItemView | null>(null)
  /** 사기 전의 가방. 새로 찬 칸이 풀어 본 것이다 */
  const before = useRef<readonly (ItemView | null)[] | null>(null)
  const why = whyNot(run, trade.bundlePrice, true)
  const worn = wornAt(run, slot)
  const buy = () => {
    if (why) return
    before.current = [...run.bag]
    send({ type: 'buyBundle', slot })
  }
  useLayoutEffect(() => {
    const was = before.current
    if (!was) return
    const fresh = run.bag.find((item, i) => item && !was[i])
    if (!fresh) return
    before.current = null
    open(fresh)
  })
  return (
    <>
      <section class="pane wares">
        <h3>{say('shop.peddler')}</h3>
        <div class="slot-wares">
          {HEAD_TO_FOOT.map((id) => (
            <Ware
              key={id}
              looked={id === slot}
              off={trade.bundlePrice > run.scrap}
              label={`${say('shop.bundle', say(id))}, ${say('shop.price', num(trade.bundlePrice))}`}
              onLook={() => {
                if (id !== slot) open(null)
                look(id)
              }}
              onUse={buy}
            >
              <span class="cell bundle">
                <GearGlyph item={{ slot: id, tier: 'blackIron', itemLevel: 1, affixes: [] }} />
              </span>
              <b>{say(id)}</b>
              <Price value={trade.bundlePrice} scrap={run.scrap} />
            </Ware>
          ))}
        </div>
      </section>
      <section class="pane side">
        {got ? (
          <Card key={`${got.slot}.${got.tier}.${got.itemLevel}`}>
            <div class={`unwrapped tier-${lookOf(got)}`}>
              <p>{say('shop.opened')}</p>
              <GearGlyph item={got} />
            </div>
            <Detail {...props} item={got} />
          </Card>
        ) : (
          <Card key={slot}>
            <CardHead
              glyph={<GearGlyph item={{ slot, tier: 'blackIron', itemLevel: 1, affixes: [] }} />}
              name={say('shop.bundle', say(slot))}
              kind={say('shop.bundleLevel', run.level)}
            />
            <p>{say('shop.bundleHelp')}</p>
            <h4>{say('shop.wornNow')}</h4>
            {worn ? (
              <p class={`worn-now tier-${lookOf(worn)}`}>
                <ItemFace item={worn} />
                <b>{itemName(worn)}</b>
              </p>
            ) : (
              <p class="dim">{say('gear.vacant')}</p>
            )}
          </Card>
        )}
        <BuyActs
          label={say(got ? 'shop.again' : 'shop.buy')}
          price={trade.bundlePrice}
          why={why}
          onBuy={buy}
        />
      </section>
    </>
  )
}

// ── 팔기 ──

type Looked = { in: 'bag' | 'sold'; index: number }
function Sell(props: ShopProps) {
  const { run, trade, send } = props
  const { bag } = run
  const { offers, sold } = trade
  const [looked, look] = useState<Looked>(() => ({
    in: 'bag',
    index: Math.max(bag.findIndex(Boolean), 0),
  }))
  const [marked, mark] = useState<readonly number[]>([])
  /** 팔려 나가거나 잠긴 것은 저절로 빠진다 */
  const chosen = marked.filter((index) => offers[index] != null)
  const sum = chosen.reduce((all, index) => all + (offers[index] ?? 0), 0)
  const hasNamed = chosen.some((index) => bag[index]?.unique)
  const toggle = (index: number) => {
    if (offers[index] == null) return
    mark(chosen.includes(index) ? chosen.filter((each) => each !== index) : [...chosen, index])
  }
  const sell = () => {
    if (chosen.length === 0) return
    send({ type: 'sellItems', indices: [...chosen].sort((a, b) => a - b) })
    mark([])
  }
  const buyBack = (index: number) => {
    const back = sold[index]
    if (back && !whyNot(run, back.price, true)) send({ type: 'buyBack', index })
  }
  useKeys({ KeyX: hasNamed ? undefined : sell })
  const back = looked.in === 'sold' ? sold[looked.index] : null
  const item = looked.in === 'bag' ? bag[looked.index] : back?.item
  const isMarked = looked.in === 'bag' && chosen.includes(looked.index)

  return (
    <>
      <section class="pane wares">
        <div class="sell-head">
          <h3>{say('sell.title')}</h3>
        </div>
        <div class="choices-row">
          {MANY.map((upTo) => (
            <button
              type="button"
              class="plain"
              key={upTo}
              onClick={() =>
                mark(salvageMany(run, upTo).indices.filter((index) => offers[index] != null))
              }
            >
              {say('sell.upTo', say(`tier.${upTo}`))}
            </button>
          ))}
          <button
            type="button"
            class="plain"
            aria-disabled={chosen.length === 0}
            onClick={() => mark([])}
          >
            {say('sell.clear')}
          </button>
        </div>
        <div class="sell-grid">
          {bag.map((each, index) => {
            const offer = offers[index] ?? null
            const isChosen = chosen.includes(index)
            const isLooked = looked.in === 'bag' && looked.index === index
            const name = each
              ? [
                  say('bag.itemLabel', itemName(each), each.itemLevel),
                  offer === null ? say('sell.lockedItem') : say('shop.price', num(offer)),
                ].join(', ')
              : say('sell.emptyCell')
            return (
              <button
                type="button"
                // biome-ignore lint/suspicious/noArrayIndexKey: 가방의 칸은 자리가 곧 이름이다
                key={index}
                class={`sell-cell${isLooked ? ' looked' : ''}${each && offer === null ? ' kept' : ''}`}
                aria-label={name}
                aria-pressed={isChosen}
                onFocus={() => look({ in: 'bag', index })}
                onClick={() => {
                  look({ in: 'bag', index })
                  toggle(index)
                }}
              >
                {each ? <ItemFace item={each} /> : <span class="cell vacant" />}
                {offer === null ? (
                  <span class="price">{each ? '—' : ''}</span>
                ) : (
                  <Price value={offer} />
                )}
              </button>
            )
          })}
        </div>
        <h4>{say('sell.back')}</h4>
        <div class="sold-row">
          {sold.length === 0 && <p class="dim">{say('sell.backNone')}</p>}
          {sold.map(({ item: each, price }, index) => (
            <button
              type="button"
              // biome-ignore lint/suspicious/noArrayIndexKey: 판 차례가 곧 이름이다
              key={index}
              class={`sell-cell${looked.in === 'sold' && looked.index === index ? ' looked' : ''}`}
              aria-label={`${itemName(each)}, ${say('sell.buyBack')} ${num(price)}`}
              onFocus={() => look({ in: 'sold', index })}
              onClick={(event) =>
                event.detail === 0 ? buyBack(index) : look({ in: 'sold', index })
              }
              onDblClick={() => buyBack(index)}
            >
              <ItemFace item={each} />
              <Price value={price} scrap={run.scrap} />
            </button>
          ))}
        </div>
      </section>
      <section class="pane side">
        {item ? (
          <Card key={`${looked.in}.${looked.index}`}>
            <Detail {...props} item={item} />
          </Card>
        ) : (
          <p class="dim">{say(bag.some(Boolean) ? 'sell.emptyCell' : 'sell.emptyBag')}</p>
        )}
        {back ? (
          <BuyActs
            label={say('sell.buyBack')}
            price={back.price}
            why={whyNot(run, back.price, true)}
            onBuy={() => buyBack(looked.index)}
          />
        ) : (
          <div class="acts">
            {item?.locked && (
              <p class="why">
                <LockGlyph />
                {say('sell.lockedItem')}
              </p>
            )}
            {item && !item.locked && (
              <button type="button" class="wide" onClick={() => toggle(looked.index)}>
                {say(isMarked ? 'sell.unpick' : 'sell.pick')}
              </button>
            )}
            {hasNamed && <p class="why">{say('sell.named')}</p>}
            {hasNamed ? (
              <HoldButton class="wide buy" code="KeyX" onHold={sell}>
                {say('tidy.hold', say('sell.go', chosen.length))}
                <Price value={sum} />
                <kbd>X</kbd>
              </HoldButton>
            ) : (
              <button
                type="button"
                class="wide buy"
                aria-disabled={chosen.length === 0}
                onClick={sell}
              >
                {chosen.length === 0 ? (
                  say('sell.none')
                ) : (
                  <>
                    {say('sell.go', chosen.length)}
                    <Price value={sum} />
                    <kbd>X</kbd>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </section>
    </>
  )
}
