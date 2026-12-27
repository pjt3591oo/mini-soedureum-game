// 모음집. 이름쇠 서른일곱과 벌 스물네 부위를 한 번이라도 찾았는지 보인다. 못 찾은 것은 그림자다.
import { useState } from 'preact/hooks'
import { hauntsOf } from '../../data/haunts.ts'
import { SET_IDS, SETS } from '../../data/sets.ts'
import { UNIQUE_IDS, UNIQUES } from '../../data/uniques.ts'
import type { GearSlotId, SetId, UniqueId } from '../../shared/growthIds.ts'
import { JOB_IDS, type JobId } from '../../shared/jobs.ts'
import type { RunView } from '../../sim/view.ts'
import { itemName } from '../gear.ts'
import { JobEmblem, jobOf } from '../jobs.tsx'
import { GearGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import { SetCard, SetEmblem } from '../sets.tsx'
import { ownedUniques, UniqueGlyph } from './foremenGive.tsx'
import './codex.css'

/** 한 번이라도 찾은 이름쇠. 고정 장면에는 모음집이 없어 지금 가진 것으로 본다 */
export function foundUniques(run: RunView): ReadonlySet<UniqueId> {
  const all = run.growth?.codex?.uniques
  if (!all) return ownedUniques(run)
  return new Set(all.flatMap(({ id, found }) => (found ? [id] : [])))
}
const foundPieces = (run: RunView, set: SetId): ReadonlySet<GearSlotId> =>
  new Set(
    run.growth?.codex?.sets
      .find(({ id }) => id === set)
      ?.pieces.flatMap(({ slot, found }) => (found ? [slot] : [])),
  )
const pieceItem = (set: SetId, slot: GearSlotId) => ({
  ...({ slot, set, tier: 'quenchSteel', itemLevel: 1, affixes: [] } as const),
  ...(slot === 'slot.head' && ({ head: 'head.broad' } as const)),
})

export function Codex({ run }: { run: RunView }) {
  const [page, turn] = useState<'uniques' | 'sets'>('uniques')
  const uniques = foundUniques(run)
  const job = jobOf(run)
  const pieces = SET_IDS.reduce((sum, set) => sum + foundPieces(run, set).size, 0)
  const all = SET_IDS.reduce((sum, set) => sum + SETS[set].slots.length, 0)
  return (
    <>
      <div class="choices-row codex-pages">
        <button
          type="button"
          class="plain"
          aria-pressed={page === 'uniques'}
          onClick={() => turn('uniques')}
        >
          {say('codex.uniques', uniques.size, UNIQUE_IDS.length)}
        </button>
        <button
          type="button"
          class="plain"
          aria-pressed={page === 'sets'}
          onClick={() => turn('sets')}
        >
          {say('codex.sets', pieces, all)}
        </button>
      </div>
      <p class="dim codex-help">{say('codex.help')}</p>
      {page === 'uniques' ? <Uniques found={uniques} job={job} /> : <Sets run={run} job={job} />}
    </>
  )
}

function Uniques({ found, job }: { found: ReadonlySet<UniqueId>; job: JobId }) {
  // 지금 직업의 것이 먼저다
  const owners = [job, undefined, ...JOB_IDS.filter((each) => each !== job)]
  return (
    <div class="uniques-by">
      {owners.map((owner) => (
        <div key={owner ?? 'shared'}>
          <h4>{owner ? say('unique.owner', say(owner)) : say('records.shared')}</h4>
          <div class="gives">
            {UNIQUE_IDS.filter((id) => UNIQUES[id].job === owner).map((id) => (
              <span key={id} class={found.has(id) ? 'has' : undefined} data-tip={`unique ${id}`}>
                <UniqueGlyph id={id} />
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function Sets({ run, job }: { run: RunView; job: JobId }) {
  const rank = (set: SetId) => {
    const { job: owner } = SETS[set]
    return owner === job ? 0 : owner === undefined ? 1 : 2
  }
  return (
    <ul class="codex-sets">
      {SET_IDS.toSorted((a, b) => rank(a) - rank(b)).map((set) => {
        const { job: owner, slots } = SETS[set]
        const found = foundPieces(run, set)
        return (
          <li key={set}>
            <p data-tip={`set ${set}`}>
              <SetEmblem set={set} />
              <b class="tier-set">{say(set)}</b>
              <small>
                {owner && <JobEmblem job={owner} />}
                {owner ? say(owner) : say('records.shared')}
              </small>
            </p>
            <div class="gives">
              {slots.map((slot) => (
                <span
                  key={slot}
                  class={found.has(slot) ? 'has' : undefined}
                  data-tip={`piece ${set}/${slot}`}
                >
                  <GearGlyph item={pieceItem(set, slot)} />
                </span>
              ))}
              <em>{`${found.size}/${slots.length}`}</em>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** 찾았는지, 못 찾았으면 어디서 잘 나오는지 */
export function Haunts({ id, found }: { id: UniqueId | SetId; found: boolean }) {
  return (
    <div class="haunts">
      <p class={found ? 'better' : undefined}>{say(found ? 'codex.found' : 'codex.missing')}</p>
      {!found && (
        <ul>
          {hauntsOf(id).map((haunt) => {
            const line =
              'boss' in haunt ? say(`haunt.${haunt.at}`, say(haunt.boss)) : say(`haunt.${haunt.at}`)
            return <li key={line}>{line}</li>
          })}
        </ul>
      )}
    </div>
  )
}

/** 벌의 부위 하나를 가리켰을 때 */
export function PieceTip({ run, piece }: { run: RunView; piece: string }) {
  const [set, slot] = piece.split('/') as [SetId, GearSlotId]
  return (
    <>
      <h3 class="tier-set">{itemName(pieceItem(set, slot))}</h3>
      <SetCard set={set} slot={slot} />
      <Haunts id={set} found={foundPieces(run, set).has(slot)} />
    </>
  )
}
