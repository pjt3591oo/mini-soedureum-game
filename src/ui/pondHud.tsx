// 못골의 계기. HudLayer 곁에 놓는다. 화면 가운데와 발밑을 비우고 가장자리에만 둔다(04의 14.2절).
import type { EliteId, EnemyId } from '../shared/ids.ts'
import { Art } from './art.tsx'
import { BossGauge, PassageLine } from './bossHud.tsx'
import { itemName, lookOf } from './gear.ts'
import { RATTLE_GLYPHS, SKILL_GLYPHS } from './icons.tsx'
import type { ShownNotice } from './notices.ts'
import { type PondHud, readBlock, readOthers } from './pondBridge.ts'
import './pondHud.css'
import { DelvePanel, EventPanel } from './delve/fieldHud.tsx'
import type { GrowthHud } from './growthBridge.ts'
import { FoeStatus, PointsLeft } from './growthHud.tsx'
import { GOOD_GLYPHS } from './growthIcons.tsx'
import { JobEmblem } from './jobs.tsx'
import type { StreetNow } from './pondBridge.ts'
import { GearGlyph, LockGlyph, ScrapGlyph } from './pondIcons.tsx'
import { say, sayIfAny } from './pondStrings.ko.ts'
import { QuestLines } from './quests/questHud.tsx'
import { SetEmblem } from './sets.tsx'
import type { KeyLabels } from './text.tsx'
import { TierMark } from './tidy/tierMark.tsx'

interface LayerProps {
  hud: PondHud
}
interface KeyedProps extends LayerProps {
  labels: KeyLabels
}

/** 가장자리의 것 모두. `UseLine`, `BlockLine`, `LevelUpLine`은 HudLayer의 `.foot` 안에 놓는다 */
export function PondHudLayer({ hud, labels, growth }: KeyedProps & { growth: GrowthHud }) {
  return (
    <div class="hud pond-hud">
      <Lead hud={hud} labels={labels} />
      <Elite hud={hud} />
      <BossGauge hud={hud} />
      <Foe hud={hud} growth={growth} />
      <PassageLine hud={hud} />
      <SaveMark hud={hud} />
      <LevelGauge hud={hud} growth={growth} />
      <Notices hud={hud} labels={labels} />
    </div>
  )
}

/** 왼쪽 위. 굴 안에서는 굴의 진행이 할 일을 갈음하고, 사건은 할 일 아래에 붙는다 */
function Lead({ hud, labels }: KeyedProps) {
  const [delve, street] = [hud.delve.value, hud.street.value]
  const [event, over] = [hud.event.value, hud.eventOver.value]
  return (
    <div class="lead">
      {delve ? (
        <DelvePanel now={delve} way={hud.delveWay.value} pickKey={labels.quests} />
      ) : street ? (
        <StreetPanel now={street} way={hud.delveWay.value} />
      ) : (
        <Goal hud={hud} labels={labels} brief={event !== null || over !== null} />
      )}
      <EventPanel now={event} over={over} />
      <QuestLines
        now={hud.quests.value}
        labels={labels}
        brief={event !== null || over !== null || delve !== null}
      />
    </div>
  )
}

/** 가라앉은 거리에서 지금 할 일과 남은 것 */
function StreetPanel({ now, way }: { now: StreetNow; way: string }) {
  if (now.fighting) return null
  return (
    <div class="goals">
      <p class="goal-line plate">
        <b>{say('region.sunkenStreet')}</b>
        {say(`street.${now.task}`)}
        <Way packed={way} />
      </p>
      <p class="goal-other plate">
        {say('street.chests', now.chests, now.chestsAll)} ·{' '}
        {say('street.elites', now.elites, now.elitesAll)}
      </p>
    </div>
  )
}

