// 문양과 방울(spec/growth.md의 7.3절). 왼쪽 종메와 고리, 가운데 문양 다섯 단과 가진 방울, 오른쪽 상세.
import type { EngravingId, RattleId } from '../../shared/ids.ts'
import { DEFAULT_JOB } from '../../shared/jobs.ts'
import { Art } from '../art.tsx'
import { PointMark } from '../growthIcons.tsx'
import { HoldButton } from '../holdButton.tsx'
import { ENGRAVING_ART, RATTLE_GLYPHS } from '../icons.tsx'
import { jobNow } from '../jobs.tsx'
import { LockGlyph } from '../pondIcons.tsx'
import { say, sayIfAny } from '../pondStrings.ko.ts'
import type { TabProps } from '../tidyTypes.ts'
import { Card } from './card.tsx'
import { PlainCell } from './cells.tsx'
import { FoeNear } from './foeNear.tsx'
import { CardHead } from './itemCard.tsx'
import { useKept } from './kept.ts'
import { ENGRAVING_PAIRS } from './skillFacts.ts'
import { openRings } from './tidyModel.ts'

type Picked = EngravingId | RattleId
/** 되돌리려면 곁종까지 가야 해서 조금 더 누른다 */
const ENGRAVE_MS = 600
/** 쐐기 셋을 다 박으면 고리가 셋이다 */
const RINGS = [0, 1, 2] as const
const isRattle = (id: Picked): id is RattleId => id.startsWith('rattle.')
/** 이름과 효과는 strings.ko.ts에도 있어 타입으로 다 좁혀지지 않는다 */
const text = (key: string) => sayIfAny(key) ?? ''

