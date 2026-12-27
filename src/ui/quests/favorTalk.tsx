// 마을 사람의 부탁(01의 12.9절). 대화 화면의 말 아래에 놓인다. 무엇을 하고 무엇을 받는지 맡기 전에 다 보인다.
import type { NpcId } from '../../shared/ids.ts'
import type { QuestView } from '../../shared/quests.ts'
import { Art } from '../art.tsx'
import { say } from '../pondStrings.ko.ts'
import { FAVOR_WORDS, HELP_THANKS } from '../questStrings.ko.ts'
import type { TabProps } from '../tidyTypes.ts'
import './quests.css'
import { artIdOf, doOf, type Favor, titleOf } from './questText.ts'

export const favorIn = (quests: QuestView | null | undefined, npc: NpcId): Favor | null =>
  quests?.favors.find((each) => each.npc === npc) ?? null

/** 부탁과 이어진 말. 할 말이 없으면 null이고 늘 하던 이야기를 한다 */
export function favorSpeech(favor: Favor | null, justDone: Favor['favor'] | null): string | null {
  if (justDone) return FAVOR_WORDS[justDone].done
  if (!favor) return null
  const { stage, npc, favor: id } = favor
  if (stage === 'offer') return FAVOR_WORDS[id].ask
  if (stage === 'taken' || stage === 'ready') return FAVOR_WORDS[id].wait
  return stage === 'over' ? HELP_THANKS[npc] : null
}

export function FavorAct({
  favor,
  helped,
  send,
}: {
  favor: Favor
  /** 셋을 다 마쳐 보탬을 얻었다 */
  helped: boolean
  send: TabProps['send']
}) {
  const { npc, stage, done, have, need, pay, kind } = favor
  if (helped) {
    return (
      <p class="help-got">
        <Art id={`favor.${npc.slice(4)}`} />
        <span>
          <small>{say('favor.helpGot')}</small>
          {say(`help.${npc}`)}
        </span>
      </p>
    )
  }
  if (stage === 'shut' || stage === 'over') return null
  return (
    <div class={`favor-act ${stage}`}>
      <div class="aim">
        <Art id={artIdOf(favor)} />
        <p>
          <small>{say('favor.step', done + 1)}</small>
          <b>
            {titleOf(favor)}
            {stage !== 'offer' && ` ${say('quest.count', have, need)}`}
          </b>
          {doOf(favor)}
        </p>
      </div>
      <p class="pay">
        {say('favor.pay', pay.scrap, pay.xp, pay.tickets)}
        <br />
        <small>
          {say('favor.endsWith')} · {say(`help.${npc}`)}
        </small>
      </p>
      {stage === 'offer' && (
        <button type="button" class="go" onClick={() => send({ type: 'takeFavor', npc })}>
          {say('favor.take')}
        </button>
      )}
      {stage === 'ready' && (
        <button type="button" class="go" onClick={() => send({ type: 'finishFavor', npc })}>
          {say(kind === 'bring' ? 'favor.give' : 'favor.finish')}
        </button>
      )}
    </div>
  )
}
