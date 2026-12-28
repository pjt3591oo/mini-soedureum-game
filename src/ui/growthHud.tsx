// 넓힌 성장의 계기(spec/growth.md의 7.4절): 상태 줄, 빠른 칸, 적의 상태, 잠깐 뜨는 한 줄.
// 모두 가장자리에 있고 포인터를 받지 않는다. 뜨고 질 때 서서히 바뀐다.
import { BRANCH_RANK } from '../shared/growthLimits.ts'
import { EffectIcon } from './effectIcon.tsx'
import { type GrowthHud, readEffects, readFoe, readQuick, readStores } from './growthBridge.ts'
import './growthHud.css'
import { FOE_GLYPHS, GOOD_GLYPHS, PointMark } from './growthIcons.tsx'
import { useOverCell } from './overCell.ts'
import { say, sayIfAny } from './pondStrings.ko.ts'
import { SetEmblem } from './sets.tsx'
import type { KeyLabels } from './text.tsx'

interface Layer {
  hud: GrowthHud
}
/** 한 줄에 놓는 수. 넘치면 마지막에 남은 수를 적는다 */
const MOST = 8

export function EffectsRow({ hud }: Layer) {
  const effects = readEffects(hud.effects.value)
  const stores = readStores(hud.stores.value)
  if (effects.length + stores.length === 0) return null
  const shown = effects.length > MOST ? effects.slice(0, MOST - 1) : effects
  return (
    <div class="effects">
      {stores.map(({ set, now, most }) => (
        <span key={set} class={now >= most ? 'set-store full' : 'set-store'}>
          <SetEmblem set={set} />
          {say('set.storeOf', sayIfAny(`${set}.store`) ?? '', now, most)}
        </span>
      ))}
      {shown.map((effect) => (
        <EffectIcon key={effect.id} effect={effect} />
      ))}
      {effects.length > MOST && (
        <span class="more">{say('hud.more', effects.length - shown.length)}</span>
      )}
    </div>
  )
}

/** 생명 그릇의 전에 덧대는 띠 */
export function Barrier({ hud }: Layer) {
  const share = hud.barrier01.value
  return share > 0 ? <b class="barrier" style={{ '--fill': share }} /> : null
}

export function QuickRow({ hud, labels }: Layer & { labels: KeyLabels }) {
  const packed = hud.quick.value
  const [row, over] = useOverCell('.quick')
  // 아직 열리지 않았으면 빈 홈만 둔다. 열릴 때 조작부의 너비가 바뀌지 않는다
  const slots = packed === null ? [null, null, null, null] : readQuick(packed)
  const told = slots[over]
  return (
    <div ref={row} class="quick-row" style={{ '--fill': hud.goodCooldown01.value }}>
      {told && (
        <div class="quick-told plate">
          <b>{say(told.good)}</b>
          <span>{say(`${told.good}.effect`)}</span>
          <small>
            {told.count > 0
              ? say('goods.press', labels[`quick${over}`] ?? String(over + 1), told.count)
              : say('goods.none')}
          </small>
        </div>
      )}
      {slots.map((slot, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: 칸은 자리가 곧 이름이다
          key={i}
          class={`slot-cell quick${slot ? (slot.count > 0 ? '' : ' empty') : ' vacant'}`}
        >
          <div class="cut">
            {slot && GOOD_GLYPHS[slot.good]()}
            {slot && <i class="shade" />}
          </div>
          {slot && <b class="count">{slot.count}</b>}
          <kbd>{labels[`quick${i}`]}</kbd>
          {slot && <small>{say(`cell.${slot.good}`)}</small>}
        </div>
      ))}
    </div>
  )
}

/** 걸린 상태의 그림. 이름은 위의 막대가 적는다. 막대가 다른 적의 것이면 이름도 함께 적는다 */
export function FoeStatus({ hud, named }: Layer & { named: boolean }) {
  const foe = readFoe(hud.foe.value)
  if (!foe) return null
  return (
    <div class="foe-status">
      {!named && <p>{sayIfAny(foe.enemy)}</p>}
      {foe.effects.map(({ id, stacks }) => (
        <span key={id} title={say(id as 'mark.cracked')}>
          {FOE_GLYPHS[id]?.()}
          {stacks > 1 && <small>{stacks}</small>}
        </span>
      ))}
    </div>
  )
}

export function PointsLeft({ hud }: Layer) {
  const points = hud.points.value
  if (points === 0) return null
  return (
    <span class="points-left">
      <PointMark />
      {points}
    </span>
  )
}

export function GrowthLineNow({ hud, labels }: Layer & { labels: KeyLabels }) {
  const line = hud.line.value
  if (!line) return null
  const text =
    line.kind === 'ailment'
      ? say('hud.newAilment', say(line.id), say(`${line.id}.effect`))
      : line.kind === 'denied'
        ? say(`hud.goodDenied.${line.reason}`)
        : line.rank === BRANCH_RANK
          ? say('skills.branchOpen', sayIfAny(line.skill) ?? '', labels.tabSkills)
          : say('hud.skillRanked', sayIfAny(line.skill) ?? '', line.rank)
  return (
    <p key={text} class="growth-line plate">
      {text}
    </p>
  )
}
