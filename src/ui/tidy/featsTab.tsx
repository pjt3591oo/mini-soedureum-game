// 공적 탭(02의 16절). 왼쪽에서 갈래를 고르고, 오른쪽에 그 갈래의 공적이나 칭호, 벼림빛, 기록판을 보인다.
import { GOALS } from '../../data/goals.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import {
  GLOW_IDS,
  type GlowId,
  GOAL_GROUPS,
  GOAL_IDS,
  type GoalData,
  type GoalGroup,
  type GoalId,
  type GoalsData,
  TITLE_IDS,
  type TitleId,
} from '../../shared/goals.ts'
import { JOB_IDS } from '../../shared/jobs.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { Art } from '../art.tsx'
import { clock } from '../delve/delveNow.ts'
import { JobEmblem } from '../jobs.tsx'
import { type KeyTail, type PondKey, say } from '../pondStrings.ko.ts'
import type { TabProps } from '../tidyTypes.ts'
import './feats.css'
import { useKept } from './kept.ts'

type Goals = DeepReadonly<GoalsData>
type Goal = DeepReadonly<GoalData>
type Section = GoalGroup | 'titles' | 'glows' | 'records'

const num = (value: number) => value.toLocaleString('ko-KR')
const nameKey = (id: GoalId) => `feat.${id.slice('goal.'.length)}` as `feat.${KeyTail<'goal'>}`
/** 공적의 이름. 알림도 같은 것을 쓴다 */
export const featName = (id: GoalId): string => say(nameKey(id) as PondKey)
export const featHow = (id: GoalId, need: number): string =>
  say(`${nameKey(id)}.how` as PondKey, num(need))

const groupArt = (group: GoalGroup) => `goal.${group}`

