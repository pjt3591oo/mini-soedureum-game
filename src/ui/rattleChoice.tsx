// 시렁의 방울 고르기(01의 13절, 04의 14.4절 '선택'). 세 장의 크기와 밝기가 같다.
import type { RattleId } from '../shared/ids.ts'
import { HoldButton } from './holdButton.tsx'
import { RATTLE_GLYPHS } from './icons.tsx'
import './loadout.css'
import { Menu } from './menu.tsx'
import './pondScreens.css'
import { say, sayIfAny } from './pondStrings.ko.ts'

export interface RattleChoiceProps {
  /** `rackOffer`가 준 것 */
  offer: readonly RattleId[]
  backCodes: readonly string[]
  onTake(id: RattleId): void
  /** 고르지 않고 닫는다. 돌아와서 다시 고를 수 있다 */
  onClose(): void
}

export function RattleChoiceScreen({ offer, backCodes, onTake, onClose }: RattleChoiceProps) {
  return (
    <main class="screen choosing">
      <h2>{say('choice.rattle')}</h2>
      <p>{say('choice.rattleHelp')}</p>
      <Menu
        items={[{ label: say('choice.leave'), onSelect: onClose }]}
        onBack={onClose}
        backCodes={backCodes}
        above={
          <div class="choices" data-row="rattles">
            {offer.map((id) => (
              <HoldButton key={id} class="choice" onHold={() => onTake(id)}>
                {RATTLE_GLYPHS[id]?.()}
                <b>{sayIfAny(id)}</b>
                <span>{sayIfAny(`${id}.effect`)}</span>
                <span class="quote">“{sayIfAny(`quote.${id}`)}”</span>
                <em>{say('choice.hold')}</em>
              </HoldButton>
            ))}
          </div>
        }
      />
    </main>
  )
}
