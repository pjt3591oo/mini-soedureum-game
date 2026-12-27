// 도편수마다 무엇이 나오는가. 되울림에서는 그의 묶음에서 하나를 반드시 준다(02의 12.5절). 기록과 되울림 탭이 함께 쓴다.
import { FOREMAN_UNIQUES, UNIQUES } from '../../data/uniques.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { ForemanId } from '../../shared/ids.ts'
import type { JobId } from '../../shared/jobs.ts'
import type { RunView } from '../../sim/view.ts'
import { GearGlyph } from '../pondIcons.tsx'

/** 지금 가진 이름쇠 */
export function ownedUniques(run: RunView): ReadonlySet<UniqueId> {
  const { bag, equipped, growth } = run
  const all = [
    ...bag,
    ...(growth?.stash ?? []),
    ...Object.values(growth?.worn ?? {}),
    ...Object.values(equipped),
  ]
  return new Set(all.flatMap((item) => (item?.unique ? [item.unique] : [])))
}

/** 이름쇠 하나의 그림. 이름과 효과는 가리키면 뜬다 */
export function UniqueGlyph({ id }: { id: UniqueId }) {
  const { slot, head } = UNIQUES[id]
  return <GearGlyph item={{ slot, head, tier: 'named', itemLevel: 1, affixes: [], unique: id }} />
}

/** 지금 직업에 듣는 것을 앞에 둔다. 가진 것은 밝고, 아직 없는 것은 어둡다 */
export function ForemanGives({
  boss,
  job,
  owned,
}: {
  boss: ForemanId
  job: JobId
  owned: ReadonlySet<UniqueId>
}) {
  const rank = (id: UniqueId) => {
    const { job: owner } = UNIQUES[id]
    return owner === job ? 0 : owner === undefined ? 1 : 2
  }
  const ids = FOREMAN_UNIQUES[boss].toSorted((a, b) => rank(a) - rank(b))
  return (
    <div class="gives">
      {ids.map((id) => (
        <span
          key={id}
          class={[owned.has(id) ? 'has' : '', rank(id) === 2 ? 'other' : ''].join(' ').trim()}
          data-tip={`unique ${id}`}
        >
          <UniqueGlyph id={id} />
        </span>
      ))}
    </div>
  )
}
