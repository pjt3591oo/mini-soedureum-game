// 등급의 표시. 색과 고리의 수로 알리고, 이름쇠는 마름모를 더하고 벌은 꿰인 네 토막이다. 흑백으로 보아도 갈린다(spec/growth.md의 2.2절).
import { type LookTier, TIER_RINGS } from '../gear.ts'
import { NamedMark } from '../growthIcons.tsx'
import '../sets.css'
import './tierMark.css'

export const TierMark = ({ tier }: { tier: LookTier }) => (
  <u class={`tier-mark tier-${tier}`}>
    {Array.from({ length: TIER_RINGS[tier] }, (_, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: 똑같은 고리다
      <i key={i} />
    ))}
    {tier === 'named' && <NamedMark />}
    {tier === 'set' && <SetMark />}
  </u>
)

/** 부위 넷이 한 고리에 꿰인다 */
const SetMark = () => (
  <svg class="set-mark" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M6 1A5 5 0 0 1 10.6 4.6M11 6.6A5 5 0 0 1 7.4 10.8M5.4 11A5 5 0 0 1 1.2 7.4M1 5.4A5 5 0 0 1 4.6 1.2"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    />
  </svg>
)
