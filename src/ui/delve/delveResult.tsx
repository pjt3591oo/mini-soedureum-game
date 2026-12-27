// 굴에서 나온 뒤의 결과. 깼는지, 걸린 시간, 처치, 치운 방, 얻은 것을 보이고 바로 다시 들어갈 수 있다.
import type { DelveResult } from '../../shared/delve.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { Art } from '../art.tsx'
import { Menu } from '../menu.tsx'
import { ScrapGlyph } from '../pondIcons.tsx'
import '../pondScreens.css'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { say } from '../pondStrings.ko.ts'
import { UniqueGlyph } from '../tidy/foremenGive.tsx'
import { clock, endName } from './delveNow.ts'
import './delveScreen.css'
import { Boons } from '../endless/blessingScreen.tsx'

export function DelveResultScreen({
  result,
  onAgain,
  onStay,
}: {
  result: DeepReadonly<DelveResult>
  /** 입구 곁에 서 있으면 바로 다시 고른다. 아니면 null이다 */
  onAgain: (() => void) | null
  onStay(): void
}) {
  const { outcome, fast, ticks, parTicks, kills, cleared, rooms, items, scrap, named, end } = result
  const { endless } = result
  const won = outcome === 'won' || (endless?.floor ?? 0) > 0
  const time = (each: number) => clock(each / TICKS_PER_SEC)
  const line = endless
    ? say(outcome === 'fell' ? 'endless.fell' : 'endless.left')
    : !won
      ? say('delve.lostNote')
      : fast
        ? say('delve.wonFast')
        : say('delve.wonSlow', time(parTicks))
  return (
    <main class="screen result delve-end">
      <div class={`emblem${won ? '' : ' cold'}`}>
        <Art id={endless ? 'endless.gate' : won ? 'delve.chest' : 'delve.mouth'} />
      </div>
      <h2>
        {!endless
          ? say(`delve.${outcome}`)
          : endless.floor > 0
            ? say('endless.reached', endless.floor)
            : say('endless.reachedNone')}
      </h2>
      <p class={won && fast ? 'fast' : 'dim'}>{line}</p>
      {endless ? (
        endless.isBest && <p class="fast">{say('endless.newBest')}</p>
      ) : (
        <p class="small">{say('delve.endIs', say(endName(end)))}</p>
      )}
      <div class="sheet summary">
        <dl class="totals">
          <div>
            <dt>{say('delve.time')}</dt>
            <dd>{time(ticks)}</dd>
          </div>
          <div>
            <dt>{say('delve.kills')}</dt>
            <dd>{kills.toLocaleString('ko-KR')}</dd>
          </div>
          {!endless && (
            <div>
              <dt>{say('delve.rooms')}</dt>
              <dd>
                {cleared}/{rooms}
              </dd>
            </div>
          )}
        </dl>
        {endless && endless.blessings.length > 0 && <Boons blessings={endless.blessings} />}
        <h3>{say('delve.gained')}</h3>
        {items + scrap + named.length === 0 ? (
          <p class="dim">{say('delve.nothing')}</p>
        ) : (
          <ul class="got">
            {items > 0 && (
              <li>
                <Art id="bonus.gear" />
                {say('delve.items', items)}
              </li>
            )}
            {scrap > 0 && (
              <li>
                <ScrapGlyph />
                {say('delve.scrap', scrap.toLocaleString('ko-KR'))}
              </li>
            )}
            {named.map((id, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 같은 이름쇠를 두 번 얻을 수 있다
              <li key={`${id}${i}`} class="tier-named">
                <UniqueGlyph id={id} />
                <span>{say(id)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Menu
        guarded
        items={[
          { label: say('delve.outside'), onSelect: onStay },
          ...(onAgain ? [{ label: say('delve.again'), onSelect: onAgain }] : []),
        ]}
      />
    </main>
  )
}
