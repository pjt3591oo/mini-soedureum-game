// 스킬(spec/growth.md의 7.3절). 왼쪽 든 스킬, 가운데 시렁, 오른쪽 상세와 갈래.
// 시렁의 맨 위는 지금 직업의 고유 스킬이고, 곁의 단추가 직업 바꾸기를 연다.
import { useState } from 'preact/hooks'
import { PASSIVE_FROM, PASSIVE_IDS } from '../../data/passives.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import { type PassiveId, SKILL_BRANCHES, type SkillRank } from '../../shared/growthIds.ts'
import { BRANCH_RANK, boughtFrom, PASSIVE_LEVELS, RANK_LEVELS } from '../../shared/growthLimits.ts'
import type { SkillId } from '../../shared/ids.ts'
import { JOB_SKILLS, jobOfSkill } from '../../shared/jobs.ts'
import { Art } from '../art.tsx'
import { PASSIVE_GLYPHS, PointMark } from '../growthIcons.tsx'
import { HoldButton } from '../holdButton.tsx'
import { SKILL_GLYPHS } from '../icons.tsx'
import { JobEmblem, jobOf } from '../jobs.tsx'
import { opened } from '../openTabs.ts'
import { LockGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import type { TabProps } from '../tidyTypes.ts'
import { Card } from './card.tsx'
import { CarriedAt } from './carried.tsx'
import { PlainCell } from './cells.tsx'
import { dropClass, type Spot, useDrag } from './dragItem.ts'
import { FoeNear } from './foeNear.tsx'
import { CardHead } from './itemCard.tsx'
import { JobPane } from './jobPane.tsx'
import { useKept } from './kept.ts'
import {
  ALTAR_SKILLS,
  LEARNED_SKILLS,
  passiveValues,
  resetCost,
  skillNumbers,
} from './skillFacts.ts'
import { useKeys } from './useKeys.ts'

type Picked = SkillId | PassiveId
const SLOTS = [0, 1, 2, 3] as const satisfies SkillSlotIndex[]
/** 익힐 수 있는 레벨. 거저 얻는 것은 1이다 */
const fromOf = (id: Picked) => (isPassive(id) ? PASSIVE_FROM[id] : (boughtFrom(id) ?? 1))
const isPassive = (id: Picked): id is PassiveId => id.startsWith('passive.')

export function SkillsTab(props: TabProps) {
  const [changing, change] = useState(false)
  return changing ? (
    <JobPane {...props} onBack={() => change(false)} />
  ) : (
    <Shelves {...props} onChange={() => change(true)} />
  )
}

function Shelves(props: TabProps & { onChange(): void }) {
  const { run, player, labels, send } = props
  const { growth, level } = run
  const open = opened(run)
  const worn = SLOTS.map((slot) => player.skills[slot]?.id ?? null)
  const job = jobOf(run)
  const own = JOB_SKILLS[job]
  const [kept, choose] = useKept<Picked>(
    'skills.picked',
    worn.find((id) => id !== null) ?? run.skills[0] ?? 'skill.hammerRush',
  )
  // 직업을 바꾸기 전에 고른 고유 스킬은 이제 없다
  const keptJob = isPassive(kept) ? null : jobOfSkill(kept)
  const picked = keptJob && keptJob !== job ? own[0] : kept
  const dragging = useDrag(run, send)
  const slotCount = growth?.skillSlots ?? 3
  const owns = (id: SkillId) => run.skills.includes(id)
  const canRank = (id: Picked) => growth?.canRank.includes(id) ?? false
  const rankOf = (id: Picked): number =>
    isPassive(id) ? (growth?.passives[id] ?? 0) : owns(id) ? (growth?.ranks[id] ?? 1) : 0
  const wear = (slot: SkillSlotIndex) => {
    if (isPassive(picked) || !owns(picked) || slot >= slotCount || run.skillLock) return
    send({ type: 'equipSkill', slot, skill: picked })
  }
  useKeys({
    Digit1: () => wear(0),
    Digit2: () => wear(1),
    Digit3: () => wear(2),
    Digit4: () => wear(3),
  })
  const spent =
    Object.values(growth?.passives ?? {}).some((rank) => (rank ?? 0) > 0) ||
    run.skills.some((id) => boughtFrom(id) !== null || (growth?.ranks[id] ?? 1) > 1)
  const cost = resetCost(level)
  /** 이름과 그림을 보여 준다. 제단의 스킬만 얻기 전에 가린다 */
  const shows = (id: SkillId) => owns(id) || boughtFrom(id) !== null || jobOfSkill(id) === job

  const shelf = (id: Picked) => {
    const passive = isPassive(id)
    const known = passive || shows(id)
    const rank = rankOf(id)
    const from = fromOf(id)
    const spot: Spot | undefined = passive ? undefined : { in: 'skill', skill: id }
    const early = rank === 0 && level < from
    return (
      <div key={id} class="shelf-cell">
        <PlainCell
          name={known ? say(id) : say('skills.hidden')}
          class={rank === 0 ? 'vacant learnable' : ''}
          spot={spot}
          tip={known ? `growth ${id}` : 'say skills.hiddenHelp'}
          grab={rank > 0 && !passive}
          pressed={id === picked}
          onPick={() => choose(id)}
          onUse={() => (rank === 0 && canRank(id) ? rankUp(id) : undefined)}
        >
          {known ? (passive ? PASSIVE_GLYPHS[id]() : SKILL_GLYPHS[id]?.()) : say('skills.hidden')}
          {canRank(id) && <PointMark />}
          {!passive && rank >= BRANCH_RANK && !growth?.branches[id] && <i class="unchosen" />}
        </PlainCell>
        {early && known ? (
          <span class="dim">{say('skills.needLevel', from)}</span>
        ) : (
          <Ticks of={passive ? 3 : 5} at={rank} />
        )}
      </div>
    )
  }
  const rankUp = (id: Picked) =>
    send(isPassive(id) ? { type: 'rankPassive', passive: id } : { type: 'rankSkill', skill: id })

  return (
    <>
      <section class="pane worn-skills">
        <h3>
          <span>{say('skills.worn')}</span>
          <span>{say('skills.points', growth?.points.skill ?? 0)}</span>
        </h3>
        {SLOTS.map((slot) => {
          const id = worn[slot]
          const key = labels[`skill${slot}`]
          if (slot >= slotCount) {
            return (
              <div key={slot} class="worn-skill closed">
                <i class="cell vacant">
                  <LockGlyph />
                </i>
                <p class="dim">{say('skills.slotLocked')}</p>
              </div>
            )
          }
          const spot = { in: 'skillSlot', index: slot } as const
          return (
            <div key={slot} class="worn-skill">
              <PlainCell
                name={`${key} ${id ? say(id) : say('skills.slotEmpty')}`}
                class={id ? '' : 'vacant'}
                spot={spot}
                tip={id ? `growth ${id}` : undefined}
                pressed={false}
                drop={dropClass(dragging, spot, run)}
                onPick={() => {
                  if (id) choose(id)
                }}
              >
                {id && SKILL_GLYPHS[id]?.()}
              </PlainCell>
              <p>
                <b>
                  <kbd>{key}</kbd> {id ? say(id) : say('skills.slotEmpty')}
                </b>
                {id && <Ticks of={5} at={rankOf(id)} />}
              </p>
              {id && (
                <button
                  type="button"
                  class="plain"
                  aria-disabled={run.skillLock !== null}
                  onClick={() => send({ type: 'unequipSkill', slot })}
                >
                  {say('skills.unwear')}
                </button>
              )}
            </div>
          )
        })}
        {/* 잠긴 까닭은 여기에 적는다. 오른쪽에 두면 갈래의 글이 밀려 잘린다 */}
        <div class="acts">
          {run.skillLock && <FoeNear boss={run.skillLock === 'boss'} />}
          {growth?.atBell && open.bell && (
            <HoldButton
              class="wide"
              locked={!spent || run.scrap < cost || run.skillLock !== null}
              onHold={() => send({ type: 'resetSkills' })}
            >
              {cost > 0 ? say('points.reset', cost) : say('points.resetFree')}
            </HoldButton>
          )}
        </div>
      </section>

      <section class="pane shelf">
        <h4>{say('skills.own', say(job))}</h4>
        <div class="shelf-row own-row">
          {own.map(shelf)}
          <p class="own-job">
            <JobEmblem job={job} />
            <button type="button" class="open-jobs" onClick={props.onChange}>
              {say('job.change')}
            </button>
          </p>
        </div>
        <h4>{say('skills.altar')}</h4>
        <div class="shelf-row">{ALTAR_SKILLS.map(shelf)}</div>
        <h4>{say('skills.learned')}</h4>
        <div class="shelf-row">{LEARNED_SKILLS.map(shelf)}</div>
        <h4>{say('skills.passives')}</h4>
        <div class="shelf-row">{PASSIVE_IDS.map(shelf)}</div>
      </section>

      <section class="pane side skill-side">
        {isPassive(picked) ? (
          <PassiveCard id={picked} rank={rankOf(picked)} />
        ) : shows(picked) ? (
          <SkillCard {...props} id={picked} rank={rankOf(picked)} />
        ) : (
          <Card>
            <h3>{say('skills.hidden')}</h3>
            <p>{say('skills.hiddenHelp')}</p>
          </Card>
        )}
        <div class="acts">
          <RankButton
            id={picked}
            rank={rankOf(picked)}
            level={level}
            hidden={!isPassive(picked) && !shows(picked)}
            ready={canRank(picked)}
            onRank={() => rankUp(picked)}
          />
          {!isPassive(picked) &&
            owns(picked) &&
            SLOTS.filter((slot) => slot < slotCount).map((slot) => (
              <button
                type="button"
                key={slot}
                aria-disabled={run.skillLock !== null || worn[slot] === picked}
                onClick={() => worn[slot] !== picked && wear(slot)}
              >
                {say(
                  worn[slot] === picked ? 'skills.wornAt' : 'skills.wear',
                  labels[`skill${slot}`],
                )}
                <kbd>{slot + 1}</kbd>
              </button>
            ))}
        </div>
      </section>

      {dragging?.from.in === 'skill' && (
        <CarriedAt x={dragging.x} y={dragging.y}>
          {SKILL_GLYPHS[dragging.from.skill]?.()}
        </CarriedAt>
      )}
    </>
  )
}

/** 단계의 눈금. 찬 것이 지금까지 올린 단계다 */
const Ticks = ({ of, at }: { of: number; at: number }) => (
  <u class="ticks">
    {Array.from({ length: of }, (_, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: 똑같은 눈금이다
      <i key={i} class={i < at ? 'on' : undefined} />
    ))}
  </u>
)

function RankButton({
  id,
  rank,
  level,
  hidden,
  ready,
  onRank,
}: {
  id: Picked
  rank: number
  level: number
  hidden: boolean
  ready: boolean
  onRank(): void
}) {
  if (hidden) return null
  const levels: readonly number[] = isPassive(id) ? PASSIVE_LEVELS : RANK_LEVELS
  if (rank >= levels.length - 1) return <p class="dim">{say('skills.top')}</p>
  const first = fromOf(id)
  const need = rank === 0 ? first : Math.max(first, levels[rank + 1])
  return (
    <button
      type="button"
      class="wide"
      aria-disabled={!ready}
      onClick={() => {
        if (ready) onRank()
      }}
    >
      {level < need
        ? say('skills.needLevel', need)
        : rank === 0
          ? say('skills.learn')
          : say('skills.rank', rank + 1)}
    </button>
  )
}

export function PassiveCard({ id, rank }: { id: PassiveId; rank: number }) {
  return (
    <Card>
      <CardHead
        glyph={PASSIVE_GLYPHS[id]()}
        name={say(id)}
        kind={rank > 0 ? say('skills.kindPassive', rank) : say('skills.kindPassiveNew')}
      />
      <p>{say(`${id}.effect`, ...passiveValues(id, Math.max(rank, 1)))}</p>
      {rank > 0 && rank < 3 && (
        <section>
          <h4>{say('skills.next')}</h4>
          <p>{say(`${id}.effect`, ...passiveValues(id, rank + 1))}</p>
        </section>
      )}
    </Card>
  )
}

export function SkillCard({
  run,
  send,
  id,
  rank,
  brief = false,
}: TabProps & {
  id: SkillId
  rank: number
  /** 갈래를 고르는 자리를 뺀다 */
  brief?: boolean
}) {
  const { growth } = run
  const stat = (name: string) => growth?.sheet.find((line) => line.id === name)?.value ?? 0
  const sheet = {
    ...{ power: stat('sheet.power') || run.stats.power, skillPower: stat('sheet.skillPower') },
    cooldown: stat('sheet.cooldown'),
  }
  const at = Math.max(rank, 1) as SkillRank
  const now = skillNumbers(id, at, sheet)
  const next = rank > 0 && rank < 5 ? skillNumbers(id, (at + 1) as SkillRank, sheet) : null
  const branch = growth?.branches[id]
  const seconds = (value: number) => say('tidy.seconds', value)
  return (
    <Card>
      <CardHead
        glyph={SKILL_GLYPHS[id]?.()}
        name={say(id)}
        kind={
          rank > 0 ? say('skills.kind', rank, now.cooldown) : say('skills.kindNew', now.cooldown)
        }
      />
      <p>{say(`${id}.effect`)}</p>
      <p>
        <b class="told-key">{say('skills.heated')}</b> {say(`${id}.heated`)}
      </p>
      <dl class="numbers">
        {now.damage !== null && (
          <Change
            name="skills.damage"
            now={String(now.damage)}
            next={next && String(next.damage)}
          />
        )}
        {now.extend !== null && (
          <Change
            name="skills.extend"
            now={seconds(now.extend)}
            next={next && seconds(next.extend ?? 0)}
          />
        )}
        <Change
          name="skills.cooldown"
          now={seconds(now.cooldown)}
          next={next && seconds(next.cooldown)}
        />
      </dl>
      {brief && branch && (
        <p>
          <b class="told-key">{say(`branch.${id}.${branch}`)}</b>{' '}
          {say(`branch.${id}.${branch}.effect`)}
        </p>
      )}
      {brief && !branch && rank >= BRANCH_RANK && (
        <p class="told-key">{say('skills.branchReady')}</p>
      )}
      {!brief && (
        <section class="branches">
          <h4>{say('skills.branches')}</h4>
          <p class="dim">{say(rank < BRANCH_RANK ? 'skills.branchLater' : 'skills.branchNow')}</p>
          <div class="branch-row">
            {SKILL_BRANCHES.map((each) => (
              <button
                type="button"
                key={each}
                class={branch ? 'branch' : 'branch unset'}
                aria-pressed={branch === each}
                aria-disabled={rank < BRANCH_RANK || run.threatened}
                onClick={() => {
                  if (rank >= BRANCH_RANK && branch !== each) {
                    send({ type: 'chooseBranch', skill: id, branch: each })
                  }
                }}
              >
                <Art id={`branch.${id}.${each}`} />
                <b>{say(`branch.${id}.${each}`)}</b>
                <span>{joined(say(`branch.${id}.${each}.effect`))}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </Card>
  )
}

function Change({
  name,
  now,
  next,
}: {
  name: 'skills.damage' | 'skills.extend' | 'skills.cooldown'
  now: string
  next: string | null
}) {
  return (
    <div>
      <dt>{say(name)}</dt>
      <dd>{now}</dd>
      {next !== null && <dd class="next">→ {next}</dd>}
    </div>
  )
}

/** 좁은 칸에서 수와 단위가 다른 줄로 갈리지 않게 한다 */
const joined = (line: string) => line.replace(/(\d) m/g, '$1\u00a0m')
