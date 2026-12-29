// 기록(spec/growth.md의 7.3절). 회차의 수, 할 일, 도편수, 모음집.
import { STORY_BOSSES } from '../../data/journey.ts'
import { STAGE_MAPS } from '../../data/world/stages/index.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { STAGE_IDS } from '../../shared/stages.ts'
import { jobOf } from '../jobs.tsx'
import { say } from '../pondStrings.ko.ts'
import type { RecordsTabProps } from '../tidyTypes.ts'
import './echoTab.css'
import { Codex, foundUniques } from './codex.tsx'
import { FoeList } from './foes.tsx'
import { ForemanGives } from './foremenGive.tsx'

/** 여섯 스테이지의 곁종 모두 */
const BELLS = Object.values(STAGE_MAPS).flatMap(({ layout }) =>
  layout.pois.filter(({ kind }) => kind === 'sideBell'),
).length

export function RecordsTab({ run, places, met }: RecordsTabProps) {
  const { playTicks } = run
  const seconds = Math.floor(playTicks / TICKS_PER_SEC)
  const clock = say(
    'clear.minutes',
    Math.floor(seconds / 60),
    String(seconds % 60).padStart(2, '0'),
  )
  const owned = foundUniques(run)
  const job = jobOf(run)
  const echoing = run.echo && run.echo.tier > 0 ? run.echo : null
  const stateOf = (beaten: boolean) =>
    echoing
      ? beaten
        ? 'echo.beaten'
        : 'echo.standing'
      : beaten
        ? 'records.beaten'
        : 'records.standing'
  const totals = [
    ['records.time', clock],
    ['records.level', String(run.level)],
    ['records.kills', String(run.kills)],
    ['records.falls', String(run.falls)],
    ['records.items', String(run.itemsTaken)],
    ['records.scrap', run.scrap.toLocaleString('ko-KR')],
    ['records.bells', `${run.bells.length}/${BELLS}`],
    ['records.stages', `${run.stage?.cleared.length ?? 0}/${STAGE_IDS.length}`],
  ] as const
  return (
    <>
      <section class="pane">
        <h3>{say('records.run')}</h3>
        <dl class="parts totals folded">
          {totals.map(([key, value]) => (
            <div key={key}>
              <dt>{say(key)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <FoeList met={met} />
      </section>
      <section class="pane goals-pane">
        <h3>{say('records.goals')}</h3>
        {places ?? <p class="dim">{say('records.goalNone')}</p>}
        <h3>{say('records.foremen')}</h3>
        <ul class="foremen-gives">
          {STORY_BOSSES.map(({ boss, region, yard }) => {
            const beaten = echoing ? echoing.beaten.includes(boss) : run.done.includes(yard)
            return (
              <li key={boss}>
                <p>
                  <b>{say(boss)}</b>
                  <small>{say(region)}</small>
                  <em class={beaten ? 'dim' : undefined}>{say(stateOf(beaten))}</em>
                </p>
                <ForemanGives boss={boss} job={job} owned={owned} />
              </li>
            )
          })}
        </ul>
        <p class="dim">{say('records.gives')}</p>
      </section>
      <section class="pane side">
        <h3>{say('codex.title')}</h3>
        <Codex run={run} />
      </section>
    </>
  )
}
