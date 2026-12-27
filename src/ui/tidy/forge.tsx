// 곁종에서 하는 벼림(spec/growth.md의 2.7절). 값을 먼저 보이고, 되돌릴 수 없어 길게 누른다.
import type { GearSlotId } from '../../shared/growthIds.ts'
import { affixLines, itemName, lookOf } from '../gear.ts'
import { HoldButton } from '../holdButton.tsx'
import { GearGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import type { TabProps } from '../tidyTypes.ts'
import { Card } from './card.tsx'
import { CardHead } from './itemCard.tsx'
import {
  type Cost,
  canPay,
  costText,
  type ItemView,
  kindLine,
  raiseOf,
  rerollCost,
} from './tidyModel.ts'
import { TierMark } from './tierMark.tsx'

export function Forge({
  run,
  send,
  item,
  at,
  onBack,
}: TabProps & {
  item: ItemView
  at: { bag: number } | { worn: GearSlotId }
  onBack(): void
}) {
  const reroll = rerollCost(item, run)
  const raise = raiseOf(item, run)
  const blocked = (cost: Cost) => run.threatened || !canPay(run, cost)
  const lines = affixLines(item)
  return (
    <>
      <Card>
        <CardHead
          glyph={<GearGlyph item={item} />}
          name={itemName(item)}
          kind={kindLine(item)}
          tier={`tier-${lookOf(item)}`}
          mark={<TierMark tier={lookOf(item)} />}
        />
        <section class="forge">
          <h4>{say('forge.reroll')}</h4>
          {reroll && lines.length > 0 ? (
            <>
              <p class="dim">
                {say('forge.rerollHelp')} · {costText(reroll)}
              </p>
              {lines.map((line, affix) => (
                <div class="forge-line" key={line}>
                  <span>{line}</span>
                  <HoldButton
                    locked={blocked(reroll)}
                    onHold={() => send({ type: 'reforge', at, affix })}
                  >
                    {say('tidy.hold', say('forge.reroll'))}
                  </HoldButton>
                </div>
              ))}
            </>
          ) : (
            <p class="dim">{say('forge.noAffix')}</p>
          )}
        </section>
        <section class="forge">
          <h4>{raise ? raiseName(raise.to) : say('forge.title')}</h4>
          {raise ? (
            <>
              <p class="dim">{say(raise.to === 'named' ? 'forge.renewHelp' : 'forge.raiseHelp')}</p>
              <HoldButton
                class="wide"
                locked={blocked(raise.cost)}
                onHold={() => send({ type: 'raiseTier', at })}
              >
                {say('tidy.hold', raiseName(raise.to))} · {costText(raise.cost)}
              </HoldButton>
            </>
          ) : (
            <p class="dim">{say('forge.top')}</p>
          )}
        </section>
        <p class="dim have">{say('forge.have', costText(purseOf(run, [reroll, raise?.cost])))}</p>
      </Card>
      <div class="acts">
        <button type="button" class="wide" onClick={onBack}>
          {say('gear.forgeBack')}
          <kbd>B</kbd>
        </button>
      </div>
    </>
  )
}

const raiseName = (to: NonNullable<ReturnType<typeof raiseOf>>['to']) =>
  to === 'named' ? say('forge.renew') : say('forge.raise', say(`tier.${to}`))

/** 낼 것과 같은 종류만, 가진 수로 적는다 */
function purseOf({ scrap, growth }: TabProps['run'], costs: (Cost | null | undefined)[]): Cost {
  const ids = [...new Set(costs.flatMap((cost) => cost?.materials.map(({ id }) => id) ?? []))]
  return { scrap, materials: ids.map((id) => ({ id, count: growth?.goods[id] ?? 0 })) }
}
