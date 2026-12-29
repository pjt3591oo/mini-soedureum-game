// 내 몸과 그 둘레의 걸칠 자리. 몸은 뒤의 게임 장면이고, 여기서는 부위까지의 줄과 비추는 빛만 그린다.
import type { ComponentChildren } from 'preact'
import { useContext, useLayoutEffect } from 'preact/hooks'
import type { GearSlotId } from '../../shared/growthIds.ts'
import type { JobId } from '../../shared/jobs.ts'
import type { PlayerView } from '../../sim/view.ts'
import { cameraNow } from '../cameraNow.ts'
import { say } from '../pondStrings.ko.ts'
import { bodyView, HEAD_TO_FOOT, type Point } from './bodySpots.ts'
import { Frame } from './frameSize.ts'
import './bodyRail.css'

/** 자리의 위에서 그림의 가운데까지, 그 가운데에서 줄이 시작할 때까지(px) */
const ICON = { middle: 38, reach: 40 }
/** 부위의 고리(px) */
const RING = 5

/** 그림의 언저리에서 부위의 고리까지 */
function threadOf(from: Point, to: Point): string {
  const [x, y] = [from.x, from.y + ICON.middle]
  const far = Math.hypot(to.x - x, to.y - y) || 1
  const [dx, dy] = [(to.x - x) / far, (to.y - y) / far]
  const start = `${x + dx * ICON.reach} ${y + dy * ICON.reach}`
  return `M${start}L${to.x - dx * RING} ${to.y - dy * RING}`
}

export function BodyRail({
  player,
  job,
  lit,
  slotOf,
}: {
  player: PlayerView
  job: JobId
  /** 비출 부위. 고르거나 견주거나 끄는 것의 자리다 */
  lit: GearSlotId | null
  slotOf(slot: GearSlotId): ComponentChildren
}) {
  const { flipped, width, height, place, part, pull } = bodyView(
    player,
    cameraNow.value,
    useContext(Frame),
    job,
  )
  useLayoutEffect(() => {
    document.body.style.setProperty('--body-pull', pull)
  }, [pull])

  return (
    <section class="pane rail" aria-label={say('gear.rail')} data-flipped={flipped}>
      <svg class="threads" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <defs>
          <radialGradient id="part-glow" class="part-glow">
            <stop offset="0" />
            <stop offset="0.42" />
            <stop offset="1" />
          </radialGradient>
        </defs>
        {lit && (
          <ellipse cx={part[lit].x} cy={part[lit].y} rx="58" ry="52" fill="url(#part-glow)" />
        )}
        {HEAD_TO_FOOT.map((slot) => (
          <g key={slot} class={slot === lit ? 'lit' : undefined}>
            <path d={threadOf(place[slot], part[slot])} />
            <circle cx={part[slot].x} cy={part[slot].y} r={RING} />
          </g>
        ))}
      </svg>
      {HEAD_TO_FOOT.map((slot) => (
        <div
          key={slot}
          class={slot === lit ? 'hung lit' : 'hung'}
          style={{ left: `${place[slot].x}px`, top: `${place[slot].y}px` }}
        >
          {slotOf(slot)}
        </div>
      ))}
    </section>
  )
}