export function EngravingsTab({ run, send }: TabProps) {
  const { growth, level, rattles } = run
  // 저장의 칸은 늘 셋이다. 열린 고리만 보인다
  const rings = run.rings.slice(0, openRings(run))
  const engraved = growth?.engravings ?? []
  const next = growth?.nextEngraving ?? null
  const atForge = growth?.atForge ?? false
  const [picked, choose] = useKept<Picked>(
    'engravings.picked',
    next?.pair[0] ?? rattles[0] ?? ENGRAVING_PAIRS[0].pair[0],
  )
  const tierOf = (id: EngravingId) =>
    ENGRAVING_PAIRS.findIndex(({ pair }) => pair.some((each) => each === id))
  const canEngrave = (id: EngravingId) => {
    if (run.threatened) return false
    if (next?.pair.includes(id)) return true
    const chosen = engraved[tierOf(id)]
    return atForge && chosen != null && chosen !== id
  }

  return (
    <>
      <section class="pane hammer-pane">
        <Hammer rings={rings} />
        {RINGS.map((i) => {
          const rattle = rings[i]
          return (
            <div key={i} class={i < rings.length ? 'ring' : 'ring closed'}>
              <i>{i + 1}</i>
              <p>
                <b>
                  {rattle
                    ? text(rattle)
                    : say(i < rings.length ? 'rattles.free' : 'rattles.ring', i + 1)}
                </b>
                <span>
                  {rattle
                    ? text(`${rattle}.effect`)
                    : i < rings.length
                      ? ''
                      : say('rattles.closed')}
                </span>
              </p>
            </div>
          )
        })}
      </section>

      <section class="pane tiers">
        {ENGRAVING_PAIRS.map(({ level: at, pair }, i) => (
          <div key={at} class={at > level ? 'tier closed' : 'tier'}>
            <span class="tier-level">
              {at}
              {next?.level === at && <PointMark />}
              {at > level && <LockGlyph />}
            </span>
            {pair.map((id) => {
              const chosen = engraved[i]
              return (
                <button
                  type="button"
                  key={id}
                  class={[
                    'engraving',
                    chosen === id && 'engraved',
                    chosen && chosen !== id && 'passed',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={id === picked}
                  onFocus={() => choose(id)}
                  onClick={() => choose(id)}
                >
                  {ENGRAVING_ART[id]()}
                  <b>{say(id)}</b>
                  <span>{say(`${id}.effect`)}</span>
                </button>
              )
            })}
          </div>
        ))}
        <h4>{say('rattles.title')}</h4>
        {rattles.length === 0 && <p class="dim">{say('rattles.none')}</p>}
        <div class="rattles">
          {rattles.map((id) => (
            <PlainCell
              key={id}
              name={text(id)}
              tip={`rattle ${id}`}
              pressed={id === picked}
              onPick={() => choose(id)}
            >
              {RATTLE_GLYPHS[id]?.()}
              {rings.includes(id) && <small>{rings.indexOf(id) + 1}</small>}
            </PlainCell>
          ))}
        </div>
      </section>

      <section class="pane side">
        {isRattle(picked) ? (
          <>
            <Card>
              <CardHead
                glyph={RATTLE_GLYPHS[picked]?.()}
                name={text(picked)}
                kind={say('rattles.kind')}
              />
              <p>{text(`${picked}.effect`)}</p>
              {sayIfAny(`quote.${picked}`) && <p class="quote">“{sayIfAny(`quote.${picked}`)}”</p>}
            </Card>
            <div class="acts">
              {!atForge && <p class="dim">{say('rattles.bell')}</p>}
              {atForge && run.threatened && <FoeNear />}
              {rattles.includes(picked) &&
                rings.map((worn, i) => (
                  <button
                    type="button"
                    // biome-ignore lint/suspicious/noArrayIndexKey: 고리는 자리가 곧 이름이다
                    key={i}
                    class="wide"
                    aria-disabled={!atForge || run.threatened}
                    data-tap="wear"
                    onClick={() =>
                      atForge &&
                      send({ type: 'wearRattle', ring: i, rattle: worn === picked ? null : picked })
                    }
                  >
                    {worn === picked
                      ? `${say('rattles.ring', i + 1)} · ${say('rattles.off')}`
                      : say('rattles.wear', i + 1)}
                  </button>
                ))}
              {rings.length < RINGS.length && <p class="dim">{say('rattles.more')}</p>}
            </div>
          </>
        ) : (
          <>
            <Card>
              <CardHead
                glyph={ENGRAVING_ART[picked]()}
                name={say(picked)}
                kind={say('engrave.kind', ENGRAVING_PAIRS[tierOf(picked)].level)}
              />
              <p>{say(`${picked}.effect`)}</p>
              {engraved[tierOf(picked)] === picked ? (
                <p class="told-key">{say('engrave.now')}</p>
              ) : (
                <p class="dim">
                  {say(engraved[tierOf(picked)] ? 'engrave.changeHelp' : 'engrave.help')}
                </p>
              )}
            </Card>
            <div class="acts">
              {run.threatened && <FoeNear />}
              {engraved[tierOf(picked)] !== picked && (
                <HoldButton
                  class="wide"
                  ms={ENGRAVE_MS}
                  tap="engrave"
                  locked={!canEngrave(picked)}
                  onHold={() => send({ type: 'engrave', engraving: picked })}
                >
                  {ENGRAVING_PAIRS[tierOf(picked)].level > level ? (
                    <>
                      <LockGlyph /> {say('skills.needLevel', ENGRAVING_PAIRS[tierOf(picked)].level)}
                    </>
                  ) : (
                    say(engraved[tierOf(picked)] ? 'engrave.change' : 'engrave.go')
                  )}
                </HoldButton>
              )}
            </div>
          </>
        )}
      </section>
    </>
  )
}

/** 고리가 자루에 꿰인 자리(px) */
const HOOKS = [130, 172, 214] as const

/** 칠한 무기. 끝은 직업마다 다르고 자루는 같다. 고리마다 단 방울이 매달린다. 아직 없는 고리는 못으로 막혀 있다 */
function Hammer({ rings }: { rings: readonly (RattleId | null)[] }) {
  return (
    <div class="hammer" aria-hidden="true">
      <Art id="menu.hammerHaft" class="haft" />
      <Art
        id={jobNow.value === DEFAULT_JOB ? 'menu.hammerHead' : `menu.${jobNow.value}`}
        class="head"
      />
      {RINGS.map((i) => {
        const rattle = rings[i]
        return (
          <span key={i} style={{ left: `${HOOKS[i]}px` }}>
            <Art id={i < rings.length ? 'menu.hook' : 'menu.hookShut'} class="hook" />
            {rattle && RATTLE_GLYPHS[rattle]?.()}
          </span>
        )
      })}
    </div>
  )
}
