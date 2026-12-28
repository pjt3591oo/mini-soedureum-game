// 싸우는 화면의 스킬 칸 넷. 짧은 이름을 늘 적고, 마우스를 올리면 하는 일, 고른 갈래, 재사용이 뜬다.
import { BRANCH_RANK } from '../shared/growthLimits.ts'
import { Art } from './art.tsx'
import type { Hud } from './bridge.ts'
import { type GrowthHud, readAgain, readSkills } from './growthBridge.ts'
import { SKILL_GLYPHS } from './icons.tsx'
import { useOverCell } from './overCell.ts'
import { say } from './pondStrings.ko.ts'
import './skillCells.css'
import type { KeyLabels } from './text.tsx'

interface Props {
  hud: Hud
  labels: KeyLabels
  /** 회차의 단계와 갈래. 전투장에는 없다 */
  growth?: GrowthHud
}

export function SkillCells({ hud, labels, growth }: Props) {
  const [row, over] = useOverCell('.skill-slot')
  return (
    <div ref={row} class="skills">
      {over >= 0 && <Told hud={hud} labels={labels} growth={growth} slot={over} />}
      {hud.skills.map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 스킬 칸은 자리가 곧 이름이다
        <div key={i} class="skill-slot">
          <Skill hud={hud} labels={labels} growth={growth} slot={i} />
        </div>
      ))}
    </div>
  )
}

const skillOf = (growth: GrowthHud | undefined, slot: number) =>
  growth ? readSkills(growth.skills.value)[slot] : undefined

function Skill({ hud, labels, growth, slot }: Props & { slot: number }) {
  const { id, left, left01 } = hud.skills[slot]
  // 아직 없는 칸은 빈 홈이다
  if (id.value === null) {
    return (
      <div class="slot-cell skill vacant">
        <div class="cut" />
        <kbd>{labels[`skill${slot}`]}</kbd>
      </div>
    )
  }
  const again = readAgain(growth?.again.value ?? '')
  const turn = again?.skill === id.value ? again : null
  const ready = turn !== null || left.value === 0
  const grown = skillOf(growth, slot)
  return (
    <div
      class={`slot-cell skill${ready ? ' ready' : ''}${turn ? ' again' : ''}`}
      style={{ '--fill': turn ? turn.share : left01.value }}
    >
      <div class="cut">
        {SKILL_GLYPHS[id.value]?.()}
        <i class="shade" />
        {ready && hud.heatedReady.value && <em class="notch" />}
        {turn && <b class="turn">{turn.turn}/3</b>}
      </div>
      <kbd>{labels[`skill${slot}`]}</kbd>
      {grown && grown.rank >= BRANCH_RANK && !grown.branch && <u class="unchosen" />}
      <small>{say(`${id.value}.short`)}</small>
    </div>
  )
}

/** 마우스를 올린 칸의 이름과 하는 일 */
function Told({ hud, labels, growth, slot }: Props & { slot: number }) {
  const id = hud.skills[slot]?.id.value
  if (!id) return null
  const key = labels[`skill${slot}`] ?? ''
  const grown = skillOf(growth, slot)
  const branch = grown?.branch
  return (
    <div class="skill-told plate">
      <b>
        {say(id)}
        {grown && <span>{say('skills.rankOf', grown.rank)}</span>}
      </b>
      <span>{say(`${id}.effect`)}</span>
      {branch ? (
        <p>
          <Art id={`branch.${id}.${branch}`} />
          <span>
            <b>{say(`branch.${id}.${branch}`)}</b>
            {say(`branch.${id}.${branch}.effect`)}
          </span>
        </p>
      ) : (
        grown && (
          <em>
            {grown.rank >= BRANCH_RANK
              ? say('skills.branchPick', labels.tabSkills)
              : say('skills.branchSoon')}
          </em>
        )
      )}
      {grown && <small>{say('skills.press', key, grown.cooldown)}</small>}
    </div>
  )
}
