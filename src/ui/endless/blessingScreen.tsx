// 층을 깬 뒤 덕 셋 가운데 하나를 고르는 화면(01의 17절). 고르면 곧바로 다음 층이다. 지금 지닌 덕도 함께 보인다.

import type { EndlessData } from '../../shared/goals.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { Art } from '../art.tsx'
import { HoldButton } from '../holdButton.tsx'
import { Menu } from '../menu.tsx'
import { say } from '../pondStrings.ko.ts'
import '../delve/delveScreen.css'
import './endless.css'
import { effectOf, stackText } from './blessingText.ts'

export function BlessingScreen({
  endless,
  backCodes,
  onTake,
  onLeave,
  onClose,
}: {
  endless: DeepReadonly<EndlessData>
  backCodes: readonly string[]
  onTake(index: number): void
  onLeave(): void
  onClose(): void
}) {
  const { floor, offer, blessings, best } = endless
  return (
    <main class="screen delving blessing-pick">
      <h2>{say('endless.pickTitle', floor)}</h2>
      <p class="dim">
        {say('endless.pickNote', floor + 1)} · {say('endless.bestNow', best)}
      </p>
      <Menu
        guarded
        items={[{ label: say('endless.stay'), onSelect: onClose }]}
        onBack={onClose}
        backCodes={backCodes}
        above={
          <>
            <div class="paths" data-row="paths">
              {(offer ?? []).map(({ id, stack }, i) => (
                <button type="button" class="path boon" key={id} onClick={() => onTake(i)}>
                  <Art id={id} />
                  <b>{say(id)}</b>
                  <small class={stack === 1 ? 'fresh' : undefined}>
                    {stack === 1 ? say('endless.new') : stackText(id, stack)}
                  </small>
                  <span>{effectOf(id, stack)}</span>
                </button>
              ))}
            </div>
            <Boons blessings={blessings} />
          </>
        }
      />
      <div class="give-up">
        <HoldButton ms={600} onHold={onLeave}>
          {say('endless.leave')}
        </HoldButton>
        <small>{say('endless.leaveNote')}</small>
      </div>
    </main>
  )
}

/** 지닌 덕. 결과 화면도 같은 것을 쓴다 */
export function Boons({
  blessings,
  title = true,
}: {
  blessings: DeepReadonly<EndlessData['blessings']>
  title?: boolean
}) {
  return (
    <div class="boons">
      {title && <p>{say('endless.mine')}</p>}
      {blessings.length === 0 ? (
        <p class="dim">{say('endless.mineNone')}</p>
      ) : (
        <ul>
          {blessings.map(({ id, stack }) => (
            <li key={id} title={`${say(id)} · ${effectOf(id, stack)}`}>
              <Art id={id} />
              {stack > 1 && <b>{stack}</b>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
