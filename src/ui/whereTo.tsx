// 일시 정지에서 갈 지역을 고른다. Menu의 자식으로 넣으면 다른 단추처럼 키로 옮겨 다닌다.
import type { JourneyRegionId } from '../data/journey.ts'
import { goalOfStep, type RegionChoice } from './goals.ts'
import { LockGlyph, WedgeGlyph } from './pondIcons.tsx'
import { say } from './pondStrings.ko.ts'
import type { PondUi } from './pondUi.tsx'
import './whereTo.css'
import { useState } from 'preact/hooks'

export function WhereTo({ pond: { hud, onPick } }: { pond: PondUi }) {
  // 멈춘 동안에는 계기가 바로 따라오지 않아 고른 것을 여기서 든다
  const [picked, pick] = useState<JourneyRegionId | null>(hud.goalRegion.value)
  const regions = hud.regions.value
  const finishedLine = () => {
    if (hud.echo.value > 0) return hud.echoCleared.value ? 'where.echoNext' : 'where.echoTongue'
    return hud.goal.value === 'echoFirst' ? 'where.echoFirst' : 'where.finished'
  }
  if (regions.length === 0) return null
  if (regions.every(({ state }) => state === 'done')) {
    return <p class="where-note">{say(finishedLine())}</p>
  }
  const holding = regions.some(({ state }) => state === 'wedge')
  if (holding) return <p class="where-note">{say('where.holding')}</p>
  return (
    // biome-ignore lint/a11y/useSemanticElements: fieldset은 grid 배치와 테두리를 되돌려야 한다
    <div class="where" data-row="where" role="group" aria-label={say('where.title')}>
      {regions.map((each) => (
        <button
          type="button"
          key={each.region}
          aria-pressed={each.region === picked}
          aria-disabled={each.state !== 'open'}
          onClick={() => {
            if (each.state !== 'open') return
            pick(each.region)
            onPick(each.region)
          }}
        >
          <b>
            {each.state === 'done' && hud.echo.value === 0 && <WedgeGlyph />}
            {each.state === 'closed' && <LockGlyph />}
            {say(each.region)}
          </b>
          <span>{lineOf(each, hud.echo.value > 0)}</span>
          {each.region === hud.suggested.value && <em>{say('where.suggested')}</em>}
        </button>
      ))}
    </div>
  )
}

function lineOf({ state, next }: RegionChoice, isEcho: boolean): string {
  if (state === 'open' && next) return say(`goal.${goalOfStep(next)}`)
  if (isEcho) return say('where.beaten')
  return say(state === 'done' ? 'where.done' : 'where.closed')
}
