// 능력치(spec/growth.md의 7.3절). 넣어 본 점수는 정하기 전까지 화면에만 있다.
import type { StatLineData } from '../../shared/growth.ts'
import { ATTRIBUTE_IDS, type AttributeId, type SheetStatId } from '../../shared/growthIds.ts'
import { ATTRIBUTE_POINTS_PER_LEVEL } from '../../shared/growthLimits.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { EffectIcon, effectLine } from '../effectIcon.tsx'
import { ATTRIBUTE_GLYPHS } from '../growthIcons.tsx'
import { HoldButton } from '../holdButton.tsx'
import { opened } from '../openTabs.ts'
import { ChangeGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import type { AttributesTabProps } from '../tidyTypes.ts'
import { Card } from './card.tsx'
import { useKept } from './kept.ts'
import { resetCost } from './skillFacts.ts'
import { partsOf, SHEET_GROUPS, sheetChanges, signed, sourceText, statText } from './tidyModel.ts'

type Extra = Readonly<Record<AttributeId, number>>
const NO_EXTRA: Extra = {
  'attribute.might': 0,
  'attribute.grit': 0,
  'attribute.deft': 0,
  'attribute.ember': 0,
  'attribute.quenching': 0,
}

export function AttributesTab({ run, send, previewPoints }: AttributesTabProps) {
  const { growth, level, xp01 } = run
  const [extra, add] = useKept<Extra>('attributes.extra', NO_EXTRA)
  const [picked, choose] = useKept<SheetStatId>('attributes.picked', 'sheet.power')
  if (!growth) return null
  const added = ATTRIBUTE_IDS.reduce((sum, id) => sum + extra[id], 0)
  const left = growth.points.attribute - added
  const sheet: DeepReadonly<StatLineData[]> = growth.sheet
  const changes = added > 0 ? sheetChanges(sheet, previewPoints(extra)) : []
  const step = (id: AttributeId, by: 1 | -1) => {
    if (by > 0 && (left <= 0 || growth.attributes[id] + extra[id] >= growth.attributeCap)) return
    if (by < 0 && extra[id] === 0) return
    add({ ...extra, [id]: extra[id] + by })
  }
  const apply = () => {
    for (const attribute of ATTRIBUTE_IDS) {
      const points = extra[attribute]
      if (points > 0) send({ type: 'spendAttribute', attribute, points })
    }
    add(NO_EXTRA)
  }
  const cost = resetCost(level)
  const spent = ATTRIBUTE_IDS.some((id) => growth.attributes[id] > 0)
  const line = sheet.find(({ id }) => id === picked)

  return (
    <>
      <section class="pane points-pane">
        <h3>
          <span>{say('tidy.level', level)}</span>
          <span>{say('points.left', left)}</span>
        </h3>
        <div class="xp-line">
          <i style={{ '--fill': xp01 }} />
        </div>
        {ATTRIBUTE_IDS.map((id) => {
          const now = growth.attributes[id] + extra[id]
          return (
            <div key={id} class="point-row">
              {ATTRIBUTE_GLYPHS[id]()}
              <p>
                <b>{say(id)}</b>
                <span>{say(`${id}.effect`)}</span>
              </p>
              <button
                type="button"
                class="plain"
                aria-label={say('points.less', say(id))}
                aria-disabled={extra[id] === 0}
                onClick={() => step(id, -1)}
              >
                −
              </button>
              <strong class={extra[id] > 0 ? 'raised' : undefined}>
                {now}
                <small>{say('points.over', growth.attributeCap)}</small>
              </strong>
              <button
                type="button"
                class="plain"
                aria-label={say('points.more', say(id))}
                aria-disabled={left <= 0 || now >= growth.attributeCap}
                onClick={() => step(id, 1)}
              >
                +
              </button>
            </div>
          )
        })}
        <div class="acts">
          {level === 1 && <p class="dim">{say('points.how', ATTRIBUTE_POINTS_PER_LEVEL)}</p>}
          <button type="button" aria-disabled={added === 0} onClick={() => added > 0 && apply()}>
            {say('points.apply')}
          </button>
          <button
            type="button"
            aria-disabled={left <= 0}
            onClick={() => {
              if (left <= 0) return
              if (added > 0) apply()
              send({ type: 'spendSuggested' })
            }}
          >
            {say('points.suggested')}
          </button>
          {growth.atBell && opened(run).bell && (
            <HoldButton
              class="wide"
              locked={!spent || run.scrap < cost}
              onHold={() => {
                add(NO_EXTRA)
                send({ type: 'resetAttributes' })
              }}
            >
              {cost > 0 ? say('points.reset', cost) : say('points.resetFree')}
            </HoldButton>
          )}
        </div>
      </section>

      <section class="pane sheet-pane">
        {SHEET_GROUPS.map(({ title, ids }) => (
          <div key={title} class="sheet-group">
            <h4>{say(title)}</h4>
            {ids.map((id) => {
              const each = sheet.find((other) => other.id === id)
              if (!each) return null
              const change = changes.find((other) => other.id === id)
              return (
                <button
                  type="button"
                  key={id}
                  data-tip={`stat ${id}`}
                  aria-pressed={id === picked}
                  onFocus={() => choose(id)}
                  onClick={() => choose(id)}
                >
                  <span>{say(id)}</span>
                  <b>{statText(each)}</b>
                  {change && (
                    <em>
                      <ChangeGlyph up={change.up} />
                      {change.next}
                    </em>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </section>

      <section class="pane side">
        <Card>
          <h3>{say(picked)}</h3>
          <h4>{say('sheet.why')}</h4>
          {line && line.parts.length > 0 ? (
            <dl class="parts">
              {partsOf(line).map((part) => (
                <div key={JSON.stringify(part.source)}>
                  <dt>{sourceText(part.source, (id) => growth.attributes[id])}</dt>
                  <dd>{signed(line, part.amount)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p class="dim">{say('sheet.noParts')}</p>
          )}
          <h4>{say('state.title')}</h4>
          {growth.effects.length === 0 && <p class="dim">{say('state.none')}</p>}
          <ul class="states">
            {growth.effects.map((effect) => (
              <li key={effect.id}>
                <EffectIcon effect={effect} />
                <p>
                  <b>{effectLine(effect)}</b>
                  <span>{say(`${effect.id}.effect`, effect.amount)}</span>
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </>
  )
}