export function FeatsTab({ run, send }: TabProps) {
  const { goals } = run
  const [section, turn] = useKept<Section>('feats.section', 'fight')
  if (!goals) return <div class="feats" />
  const { list, done, total, titles, glows, title } = goals
  const ofGroup = (group: GoalGroup) => list.filter((each) => each.group === group)
  const tab = (id: Section, art: string, name: string, count: string) => (
    <button type="button" key={id} aria-pressed={id === section} onClick={() => turn(id)}>
      <Art id={art} />
      <span>{name}</span>
      <small>{count}</small>
    </button>
  )
  return (
    <div class="feats">
      <nav class="pane feat-groups">
        {GOAL_GROUPS.map((group) => {
          const each = ofGroup(group)
          const steps = each.reduce((sum, { step }) => sum + step, 0)
          const all = each.reduce((sum, { steps }) => sum + steps.length, 0)
          return tab(group, groupArt(group), say(`feats.group.${group}`), `${steps}/${all}`)
        })}
        <hr />
        {tab(
          'titles',
          'goal.title',
          say('feats.titlesTab'),
          `${titles.length}/${TITLE_IDS.length}`,
        )}
        {tab(
          'glows',
          glowArt(goals.glow),
          say('feats.glowsTab'),
          `${glows.length}/${GLOW_IDS.length}`,
        )}
        {tab('records', 'goal.record', say('feats.records'), '')}
      </nav>
      <section class="pane feat-body">
        {section === 'titles' ? (
          <Titles goals={goals} send={send} />
        ) : section === 'glows' ? (
          <Glows goals={goals} send={send} />
        ) : section === 'records' ? (
          <Records goals={goals} />
        ) : (
          <>
            <h4>
              {say(`feats.group.${section}`)}
              <small>
                {say('feats.done', done, total)} · {say('feats.tickets')}
              </small>
              {title && (
                <small class="worn">
                  {say('feats.titleNow')} · {say(title)}
                </small>
              )}
            </h4>
            <ul class="feat-list">
              {ofGroup(section).map((goal) => (
                <Feat key={goal.id} goal={goal} />
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}

function Feat({ goal }: { goal: Goal }) {
  const { id, group, step, steps, now, veiled, title, glow } = goal
  if (veiled) {
    return (
      <li class="feat veiled">
        <Art id="goal.hidden" />
        <div>
          <b>{say('feats.veiled')}</b>
          <p>{say('feats.veiledNote')}</p>
        </div>
      </li>
    )
  }
  const isDone = step >= steps.length
  const need = steps[Math.min(step, steps.length - 1)]
  return (
    <li class={isDone ? 'feat done' : 'feat'}>
      <Art id={groupArt(group)} />
      <div>
        <b>
          {featName(id)}
          <span class="pips" role="img" aria-label={`${step}/${steps.length}`}>
            {steps.map((each, i) => (
              <i key={each} class={i < step ? 'on' : undefined} />
            ))}
          </span>
        </b>
        <p>{featHow(id, need)}</p>
        {isDone ? (
          <p class="all">{say('feats.all')}</p>
        ) : (
          <p class="count">
            <span class="fr-gauge">
              <i style={{ '--fill': Math.min(now / need, 1) }} />
            </span>
            {num(Math.min(now, need))}/{num(need)}
          </p>
        )}
        {(title || glow) && (
          <p class="gives">
            {title && (
              <>
                <Art id="goal.title" />
                {say('feats.givesTitle', say(title))}
              </>
            )}
            {glow && (
              <>
                <Art id={glow} />
                {say('feats.givesGlow', say(glow))}
              </>
            )}
          </p>
        )}
      </div>
    </li>
  )
}

/** 그 칭호나 벼림빛을 주는 공적 */
const giverOf = (id: TitleId | GlowId): GoalId | undefined =>
  GOAL_IDS.find((goal) => GOALS[goal].title === id || GOALS[goal].glow === id)
/** 숨은 공적은 이루기 전에 이름을 말하지 않는다 */
const giverName = ({ list }: Goals, id: TitleId | GlowId): string => {
  const goal = list.find((each) => each.id === giverOf(id))
  return !goal || goal.veiled ? say('feats.veiled') : `〈${featName(goal.id)}〉`
}

function Titles({ goals, send }: { goals: Goals; send: TabProps['send'] }) {
  const { titles, title: worn } = goals
  return (
    <>
      <h4>
        {say('feats.titles', titles.length, TITLE_IDS.length)}
        <small>{say('feats.titleNote')}</small>
      </h4>
      <div class="feat-titles">
        {TITLE_IDS.map((id) => {
          const has = titles.includes(id)
          return (
            <button
              type="button"
              key={id}
              aria-pressed={id === worn}
              aria-disabled={!has}
              onClick={() => has && send({ type: 'wearTitle', title: id === worn ? null : id })}
            >
              <b>{say(id)}</b>
              <small>
                {id === worn
                  ? say('feats.titleOff')
                  : has
                    ? say('feats.titleOn')
                    : say('feats.from', giverName(goals, id))}
              </small>
            </button>
          )
        })}
      </div>
    </>
  )
}

const glowArt = (glow: GlowId | null) => glow ?? 'glow.none'
function Glows({ goals, send }: { goals: Goals; send: TabProps['send'] }) {
  const { glows, glow: worn } = goals
  return (
    <>
      <h4>
        {say('feats.glows', glows.length, GLOW_IDS.length)}
        <small>{say('feats.glowNote')}</small>
      </h4>
      <div class="feat-glows">
        {[null, ...GLOW_IDS].map((id) => {
          const has = id === null || glows.includes(id)
          return (
            <button
              type="button"
              key={glowArt(id)}
              aria-pressed={id === worn}
              aria-disabled={!has}
              onClick={() => has && send({ type: 'wearGlow', glow: id })}
            >
              <Art id={glowArt(id)} />
              <span>
                <b>{say(glowArt(id) as 'glow.none')}</b>
                <small>
                  {id === worn
                    ? say('feats.glowOn')
                    : id === null || has
                      ? say('feats.glowWear')
                      : say('feats.from', giverName(goals, id))}
                </small>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

const timeOf = (ticks: number) => clock(ticks / TICKS_PER_SEC)
function Records({ goals: { records } }: { goals: Goals }) {
  const { floors = {}, echo = [], spree, delve } = records
  const none = <span class="dim">{say('feats.recordNone')}</span>
  return (
    <>
      <h4>
        {say('feats.records')}
        <small>{say('feats.recordNote')}</small>
      </h4>
      <div class="feat-records">
        <section>
          <h5>
            <Art id="endless.gate" />
            {say('feats.floors')}
          </h5>
          <dl>
            {JOB_IDS.map((job) => (
              <div key={job}>
                <dt>
                  <JobEmblem job={job} />
                  {say(job)}
                </dt>
                <dd>{floors[job] ? say('feats.floor', floors[job]) : none}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h5>
            <Art id="goal.echo" />
            {say('feats.echo')}
          </h5>
          {echo.length === 0 ? (
            <p>{none}</p>
          ) : (
            <dl class="echoes">
              {echo.map(({ tier, ticks }) => (
                <div key={tier}>
                  <dt>{say('feats.echoOf', tier)}</dt>
                  <dd>{timeOf(ticks)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <section>
          <h5>
            <Art id="goal.fight" />
            {say('feats.spree')}
          </h5>
          <p class="big">{spree ? say('feats.spreeOf', num(spree)) : none}</p>
          <h5>
            <Art id="goal.delve" />
            {say('feats.delve')}
          </h5>
          <p class="big">
            {delve ? timeOf(delve.ticks) : none}
            {delve && delve.depth > 0 && <small>{say('delve.depth', delve.depth)}</small>}
          </p>
        </section>
      </div>
    </>
  )
}
