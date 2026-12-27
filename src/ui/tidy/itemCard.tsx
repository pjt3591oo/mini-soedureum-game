// 설명 상자(spec/growth.md의 7.1절). 이름 → 종류 → 수치 → 효과 → 글귀의 차례는 어디서나 같다.
import type { ComponentChildren } from 'preact'
import { UNIQUES } from '../../data/uniques.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import { affixLines, itemName, lookOf } from '../gear.ts'
import { headEffect, JobEmblem, jobNow } from '../jobs.tsx'
import { ChangeGlyph, GearGlyph, LockGlyph } from '../pondIcons.tsx'
import { say, sayIfAny } from '../pondStrings.ko.ts'
import { SetCard } from '../sets.tsx'
import { baseLine, type ItemView, kindLine, type SheetChange } from './tidyModel.ts'
import { TierMark } from './tierMark.tsx'

export function CardHead({
  glyph,
  name,
  kind,
  tier = '',
  mark,
  locked = false,
}: {
  glyph: ComponentChildren
  name: string
  kind: string
  tier?: string
  mark?: ComponentChildren
  locked?: boolean
}) {
  return (
    <header class={`card-head ${tier}`}>
      <div class="card-glyph">{glyph}</div>
      <div>
        <h3>
          {name}
          {locked && <LockGlyph />}
        </h3>
        <p class="kind">
          {kind}
          {mark}
        </p>
      </div>
    </header>
  )
}

/** 고유 효과와, 직업의 것이면 누구의 것인지. 지금 직업이 아니면 듣지 않는다고 적는다 */
export function UniqueEffect({ id }: { id: UniqueId }) {
  const { job } = UNIQUES[id]
  const isIdle = job !== undefined && job !== jobNow.value
  return (
    <>
      {job && (
        <p class={isIdle ? 'unique-owner idle' : 'unique-owner'}>
          <JobEmblem job={job} />
          {say(isIdle ? 'unique.ownerOther' : 'unique.owner', say(job))}
        </p>
      )}
      <p class={isIdle ? 'unique-effect idle' : 'unique-effect'}>{say(`${id}.effect`)}</p>
    </>
  )
}

/** 장비 하나의 설명. 견주기는 부르는 쪽이 `children`으로 넣는다 */
export function ItemCard({ item, children }: { item: ItemView; children?: ComponentChildren }) {
  const lines = affixLines(item)
  // 벌의 부위에는 글귀 대신 벌의 형편을 적는다
  const quote = item.set
    ? null
    : item.unique
      ? sayIfAny(`quote.${item.unique}`)
      : (sayIfAny(`quote.${item.slot}.${item.tier}`) ??
        sayIfAny(`quote.${item.slot}.${item.tier}.${item.head}`))
  return (
    <>
      <CardHead
        glyph={<GearGlyph item={item} />}
        name={itemName(item)}
        kind={kindLine(item)}
        tier={`tier-${lookOf(item)}`}
        mark={<TierMark tier={lookOf(item)} />}
        locked={item.locked}
      />
      <p>{baseLine(item)}</p>
      {item.head && <p class="dim">{headEffect(item.head)}</p>}
      {lines.length > 0 && (
        <ul class={`affixes tier-${lookOf(item)}`}>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {item.unique && <UniqueEffect id={item.unique} />}
      {item.set && <SetCard set={item.set} slot={item.slot} />}
      {children}
      {quote && <p class="quote">“{quote}”</p>}
    </>
  )
}

export function Changes({
  title,
  changes,
  gains = [],
  loses = [],
}: {
  title: string
  changes: readonly SheetChange[]
  gains?: readonly string[]
  loses?: readonly string[]
}) {
  return (
    <section class="changes">
      <h4>{title}</h4>
      {changes.length + gains.length + loses.length === 0 && <p class="dim">{say('gear.same')}</p>}
      <dl>
        {changes.map(({ id, was, next, by, up }) => (
          <div key={id} class={up ? 'up' : 'down'}>
            <dt>{say(id)}</dt>
            <dd class="was">{was}</dd>
            <dd class="next">{next}</dd>
            <dd class="by">
              <ChangeGlyph up={up} />
              <span class="spoken">{say(up ? 'bag.up' : 'bag.down')}</span>
              {by}
            </dd>
          </div>
        ))}
      </dl>
      {gains.map((each) => (
        <p key={each}>{say('gear.gains', each)}</p>
      ))}
      {loses.map((each) => (
        <p key={each}>{say('gear.loses', each)}</p>
      ))}
    </section>
  )
}
