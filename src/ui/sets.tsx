// 벌의 이름, 색, 설명. 장비를 적는 곳이 모두 함께 쓴다. 벌은 등급이 담금강이라 `set`을 먼저 본다.
import { signal } from '@preact/signals'
import { SETS } from '../data/sets.ts'
import type { WornSetData } from '../shared/growth.ts'
import type { GearSlotId, SetId } from '../shared/growthIds.ts'
import type { DeepReadonly } from '../shared/types.ts'
import { Art } from './art.tsx'
import { JobEmblem, jobNow } from './jobs.tsx'
import { say } from './pondStrings.ko.ts'
import './sets.css'

/** 지금 낀 벌. 게임이 뷰에서 옮겨 적는다 */
export const wornSets = signal<DeepReadonly<WornSetData[]>>([])
const wornOf = (set: SetId) => wornSets.value.find((each) => each.set === set)

export const SetEmblem = ({ set }: { set: SetId }) => <Art id={set} class="set-emblem" />

/** 벌 하나의 형편: 갖춘 부위, 두 효과, 누구의 것인지 */
export function SetCard({ set, slot }: { set: SetId; slot?: GearSlotId }) {
  const { job, slots } = SETS[set]
  const worn = wornOf(set)
  const count = worn?.count ?? 0
  const isIdle = job !== undefined && job !== jobNow.value
  return (
    <section class={isIdle ? 'set-card idle' : 'set-card'}>
      <h4 class="tier-set">
        <SetEmblem set={set} />
        <b>{say(set)}</b>
        <span>{say('set.worn', count)}</span>
      </h4>
      <p class="set-slots">
        {slots.map((each) => (
          <span
            key={each}
            class={[worn?.slots.includes(each) ? 'on' : '', slot === each ? 'this' : '']
              .join(' ')
              .trim()}
          >
            {say(each)}
          </span>
        ))}
      </p>
      {([2, 4] as const).map((need) => (
        <p key={need} class={(worn?.active ?? 0) >= need ? 'set-effect on' : 'set-effect'}>
          <b>{say(need === 2 ? 'set.two' : 'set.four')}</b>
          {say(`${set}.${need}`)}
        </p>
      ))}
      {job && (
        <p class={isIdle ? 'unique-owner idle' : 'unique-owner'}>
          <JobEmblem job={job} />
          {say(isIdle ? 'set.ownerOther' : 'set.owner', say(job))}
        </p>
      )}
    </section>
  )
}

/** 그 부위를 `next`의 것으로 바꾸면 켜지거나 꺼지는 벌의 효과. 견주기에 적는다 */
export function setShift(
  slot: GearSlotId,
  was: SetId | undefined,
  next: SetId | undefined,
): { gains: string[]; loses: string[] } {
  const gains: string[] = []
  const loses: string[] = []
  if (was === next) return { gains, loses }
  const listens = (set: SetId) => {
    const { job } = SETS[set]
    return job === undefined || job === jobNow.value
  }
  const told = (set: SetId, need: 2 | 4) =>
    say('set.gain', say(set), say(need === 2 ? 'set.two' : 'set.four'), say(`${set}.${need}`))
  if (next && listens(next)) {
    const count = (wornOf(next)?.count ?? 0) + 1
    if (count === 2 || count === 4) gains.push(told(next, count))
  }
  if (was && listens(was) && wornOf(was)?.slots.includes(slot)) {
    const count = wornOf(was)?.count ?? 0
    if (count === 2 || count === 4) loses.push(told(was, count))
  }
  return { gains, loses }
}