/** 할 일 하나. 고를 지역이 있으면 그 아래에 다른 지역과 가는 쪽을 함께 보인다 */
function Goal({ hud, labels, brief }: KeyedProps & { brief: boolean }) {
  const goal = hud.goal.value
  // 도편수와 싸우는 동안에는 그의 계기만 남긴다
  if (goal === null || hud.boss.value !== null) return null
  const region = hud.goalRegion.value
  // 사건이 벌어지는 동안에는 한 줄만 둔다
  const others = brief ? [] : readOthers(hud.others.value)
  const suggested = hud.suggested.value
  return (
    <div class="goals">
      <p key={goal} class="goal-line plate">
        {region && <b>{say(region)}</b>}
        {say(`goal.${goal}`)}
        <GoalWay hud={hud} />
      </p>
      {others.map((each) => (
        <p key={each.region} class="goal-other plate">
          <b>{say(each.region)}</b>
          <Way packed={each.way} />
          {each.region === suggested && <span>{say('where.suggested')}</span>}
        </p>
      ))}
      {others.length > 0 && (
        <p class="goal-pick">
          <kbd>{labels.pause}</kbd>
          {say('where.pick')}
        </p>
      )}
    </div>
  )
}

/** 화살표만 자주 바뀌므로 따로 읽는다 */
const GoalWay = ({ hud }: LayerProps) => <Way packed={hud.goalWay.value} />

function Way({ packed }: { packed: string }) {
  if (packed === '') return null
  const [angle, far] = packed.split(':')
  return (
    <span class="goal-way">
      <i style={{ '--turn': `${angle}deg` }} />
      {say('hud.far', far)}
    </span>
  )
}

function Elite({ hud }: LayerProps) {
  const packed = hud.elite.value
  if (packed === '') return null
  const [mod, enemy, mod2] = packed.split('|') as [EliteId, EnemyId, EliteId?]
  return (
    <div class="elite">
      <p class="plate">
        {say(mod)} {mod2 && `${say(mod2)} `}
        {say(enemy)}
      </p>
      <div class="elite-bar cut">
        <i style={{ '--fill': hud.eliteHealth.value }} />
      </div>
    </div>
  )
}

const Foe = ({ hud, growth }: LayerProps & { growth: GrowthHud }) => (
  <FoeStatus
    hud={growth}
    under={hud.boss.value !== null ? 'boss' : hud.elite.value !== '' ? 'elite' : null}
  />
)

const SAVE_LINES = {
  saved: 'hud.saved',
  failed: 'hud.saveFailed',
  stopped: 'hud.saveStopped',
} as const

function SaveMark({ hud }: LayerProps) {
  const state = hud.save.value
  if (state === 'none') return null
  return (
    <p key={state} class="save-mark plate">
      {say(SAVE_LINES[state])}
    </p>
  )
}

function LevelGauge({ hud, growth }: LayerProps & { growth: GrowthHud }) {
  return (
    <div class="level-gauge">
      <span>
        {hud.mastery.value === null
          ? say('hud.level', hud.level.value)
          : say('hud.mastery', hud.mastery.value)}
      </span>
      <div class="xp">
        {/* 레벨이 오르면 새로 그려 거꾸로 줄어드는 움직임을 없앤다 */}
        <i key={hud.mastery.value ?? hud.level.value} style={{ '--fill': hud.xp01.value }} />
      </div>
      <PointsLeft hud={growth} />
      {hud.echo.value > 0 && (
        <span class="echo-tier">
          <Art id="echo.bell" />
          {say('hud.echo', hud.echo.value)}
        </span>
      )}
    </div>
  )
}

function Notices({ hud, labels }: KeyedProps) {
  const show = hud.lootFilter.value
  return (
    <div class="notices">
      {hud.notices.value.map((each) => (
        <p key={each.key} class="plate">
          <NoticeLine notice={each} />
        </p>
      ))}
      {show && (
        <p class={show === 'all' ? 'loot-now' : 'loot-now sifted'}>
          <kbd>{labels.lootFilter}</kbd>
          {say('loot.show')}
          <b>{say(`loot.${show}`)}</b>
        </p>
      )}
    </div>
  )
}

