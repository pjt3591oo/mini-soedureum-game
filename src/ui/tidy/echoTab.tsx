// 되울림(01의 18절). 엔딩을 본 뒤의 탭이다. 단계 고르기, 이번 단계에 꺾을 이와 얻은 것, 벼린 단 나누기.
import { JOURNEY } from '../../data/journey.ts'
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import { MASTERY_IDS, type MasteryId } from '../../shared/echo.ts'
import { MasteryGlyph } from '../growthIcons.tsx'
import { HoldButton } from '../holdButton.tsx'
import { jobOf } from '../jobs.tsx'
import { placeName } from '../map/mapStrings.ko.ts'
import { DEEP_FROM_TIER } from '../map/mapSymbols.ts'
import { LockGlyph } from '../pondIcons.tsx'
import { echoClock } from '../pondResult.ts'
import { say } from '../pondStrings.ko.ts'
import type { TabProps, TidyProps } from '../tidyTypes.ts'
import { masteryLine, tierFacts } from './echoFacts.ts'
import { ForemanGives, ownedUniques, UniqueGlyph } from './foremenGive.tsx'
import { useKept } from './kept.ts'
import './echoTab.css'

export function EchoTab(props: TidyProps) {
  if (!props.run.echo) return null
  return (
    <>
      <TierPane {...props} />
      <ThisPane {...props} />
      <MasteryPane {...props} />
    </>
  )
}

