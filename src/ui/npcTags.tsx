// 곁에 온 마을 사람의 이름표. 머리 위에 이름과 하는 일을 띄운다. 자리는 1px보다 잘게 바뀔 때 다시 그리지 않는다.
import { signal } from '@preact/signals'
import { stageHere } from '../data/world/stages/index.ts'
import type { NpcId } from '../shared/ids.ts'
import type { QuestView } from '../shared/quests.ts'
import type { Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { spotOf } from './hudDetail.tsx'
import './npcTags.css'
import { say } from './pondStrings.ko.ts'

/** 이 안에 오면 뜬다(m) */
const REACH = 7
/** 이름표가 놓이는 높이(m) */
const ABOVE = 2.5

/** 부탁이 있거나 다 해서 알릴 것이 있는 사람 */
const markOf = (quests: QuestView | null | undefined, npc: NpcId) => {
  const stage = quests?.favors.find((each) => each.npc === npc)?.stage
  return stage === 'offer' || stage === 'ready' ? stage : ''
}

interface Camera {
  focus: Readonly<Vec2>
  distance: number
  aspect: number
}

/** `사람:가로%:세로%:말을 걸 수 있다`를 쉼표로 이은 글. 같으면 다시 그리지 않는다 */
export function tagsOf(view: SimView, { focus, distance, aspect }: Camera): string {
  const { run, player } = view
  // 싸우는 동안과 회차가 없는 방에서는 띄우지 않는다
  if (!run || run.delve || run.street || view.boss) return ''
  const { use } = run
  const talking = use?.kind === 'npc' ? use.npc : null
  return stageHere()
    .village.folk.flatMap(({ id, x, z }) => {
      if (Math.hypot(x - player.x, z - player.z) > REACH) return []
      const at = spotOf(x - focus.x, z - focus.z, ABOVE, distance, aspect)
      return [
        `${id}:${at.x.toFixed(2)}:${at.y.toFixed(2)}:${id === talking ? 1 : 0}:${markOf(run.quests, id)}`,
      ]
    })
    .join(',')
}

export function createNpcTags() {
  const shown = signal('')
  return {
    /** 프레임마다 부른다. `focus`는 카메라가 보는 땅이다 */
    update(view: SimView, camera: Camera) {
      shown.value = tagsOf(view, camera)
    },
    View() {
      if (shown.value === '') return null
      return (
        <div class="npc-tags" aria-hidden="true">
          {shown.value.split(',').map((each) => {
            const [id, x, y, near, mark] = each.split(':')
            return (
              <p
                key={id}
                class={near === '1' ? 'near' : undefined}
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <small>{say(`${id as NpcId}.trade`)}</small>
                {say(id as NpcId)}
                {mark && <b class={mark}>{say(mark === 'ready' ? 'favor.return' : 'favor.new')}</b>}
              </p>
            )
          })}
        </div>
      )
    },
  }
}
export type NpcTags = ReturnType<typeof createNpcTags>
