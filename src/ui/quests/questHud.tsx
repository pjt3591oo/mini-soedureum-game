// 맡은 일의 계기. 할 일 아래에 가는 줄로 붙는다. 다 한 의뢰만 밝고, 누를 키를 함께 적는다.
import { Art } from '../art.tsx'
import { say } from '../pondStrings.ko.ts'
import type { KeyLabels } from '../text.tsx'
import './quests.css'
import type { QuestNow } from './questNow.ts'

export function QuestLines({
  now,
  labels,
  brief,
}: {
  now: QuestNow | null
  labels: KeyLabels
  /** 사건이 벌어지거나 굴 안이면 다 한 것만 보인다 */
  brief: boolean
}) {
  const lines = (now?.lines ?? []).filter(({ ready }) => !brief || ready === 'quest')
  if (!now || lines.length === 0) return null
  return (
    <div class="quest-hud">
      {lines.map(({ key, art, text, count, way, ready }) => {
        const [angle, far] = way.split(':')
        return (
          <p key={key} class={ready ? 'ready' : undefined}>
            <Art id={art} />
            {text}
            {count !== '' && !ready && <b>{count}</b>}
            {ready === 'quest' && (
              <>
                <kbd>{labels.quests}</kbd>
                <b>{say('hud.questReady')}</b>
              </>
            )}
            {way !== '' && (
              <span class="goal-way">
                <i style={{ '--turn': `${angle}deg` }} />
                {say('hud.far', far)}
              </span>
            )}
          </p>
        )
      })}
      {now.more > 0 && !brief && (
        <p class="more">
          <kbd>{labels.quests}</kbd>
          {say('hud.questMore', now.more)}
        </p>
      )}
    </div>
  )
}