function TierPane({ run, send }: TidyProps) {
  const echo = run.echo as NonNullable<TabProps['run']['echo']>
  const { tier, open, most, cleared, lock } = echo
  // 끝냈으면 다음 것을, 아니면 울리던 것을 고른 채로 연다
  const [picked, choose] = useKept(
    'echo.picked',
    Math.max(1, Math.min(cleared ? tier + 1 : tier, open)),
  )
  const isShut = picked > open
  return (
    <section class="pane echo-pick">
      <h3>
        <span>{say('echo.title')}</span>
        <span>{tier > 0 ? say('echo.now', tier) : say('echo.nowStory')}</span>
      </h3>
      <p class="dim">{say('echo.about')}</p>
      <div class="tiers-grid">
        {Array.from({ length: most }, (_, i) => i + 1).map((each) => {
          const isHere = each === tier
          const state = each > open ? null : isHere ? (cleared ? 'echo.done' : 'echo.here') : null
          return (
            <button
              type="button"
              key={each}
              class={[each > open ? 'shut' : '', isHere ? 'here' : ''].join(' ').trim()}
              aria-pressed={each === picked}
              aria-label={say('echo.tier', each)}
              onClick={() => choose(each)}
            >
              <b>{each}</b>
              {each > open && <LockGlyph />}
              {state && <small>{say(state)}</small>}
            </button>
          )
        })}
      </div>
      <h4>{say('echo.tier', picked)}</h4>
      <dl class="parts echo-facts">
        {tierFacts(picked).map(({ key, text }) => (
          <div key={key}>
            <dt>{say(key)}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <div class="acts">
        {(isShut || lock) && (
          <p class="foe-near">
            <LockGlyph />
            {isShut ? say('echo.locked', picked - 1) : lock && say(`echo.why.${lock}`)}
          </p>
        )}
        <HoldButton
          class="wide"
          locked={isShut || lock !== null}
          onHold={() => send({ type: 'startEcho', tier: picked })}
        >
          {say(picked === tier ? 'echo.again' : 'echo.start', picked)}
        </HoldButton>
      </div>
    </section>
  )
}

function ThisPane({ run }: TidyProps) {
  const echo = run.echo as NonNullable<TabProps['run']['echo']>
  const { tier, beaten, tongueOpen, cleared, named, ticks, kills } = echo
  const owned = ownedUniques(run)
  const job = jobOf(run)
  return (
    <section class="pane echo-this">
      <h3>
        <span>{tier > 0 ? say('echo.this') : say('echo.foes')}</span>
        {tier > 0 && (
          <span>
            {echoClock(ticks)} · {say('echoClear.kills')} {kills}
          </span>
        )}
      </h3>
      <ul class="echo-foes">
        {JOURNEY.map(({ boss, region }) => {
          const isBeaten = tier > 0 && beaten.includes(boss)
          return (
            <li key={boss} class={isBeaten ? 'beaten' : undefined}>
              <p>
                <b>{say(boss)}</b>
                <small>{say(region)}</small>
                <em>{say(isBeaten ? 'echo.beaten' : 'echo.standing')}</em>
              </p>
              <ForemanGives boss={boss} job={job} owned={owned} />
            </li>
          )
        })}
        <li class={cleared ? 'beaten' : tongueOpen ? undefined : 'shut'}>
          <p>
            <b>{say('boss.bellTongue')}</b>
            <em>
              {say(cleared ? 'echo.beaten' : tongueOpen ? 'echo.standing' : 'echo.tongueShut')}
            </em>
          </p>
          <p class="any">{say('echo.givesAny')}</p>
        </li>
        {/* 되울림을 끝내는 데는 들지 않아 한 줄에 둘을 적는다. 자리는 지도가 찍는다 */}
        {(VALLEY_LAYOUT.deepYards ?? []).map(({ boss, region }) => {
          if (!boss) return null
          const isOpen = tier >= DEEP_FROM_TIER
          const isBeaten = isOpen && beaten.includes(boss)
          const state = isBeaten ? 'echo.beaten' : 'echo.standing'
          return (
            <li key={boss} class={`deep ${isBeaten ? 'beaten' : isOpen ? '' : 'shut'}`.trim()}>
              <p>
                <b>{say(boss)}</b>
                <small>{placeName(region)}</small>
                <em>{isOpen ? say(state) : say('echo.deepFrom', DEEP_FROM_TIER)}</em>
              </p>
            </li>
          )
        })}
      </ul>
      {tier > 0 && (
        <>
          <h4>{say('echo.named')}</h4>
          {named.length === 0 ? (
            <p class="dim">{say('echo.namedNone')}</p>
          ) : (
            <div class="gives got">
              {named.map((id, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 같은 이름쇠를 두 번 얻을 수 있다
                <span key={`${id}${i}`} class="has" data-tip={`unique ${id}`}>
                  <UniqueGlyph id={id} />
                </span>
              ))}
            </div>
          )}
        </>
      )}
      <dl class="echo-deal">
        <div>
          <dt>{say('echo.back')}</dt>
          <dd>{say('echo.backAll')}</dd>
        </div>
        <div>
          <dt>{say('echo.keeps')}</dt>
          <dd>{say('echo.keepsAll')}</dd>
        </div>
      </dl>
    </section>
  )
}

function MasteryPane({ run, send }: TidyProps) {
  const mastery = run.growth?.mastery
  if (!mastery) {
    return (
      <section class="pane mastery-pane">
        <h3>
          <span>{say('mastery.title')}</span>
        </h3>
        <p class="dim">{say('mastery.need')}</p>
      </section>
    )
  }
  const { rank, xp01, points, caps, left, full } = mastery
  const spent = MASTERY_IDS.some((id) => points[id] > 0)
  const add = (id: MasteryId) => {
    if (left > 0 && points[id] < caps[id]) send({ type: 'spendMastery', mastery: id, points: 1 })
  }
  return (
    <section class="pane mastery-pane points-pane">
      <h3>
        <span>
          {say('mastery.title')} {say('mastery.rank', rank)}
        </span>
        <span class={left > 0 ? 'raised' : undefined}>{say('mastery.left', left)}</span>
      </h3>
      <div class="xp-line">
        <i style={{ '--fill': xp01 }} />
      </div>
      <p class="dim">{say(full ? 'mastery.fullNote' : 'mastery.about')}</p>
      {MASTERY_IDS.map((id) => (
        <div key={id} class="point-row">
          <MasteryGlyph id={id} />
          <p>
            <b>{say(id)}</b>
            <span>{masteryLine(id, points[id])}</span>
          </p>
          <strong>
            {points[id]}
            <small>{say('points.over', caps[id])}</small>
          </strong>
          <button
            type="button"
            class="plain"
            aria-label={say('points.more', say(id))}
            aria-disabled={left <= 0 || points[id] >= caps[id]}
            onClick={() => add(id)}
          >
            +
          </button>
        </div>
      ))}
      <div class="acts">
        <button
          type="button"
          class="wide"
          aria-disabled={!spent}
          onClick={() => spent && send({ type: 'resetMastery' })}
        >
          {say('mastery.reset')}
        </button>
      </div>
    </section>
  )
}
