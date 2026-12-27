// 의뢰판과 맡은 일(01의 12.9절). 의뢰판 곁이면 종이 넷을 맡고 바꾸고 표를 쓴다. 떨어져 있으면 맡은 것만 보이고 보상을 고른다.
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import type { GearSlotId, GoodId } from '../../shared/growthIds.ts'
import { QUEST_REWARDS, type QuestReward, type TicketPrize } from '../../shared/quests.ts'
import { Art } from '../art.tsx'
import { GOOD_GLYPHS } from '../growthIcons.tsx'
import { HoldButton } from '../holdButton.tsx'
import { GearGlyph, ScrapGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import '../pondScreens.css'
import '../tidy/tidy.css'
import type { KeyLabels } from '../text.tsx'
import { useFit } from '../tidy/tidyScreen.tsx'
import { TierMark } from '../tidy/tierMark.tsx'
import type { TabProps } from '../tidyTypes.ts'
import { useNearFocus } from '../useNearFocus.ts'
import './quests.css'
import {
  artIdOf,
  type Cell,
  doOf,
  type Favor,
  kindName,
  termsOf,
  titleOf,
  whereOf,
} from './questText.ts'

export interface QuestsScreenProps {
  run: TabProps['run']
  send: TabProps['send']
  rejected: string | null
  revision: number
  labels: KeyLabels
  backCodes: readonly string[]
  onClose(): void
}

const num = (value: number) => value.toLocaleString('ko-KR')

export function QuestsScreen({ run, send, rejected, backCodes, onClose }: QuestsScreenProps) {
  const root = useRef<HTMLDivElement>(null)
  const fit = useFit()
  const board = run.quests ?? null
  /** 보상을 고르는 의뢰. 다 한 것이 있으면 열자마자 그것부터 묻는다 */
  const [asking, ask] = useState<number | null>(
    () => board?.cells.find(({ stage }) => stage === 'ready')?.no ?? null,
  )
  const asked = board?.cells.find(({ no, stage }) => no === asking && stage === 'ready') ?? null
  useNearFocus(root, {
    backCodes: [...backCodes, 'Escape'],
    onBack: () => (asked ? ask(null) : onClose()),
  })
  // 묻는 것이 바뀌거나 누른 단추가 사라지면 첫 단추로 간다
  const isAsking = asked !== null
  // biome-ignore lint/correctness/useExhaustiveDependencies: 묻는 것이 바뀔 때만 옮긴다
  useLayoutEffect(() => {
    root.current?.querySelector<HTMLElement>('.first, button:not([aria-disabled="true"])')?.focus()
  }, [isAsking])
  useLayoutEffect(() => {
    if (!root.current?.contains(document.activeElement)) {
      root.current?.querySelector<HTMLElement>('button')?.focus()
    }
  })
  const claim = (no: number, reward: QuestReward) => {
    send({ type: 'claimQuest', no, reward })
    // 다 한 것이 더 있으면 이어서 묻는다
    ask(run.quests?.cells.find((each) => each.stage === 'ready' && each.no !== no)?.no ?? null)
  }
  return (
    <main class="screen tidy-screen">
      <div
        class={`tidy quests${board?.atBoard ? ' at-board' : ''}`}
        ref={root}
        style={{ zoom: fit.zoom }}
      >
        <header class="quest-head">
          <Art id="quest.board" />
          <h2>{say(board?.atBoard ? 'quest.board' : 'quest.mine')}</h2>
          <p>{say(board?.atBoard ? 'quest.how' : 'quest.howAway')}</p>
          {board && (
            <p class="purse">
              <b>{say('quest.takenOf', board.taken, board.limit)}</b>
              <span class="tickets">
                <Art id="quest.ticket" />
                {say('ticket.have', board.tickets)}
              </span>
              <span>
                <ScrapGlyph />
                {num(run.scrap)}
              </span>
            </p>
          )}
        </header>
        {!board ? (
          <p class="pane quest-none">{say('quest.notYet')}</p>
        ) : asked ? (
          <Reward cell={asked} onPick={(reward) => claim(asked.no, reward)} />
        ) : (
          <>
            <Papers board={board} send={send} onAsk={ask} />
            <div class="quest-under">
              <Favors favors={board.favors} helps={board.helps} />
              <Tickets board={board} send={send} />
            </div>
          </>
        )}
        <footer class="tidy-foot">
          <p class="dim">{say('tidy.keysPlain')}</p>
          <p class="rejected" aria-live="polite">
            {rejected}
          </p>
          {board?.atBoard && !asked && (
            <button
              type="button"
              class="redraw"
              aria-disabled={run.scrap < board.redrawPrice || board.taken >= board.cells.length}
              onClick={() => send({ type: 'redrawBoard' })}
            >
              {say('quest.redraw')}
              <span class={run.scrap < board.redrawPrice ? 'price short' : 'price'}>
                <ScrapGlyph />
                {num(board.redrawPrice)}
              </span>
              <small>{say('quest.redrawNote')}</small>
            </button>
          )}
          <button type="button" class="tidy-close" onClick={asked ? () => ask(null) : onClose}>
            {say(asked ? 'quest.later' : 'tidy.close')}
            <kbd>Esc</kbd>
          </button>
        </footer>
      </div>
    </main>
  )
}

type Board = NonNullable<TabProps['run']['quests']>

function Papers({
  board,
  send,
  onAsk,
}: {
  board: Board
  send: TabProps['send']
  onAsk(no: number): void
}) {
  const { atBoard, taken, limit } = board
  const cells = atBoard ? board.cells : board.cells.filter(({ stage }) => stage !== 'offer')
  if (cells.length === 0) {
    return (
      <div class="papers none">
        <Art id="quest.board" />
        <p>
          <b>{say('quest.noneTaken')}</b>
          {say('quest.noneTakenWhere')}
        </p>
      </div>
    )
  }
  return (
    <div class="papers">
      {cells.map((cell) => (
        <Paper
          key={cell.no}
          cell={cell}
          full={taken >= limit}
          onTake={() => send({ type: 'takeQuest', no: cell.no })}
          onDrop={() => send({ type: 'dropQuest', no: cell.no })}
          onAsk={() => onAsk(cell.no)}
        />
      ))}
    </div>
  )
}

function Paper({
  cell,
  full,
  onTake,
  onDrop,
  onAsk,
}: {
  cell: Cell
  full: boolean
  onTake(): void
  onDrop(): void
  onAsk(): void
}) {
  const { kind, stage, have, need, pay } = cell
  const terms = termsOf(cell)
  return (
    <article class={`paper ${stage}`} data-no={cell.no}>
      <div class="paper-face">
        <Art id={artIdOf(cell)} />
        {artIdOf(cell) !== `quest.${kind}` && <Art id={`quest.${kind}`} class="kind-mark" />}
        <p class="kind">
          {kindName(kind)} · {whereOf(cell)}
        </p>
        <h3>{titleOf(cell)}</h3>
      </div>
      {cell.bounty && <p class="crime">{say(`${cell.bounty}.crime`)}</p>}
      <p class="do">{doOf(cell)}</p>
      {terms.length > 0 && <p class="term">{terms.join(' · ')}</p>}
      <ul class="pays">
        <li>
          <Art id={PAY_ART.scrap} />
          {say('quest.pay.scrapLine', num(pay.scrap.scrap))} ·{' '}
          {say('quest.pay.xpLine', num(pay.scrap.xp))}
        </li>
        <li>
          <Art id={PAY_ART.gear} />
          {say('quest.pay.gearLine', say(`tier.${pay.gear.tier}`), pay.gear.count)}
        </li>
        <li>
          <Art id={PAY_ART.goods} />
          {say(
            'quest.pay.goodsLine',
            pay.goods.reduce((sum, { count }) => sum + count, 0),
          )}
          <em>
            <Art id="quest.ticket" />+{pay.tickets}
          </em>
        </li>
      </ul>
      {stage === 'offer' ? (
        <p class="pay-brief">
          <small>{say('quest.pay')}</small>
        </p>
      ) : (
        <div class="paper-count">
          <span class="fr-gauge">
            <i style={{ '--fill': Math.min(have / need, 1) }} />
          </span>
          <b>{stage === 'ready' ? say('quest.ready') : say('quest.count', have, need)}</b>
        </div>
      )}
      {stage === 'offer' ? (
        <button type="button" class="first" aria-disabled={full} onClick={() => !full && onTake()}>
          {say(full ? 'quest.full' : 'quest.take')}
        </button>
      ) : stage === 'ready' ? (
        <button type="button" class="go first" onClick={onAsk}>
          {say('quest.claim')}
        </button>
      ) : (
        <HoldButton class="let-go" ms={600} onHold={onDrop}>
          {say('quest.drop')}
        </HoldButton>
      )}
    </article>
  )
}

const PAY_ART = { scrap: 'quest.pay', gear: 'quest.gear', goods: 'quest.supply' } as const

/** 보상 셋. 하나를 누르면 바로 받는다 */
function Reward({ cell, onPick }: { cell: Cell; onPick(reward: QuestReward): void }) {
  const { pay } = cell
  return (
    <section class="reward">
      <p class="reward-of">
        <Art id={artIdOf(cell)} />
        <span>
          <small>{kindName(cell.kind)}</small>
          <b>{titleOf(cell)}</b>
        </span>
        <em>{say('quest.ready')}</em>
      </p>
      <h3>{say('quest.payTitle')}</h3>
      <div class="rewards">
        {QUEST_REWARDS.map((each, i) => (
          <button
            type="button"
            key={each}
            class={i === 0 ? 'first' : undefined}
            onClick={() => onPick(each)}
          >
            <Art id={PAY_ART[each]} />
            <b>{say(`quest.pay.${each}`)}</b>
            {each === 'scrap' && (
              <>
                <span class="line">
                  <ScrapGlyph />
                  {say('quest.pay.scrapLine', num(pay.scrap.scrap))}
                </span>
                <span class="line">{say('quest.pay.xpLine', num(pay.scrap.xp))}</span>
              </>
            )}
            {each === 'gear' && (
              <>
                <span class={`line tier-${pay.gear.tier} tier-name`}>
                  <TierMark tier={pay.gear.tier} />
                  {say('quest.pay.gearLine', say(`tier.${pay.gear.tier}`), pay.gear.count)}
                </span>
                <small>{say('quest.pay.gearNote', pay.gear.level)}</small>
              </>
            )}
            {each === 'goods' &&
              pay.goods.map(({ good, count }) => (
                <span key={good} class="line">
                  {GOOD_GLYPHS[good as GoodId]()}
                  {say('quest.pay.goodLine', say(good), count)}
                </span>
              ))}
          </button>
        ))}
      </div>
      <p class="reward-note">
        <Art id="quest.ticket" />
        {say('quest.payNote', pay.tickets)}
      </p>
    </section>
  )
}

function Favors({ favors, helps }: { favors: readonly Favor[]; helps: Board['helps'] }) {
  return (
    <section class="pane favors">
      <h4>{say('favor.title')}</h4>
      <ul>
        {favors.map((favor) => {
          const { npc, stage, done, have, need } = favor
          const helped = helps.includes(npc)
          return (
            <li key={npc} class={stage}>
              <Art id={npc} />
              <div>
                <p class="who">
                  <b>{say(npc)}</b>
                  <small>{say(`${npc}.trade`)}</small>
                  <span class="steps" role="img" aria-label={`${done}/3`}>
                    {[0, 1, 2].map((each) => (
                      <i key={each} class={each < done ? 'on' : undefined} />
                    ))}
                  </span>
                </p>
                {stage === 'taken' ? (
                  <p class="what">
                    {titleOf(favor)} <b>{say('quest.count', have, need)}</b>
                  </p>
                ) : (
                  <p class="what">{helped ? say(`help.${npc}`) : say(`favor.stage.${stage}`)}</p>
                )}
              </div>
              {helped && <Art id={`favor.${npc.slice(4)}`} class="helped" />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const PRIZES: readonly TicketPrize[] = ['named', 'set']

/** 의뢰 표로 부위를 골라 얻는다 */
function Tickets({ board, send }: { board: Board; send: TabProps['send'] }) {
  const { atBoard, prices, tickets, namedSlots } = board
  const [prize, choose] = useState<TicketPrize>('named')
  const [slot, aim] = useState<GearSlotId | null>(null)
  const price = prices[prize]
  const canSlot = (each: GearSlotId) => prize === 'set' || namedSlots.includes(each)
  const short = price !== null && tickets < price
  const isOff = !atBoard || price === null || short || slot === null || !canSlot(slot)
  return (
    <section class="pane ticket-shop">
      <h4>
        <Art id="quest.ticket" />
        {say('ticket.title')}
      </h4>
      <div class="prizes">
        {PRIZES.map((each) => (
          <button
            type="button"
            key={each}
            aria-pressed={each === prize}
            class={`tier-${each}`}
            onClick={() => choose(each)}
          >
            <TierMark tier={each} />
            <span class="tier-name">{say(`ticket.${each}`)}</span>
            {prices[each] !== null && (
              <small>
                <Art id="quest.ticket" />
                {prices[each]}
              </small>
            )}
          </button>
        ))}
      </div>
      <div class="slots">
        {GEAR_SLOT_IDS.map((each) => (
          <button
            type="button"
            key={each}
            aria-pressed={each === slot}
            aria-disabled={!canSlot(each)}
            onClick={() => canSlot(each) && aim(each)}
          >
            <GearGlyph item={{ slot: each, tier: 'brass', itemLevel: 1, affixes: [] }} />
            <small>{say(each)}</small>
          </button>
        ))}
      </div>
      <p class="spend-line">
        <button
          type="button"
          class="spend"
          aria-disabled={isOff}
          onClick={() => !isOff && slot && send({ type: 'spendTickets', prize, slot })}
        >
          {price === null
            ? say('ticket.setShut')
            : say(short ? 'ticket.short' : 'ticket.spend', short ? price - tickets : price)}
        </button>
        <span class="dim">{say(atBoard ? 'ticket.how' : 'ticket.howAway')}</span>
      </p>
    </section>
  )
}