function NoticeLine({ notice }: { notice: ShownNotice }) {
  switch (notice.kind) {
    case 'item':
      return (
        <>
          <GearGlyph item={notice.item} />
          <span class={`tier-${lookOf(notice.item)} tier-name`}>{itemName(notice.item)}</span>
          <TierMark tier={lookOf(notice.item)} />
          {notice.better && <i class="better">▲ {say('loot.better')}</i>}
          {notice.first && <small>{say('loot.first')}</small>}
        </>
      )
    case 'set':
      return (
        <>
          <SetEmblem set={notice.id} />
          <span class="set-woke">
            <b class="tier-set tier-name">
              {say(notice.id)} {say(notice.pieces === 2 ? 'set.two' : 'set.four')}
            </b>{' '}
            {say(`${notice.id}.${notice.pieces}`)}
          </span>
        </>
      )
    case 'filter':
      return <>{say(`loot.${notice.show}.told`)}</>
    case 'scrap':
      return (
        <>
          <ScrapGlyph />
          {say('hud.scrap', notice.amount)}
        </>
      )
    case 'skill':
      return (
        <>
          {SKILL_GLYPHS[notice.id]?.()}
          {sayIfAny(notice.id)}
        </>
      )
    case 'rattle':
      return (
        <>
          {RATTLE_GLYPHS[notice.id]?.()}
          {sayIfAny(notice.id)}
        </>
      )
    case 'good':
      return (
        <>
          {GOOD_GLYPHS[notice.id]()}
          {say('hud.goodGained', say(notice.id), notice.amount)}
        </>
      )
    case 'gift':
      return (
        <>
          <Art id="event.siege" class="glyph" />
          {say('hud.gift')}
        </>
      )
    case 'job':
      return (
        <>
          <JobEmblem job={notice.id} />
          {say('job.changed', say(notice.id))}
        </>
      )
    case 'mastery':
      return (
        <>
          <Art id="echo.bell" class="glyph" />
          {notice.scrap > 0
            ? say('hud.masteryScrap', notice.rank, notice.scrap)
            : say('hud.masteryGained', notice.rank)}
        </>
      )
    case 'told':
      return (
        <>
          <Art id={notice.art} class="glyph" />
          {notice.text}
        </>
      )
    case 'tickets':
      return (
        <>
          <Art id="quest.ticket" class="glyph" />
          {say('hud.tickets', notice.amount)}
        </>
      )
    case 'points':
      return <>{say('points.unspent')}</>
    case 'bagFull':
      return <>{say('hud.bagFull')}</>
  }
}

/** F로 할 수 있는 일. 막혔으면 까닭을 적는다 */
export function UseLine({ hud, labels }: KeyedProps) {
  const use = hud.use.value
  if (use === null) return null
  const locked = hud.useLocked.value
  const npc = hud.useNpc.value
  if (locked) {
    return (
      <p class="prompt plate use-locked">
        <LockGlyph />
        {say(locked === 'foe' ? 'ui.locked' : 'ui.lockedSoon')}
      </p>
    )
  }
  return (
    <p class="prompt plate use-line">
      <kbd>{labels.use}</kbd>
      {npc && <b>{say('npc.full', say(`${npc}.trade`), say(npc))}</b>}
      {say(`use.${use}`)}
    </p>
  )
}

/** 가방이 막힌 동안 줍자마자 분해를 한 번에 켜라고 권한다 */
export function OfferLine({ hud, labels }: KeyedProps) {
  if (!hud.offerAuto.value) return null
  return (
    <p class="prompt plate use-line">
      <kbd>{labels.autoSalvage}</kbd>
      {say('loot.offer')}
    </p>
  )
}

/** 닫힌 문과 둑의 까닭. F로 할 일이 있으면 그것이 먼저다 */
export function BlockLine({ hud }: LayerProps) {
  const block = readBlock(hud.blocked.value)
  if (!block || hud.use.value !== null) return null
  return (
    <p key={block.id} class="block-line plate">
      <LockGlyph />
      {say(`block.${block.id}`, block.count)}
    </p>
  )
}

export function LevelUpLine({ hud, labels, growth }: KeyedProps & { growth: GrowthHud }) {
  const level = hud.levelUp.value
  if (level === 0) return null
  return (
    <p key={level} class="level-up plate">
      {say(hud.levelUpEngraving.value ? 'hud.levelUpEngraving' : 'hud.levelUp', level)}
      {growth.points.value > 0 && (
        <small>{say('hud.pointsHint', labels.tabAttributes, labels.tabSkills)}</small>
      )}
    </p>
  )
}
