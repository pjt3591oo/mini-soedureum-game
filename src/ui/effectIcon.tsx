// 상태 하나의 그림(spec/growth.md의 7.4절). 계기와 능력치 탭이 함께 쓴다.
// 해로운 것은 아래로 뾰족한 판, 이로운 것은 네모 판이다. 남은 시간은 아래에서 위로 빈다. 깜박이지 않는다.

import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { EffectId } from '../shared/growthIds.ts'
import { EFFECT_GLYPHS } from './growthIcons.tsx'
import { say } from './pondStrings.ko.ts'
import './effectIcon.css'

export interface ShownEffect {
  readonly id: EffectId
  readonly left: number | null
  readonly left01: number
  readonly stacks: number
  readonly harmful: boolean
}
/** 끝나기 이만큼 전부터 옅어진다 */
const FADING_TICKS = 180

export function EffectIcon({ effect }: { effect: ShownEffect }) {
  const { id, left, left01, stacks, harmful } = effect
  const fading = left !== null && left < FADING_TICKS
  return (
    <span
      class={['effect', harmful && 'harmful', fading && 'fading'].filter(Boolean).join(' ')}
      style={{ '--fill': left === null ? 1 : left01 }}
    >
      <i class="fill" />
      {EFFECT_GLYPHS[id]()}
      {stacks > 1 && (
        <u>
          {Array.from({ length: Math.min(stacks, 5) }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 똑같은 점이다
            <i key={i} />
          ))}
        </u>
      )}
    </span>
  )
}

export function effectLine({ id, left, stacks }: ShownEffect): string {
  return [
    say(id),
    stacks > 1 && say('state.stacks', stacks),
    left !== null && say('tidy.seconds', Math.ceil(left / TICKS_PER_SEC)),
  ]
    .filter(Boolean)
    .join(' · ')
}
