// 깊은 거푸집의 입구에서 고르는 화면(01의 17절). 길 셋 가운데 하나를 고른다. 어려운 것과 도움이 되는 것, 상자의 덤이 함께 보인다.
import { useState } from 'preact/hooks'
import type { DelvePick } from '../../shared/delve.ts'
import type { DelveOfferView } from '../../sim/view.ts'
import { Art } from '../art.tsx'
import { Menu } from '../menu.tsx'
import { LockGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import './delveScreen.css'
import '../endless/endless.css'

export interface DelveScreenProps {
  offer: DelveOfferView
  /** 들어가지 못했다. 까닭은 문구다 */
  refused: string | null
  backCodes: readonly string[]
  onEnter(pick: number, depth: number): void
  /** 바닥 없는 거푸집의 첫 층으로 내려간다 */
  onEndless(): void
  onClose(): void
}

export function DelveScreen({
  offer,
  refused,
  backCodes,
  onEnter,
  onEndless,
  onClose,
}: DelveScreenProps) {
  const { gate, picks, most, levels, lock, entered, won, endless = null } = offer
  const [deep, turn] = useState(false)
  const [picked, pick] = useState(0)
  // 되울림이면 가장 깊은 데서 연다
  const [depth, sink] = useState(most)
  const why = lock ? say(`delve.why.${lock}`) : refused
  const enter = (at: number) => {
    if (!lock) onEnter(at, depth)
  }
  return (
    <main class="screen delving">
      <h2>{say('delve.title')}</h2>
      <p class="delve-where">
        {say(gate)} ·{' '}
        {say('delve.foeLevel', deep && endless ? endless.level : (levels[depth] ?? levels[0]))}
        {entered > 0 && !deep && <small>{say('delve.record', entered, won)}</small>}
      </p>
      <Menu
        guarded
        items={[
          deep
            ? { label: say('endless.enter'), onSelect: () => !lock && onEndless() }
            : { label: say('delve.enter'), onSelect: () => enter(picked) },
          { label: say('delve.close'), onSelect: onClose },
        ]}
        onBack={onClose}
        backCodes={backCodes}
        above={
          <>
            <div class="delve-sides" data-row="side">
              <button type="button" aria-pressed={!deep} onClick={() => turn(false)}>
                <Art id="delve.mouth" />
                {say('endless.side.delve')}
              </button>
              <button
                type="button"
                aria-pressed={deep}
                aria-disabled={!endless}
                onClick={() => endless && turn(true)}
              >
                <Art id="endless.gate" />
                {say('endless.name')}
                {!endless && <small>{say('endless.locked')}</small>}
              </button>
            </div>
            {deep && endless && (
              <div class="endless-card">
                <Art id="endless.gate" />
                <div>
                  <b>{say('endless.what')}</b>
                  <p>{say('endless.rule1')}</p>
                  <p>{say('endless.rule2')}</p>
                  <p>{say('endless.rule3')}</p>
                  <p class="best">
                    {endless.best > 0 ? say('endless.best', endless.best) : say('endless.bestNone')}
                  </p>
                </div>
              </div>
            )}
            {!deep && most > 0 && (
              <div class="depths" data-row="depth">
                <button
                  type="button"
                  aria-disabled={depth <= 1}
                  onClick={() => sink(Math.max(1, depth - 1))}
                >
                  {say('delve.shallower')}
                </button>
                <b>{say('delve.depth', depth)}</b>
                <button
                  type="button"
                  aria-disabled={depth >= most}
                  onClick={() => sink(Math.min(most, depth + 1))}
                >
                  {say('delve.deeper')}
                </button>
              </div>
            )}
            {!deep && (
              <div class="paths" data-row="paths">
                {picks.map((each, i) => (
                  <PathCard
                    key={`${each.hard}${each.help}`}
                    path={each}
                    name={say('delve.pick', i + 1)}
                    chosen={i === picked}
                    // 고른 것을 한 번 더 누르면 바로 들어간다
                    onSelect={() => (i === picked ? enter(i) : pick(i))}
                  />
                ))}
              </div>
            )}
            <p class={why ? 'why' : 'dim'}>
              {why && <LockGlyph />}
              {why ?? say('delve.free')}
            </p>
          </>
        }
        first={2 + (most > 0 ? 2 : 0) + picked}
      />
    </main>
  )
}

function PathCard({
  path,
  name,
  chosen,
  onSelect,
}: {
  path: DelvePick
  name: string
  chosen: boolean
  onSelect(): void
}) {
  return (
    <button type="button" class="path" aria-pressed={chosen} aria-label={name} onClick={onSelect}>
      <span class="part hard">
        <Art id={path.hard} />
        <small>{say('delve.hard')}</small>
        <b>{say(path.hard)}</b>
        <span>{say(`${path.hard}.effect`)}</span>
      </span>
      <span class="part help">
        <Art id={path.help} />
        <small>{say('delve.help')}</small>
        <b>{say(path.help)}</b>
        <span>{say(`${path.help}.effect`)}</span>
      </span>
      <span class="bonus">
        <Art id={path.bonus} />
        <span>
          <small>{say('delve.bonus')}</small>
          {say(path.bonus)}
        </span>
      </span>
    </button>
  )
}
