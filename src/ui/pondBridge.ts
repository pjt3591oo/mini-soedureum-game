// 못골의 계기에 쓰는 시그널(06의 13.1절). bridge.ts와 나란히 두고 프레임마다 `publish`를 한 번 부른다.
import { batch, signal } from '@preact/signals'
import type { JourneyRegionId } from '../data/journey.ts'
import { LEVEL_MAX, XP_TO_NEXT } from '../data/levels.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { LootFilter } from '../shared/growth.ts'
import type { BossId, EliteId, EnemyId, NpcId, RegionId } from '../shared/ids.ts'
import { STREET_REGION } from '../shared/street.ts'
import type { BossView, SimView, StreetView, UseView } from '../sim/view.ts'
import { type BlockId, blockOf } from './blocked.ts'
import { type DelveNow, delveNow, delveSpot, straightWay } from './delve/delveNow.ts'
import { type EventNow, type EventOver, eventNow } from './delve/fieldHud.tsx'
import { type Aim, aimOf, type GoalId, goalWay, type PondProgress, wayTo } from './goals.ts'
import { regionAt } from './map/mapDraw.ts'
import { type StreetTask, streetSpot, streetTask } from './map/streetMap.tsx'
import { createNotices, type Notice, type ShownNotice } from './notices.ts'
import type { KeyTail } from './pondStrings.ko.ts'
import { type QuestNow, questNow } from './quests/questNow.ts'

/** F가 지금 하는 일 */
export type UseKind = KeyTail<'use'>
/** 고비를 넘길 때 위쪽에 잠깐 뜨는 두 줄. 놀이는 멈추지 않는다 */
export type PassageId = Exclude<KeyTail<'passage'>, `${string}.next`>

/** 막대가 찬 비율. 1% 단위로 내려, 다 차기 전에 가득으로 보이지 않는다 */
export function levelShare(level: number, xp: number): number {
  if (level >= LEVEL_MAX) return 1
  return Math.min(Math.floor((xp / XP_TO_NEXT[level - 1]) * 100) / 100, 1)
}

/** 이 안에 든 정예의 생명을 띄운다(m). 화면에 들어오는 거리다 */
const ELITE_REACH = 14

export interface EliteMark {
  mod: EliteId
  /** 되울림 4단계부터의 둘째 성질 */
  mod2?: EliteId
  enemy: EnemyId
  /** 0.5% 단위. 살아 있으면 0보다 크다 */
  health01: number
}

export function eliteOf({ player, enemies }: SimView): EliteMark | null {
  let found: EliteMark | null = null
  let nearest = ELITE_REACH
  for (const { alive, elite, elite2, id, health01, x, z } of enemies) {
    if (!alive || !elite || id.startsWith('boss.')) continue
    const far = Math.hypot(x - player.x, z - player.z)
    if (far > nearest) continue
    nearest = far
    found = {
      ...{ mod: elite, enemy: id as EnemyId, health01: Math.ceil(health01 * 200) / 200 },
      ...(elite2 && { mod2: elite2 }),
    }
  }
  return found
}

/** 보스의 계기(04의 14.2절 8·9번)에 쓰는 값. 비율은 잘게 나눈 단이라 매 프레임 바뀌지 않는다 */
const steps = (share: number, count: number) => Math.ceil(share * count) / count

/** 종의 혀의 2막이다. 생명 대신 종의 열기를 채운다 */
const isBellAct = ({ id, phase }: Pick<BossView, 'id' | 'phase'>) =>
  id === 'boss.bellTongue' && phase === 1

/** 둑이 걷히는 4초보다 길고, 마무리 화면이 열리기(8초) 전에 거둔다 */
const PASSAGE_SECONDS = 5
const EVENT_OVER_SECONDS = 5
/** 지역 이름이 떠 있는 시간. pondHud.css의 region-name과 같다 */
const ENTERED_SECONDS = 2.8

/** 달라졌을 때만 새것으로 바꾼다 */
const settle = <T>(now: { value: T }, next: T) => {
  if (JSON.stringify(now.value) !== JSON.stringify(next)) now.value = next
}

/** stopped: 다른 탭이 써서 이 탭은 더 저장하지 않는다 */
export type SaveOutcome = 'saved' | 'failed' | 'stopped'

const LEVEL_UP_SECONDS = 4
const SAVED_SECONDS = 2
const SAVE_FAILED_SECONDS = 8

export interface PondNow {
  level: number
  xp: number
  progress: PondProgress
  /** 지금 F로 할 수 있는 것. 담글 적이 있으면 담금이 먼저라 null을 준다 */
  use: UseKind | null
  /** 막힌 까닭. 쓸 수 있으면 null이다 */
  useLocked: UseView['locked']
}

/** 고를 수 있는 지역 하나. 화살표는 `goalWay`와 같은 모양이다 */
export interface OtherRegion {
  region: JourneyRegionId
  way: string
}

/**
 * 겨눈 지역을 아직 시작하지 않았으면 고를 수 있는 다른 지역도 함께 보인다. 시작한 뒤에는 한 줄만 둔다.
 * `지역|각도:거리`를 쉼표로 이은 글이라, 달라질 때만 다시 그린다
 */
function othersOf({ region: aimed, regions }: Aim, { player }: SimView): string {
  if (!aimed || regions.find(({ region }) => region === aimed)?.begun) return ''
  return regions
    .flatMap(({ region, state, next }) =>
      region !== aimed && state === 'open' && next ? [`${region}|${wayTo(next.at, player)}`] : [],
    )
    .join(',')
}
export const readOthers = (packed: string): OtherRegion[] =>
  packed === ''
    ? []
    : packed.split(',').map((each) => {
        const [region, way] = each.split('|')
        return { region: region as JourneyRegionId, way }
      })

export interface StreetNow {
  task: StreetTask
  fighting: boolean
  chests: number
  chestsAll: number
  elites: number
  elitesAll: number
}
const streetNow = (street: StreetView): StreetNow => ({
  ...{ task: streetTask(street), fighting: street.ringer === 'fight' },
  ...{ chests: street.chests.filter(Boolean).length, chestsAll: street.chests.length },
  ...{ elites: street.elites, elitesAll: street.elitesTotal },
})

export type BellowsStage = NonNullable<BossView['bellows']>['stage']

const sameRegions = (a: Aim['regions'], b: Aim['regions']) =>
  a.length === b.length &&
  a.every(({ region, state, next }, i) => {
    const other = b[i]
    return region === other.region && state === other.state && next === other.next
  })

/** `blocked`를 푼다 */
export function readBlock(packed: string): { id: BlockId; count: number } | null {
  if (packed === '') return null
  const [id, count] = packed.split(':')
  return { id: id as BlockId, count: Number(count) }
}

export function createPondBridge() {
  const hud = {
    level: signal(1),
    /** 울리는 되울림의 단계. 이야기면 0이다 */
    echo: signal(0),
    echoCleared: signal(false),
    /** 벼린 단. 아직 쌓지 않으면 null이다 */
    mastery: signal<number | null>(null),
    xp01: signal(0),
    use: signal<UseKind | null>(null),
    useLocked: signal<UseView['locked']>(null),
    /** F로 말을 걸 사람. 다른 것을 쓸 차례면 null이다 */
    useNpc: signal<NpcId | null>(null),
    goal: signal<GoalId | null>(null),
    /** `각도:거리`. 가까우면 빈 문자열이다 */
    goalWay: signal(''),
    /** 할 일이 있는 지역. 못골과 쐐기의 일이면 null이다 */
    goalRegion: signal<JourneyRegionId | null>(null),
    /** 함께 보일 다른 지역. `readOthers`로 푼다 */
    others: signal(''),
    suggested: signal<JourneyRegionId | null>(null),
    /** 못골을 지나지 않았으면 빈다 */
    regions: signal<Aim['regions']>([]),
    /** 바닥 장비를 거르는 등급. 거르지 않고 바닥도 비었으면 null이다 */
    lootFilter: signal<LootFilter | null>(null),
    /** 가방이 막혔고 줍자마자 분해가 꺼져 있다 */
    offerAuto: signal(false),
    /** 막힌 까닭 `까닭:수`. 막히지 않았으면 빈 문자열이다 */
    blocked: signal(''),
    /** `수식|적|둘째 수식`. 둘째는 있을 때만 붙는다. 정예가 없으면 빈 문자열이다 */
    elite: signal(''),
    eliteHealth: signal(1),
    /** 싸우는 도편수. 싸우지 않으면 null이다 */
    boss: signal<BossId | null>(null),
    bossHealth: signal(1),
    bossPlates: signal(0),
    bossPlatesMax: signal(0),
    /** 0부터 센 막 */
    bossPhase: signal(0),
    /** 종의 혀 2막의 종의 열기. 생명 막대 자리에 뜬다. 아니면 null이다 */
    bellHeat: signal<number | null>(null),
    /** 재바람이 차오른 비율. 없으면 0이다 */
    bossWind: signal(0),
    /** 주저앉은 시간이 남은 비율. 아니면 0이다 */
    bossGroggy: signal(0),
    /** 다시 덮인 판의 마지막 한 장이 버티는 동안 1에서 0으로 준다 */
    bossGuard: signal(0),
    /** 거듭 쓰러져 깎인 채 시작한 생명(%). 온전했으면 0이다 */
    bossScar: signal(0),
    /** 큰풀무의 바람 단계와 그 단계에서 흐른 비율. 다른 도편수면 null이다 */
    bellows: signal<BellowsStage | null>(null),
    bellows01: signal(0),
    /** 옛 종지기의 마당의 종. ready면 지금 치면 소리가 되돌아간다. 다른 보스면 null이다 */
    ringer: signal<'ready' | 'rest' | null>(null),
    /** 굴의 진행. 굴 밖이면 null이다 */
    delve: signal<DelveNow | null>(null),
    /** 굴이나 거리에서 갈 쪽 */
    delveWay: signal(''),
    /** 가라앉은 거리의 진행. 밖이면 null이다 */
    street: signal<StreetNow | null>(null),
    /** 맡은 의뢰와 부탁. 없으면 null이다 */
    quests: signal<QuestNow | null>(null),
    /** 벌어지는 들판의 사건과 방금 끝난 것 */
    event: signal<EventNow | null>(null),
    eventOver: signal<EventOver | null>(null),
    passage: signal<PassageId | null>(null),
    /** 그 줄의 `{0}`, `{1}`에 넣을 것 */
    passageValues: signal<readonly (string | number)[]>([]),
    /** 방금 처음 들어선 지역. 큰 이름이 잠깐 뜬다 */
    entered: signal<RegionId | null>(null),
    notices: signal<readonly ShownNotice[]>([]),
    /** 방금 오른 레벨. 알림이 없으면 0이다 */
    levelUp: signal(0),
    /** 그 레벨에 고를 문양이 있다 */
    levelUpEngraving: signal(false),
    save: signal<'none' | SaveOutcome>('none'),
  }
  const notices = createNotices()
  let picked: JourneyRegionId | null = null
  let now = 0
  let levelUpUntil = 0
  let saveUntil = 0
  let passageUntil = 0
  let eventUntil = 0
  let enteredUntil = 0
  /** 이 판을 연 뒤 들어서 본 지역 */
  const seen = new Set<RegionId>()

  return {
    hud,
    notify: (notice: Notice) => notices.add(notice),
    /** 한꺼번에 두 레벨이 올랐으면 마지막 것만 부른다 */
    levelUp(level: number, hasEngraving: boolean) {
      levelUpUntil = now + LEVEL_UP_SECONDS
      batch(() => {
        hud.levelUp.value = level
        hud.levelUpEngraving.value = hasEngraving
      })
    },
    pass(passage: PassageId, ...values: (string | number)[]) {
      passageUntil = now + PASSAGE_SECONDS
      batch(() => {
        hud.passage.value = passage
        hud.passageValues.value = values
      })
    },
    /** 갈 지역을 고른다. 끝내거나 다른 곳을 고를 때까지 그쪽을 가리킨다 */
    pick(region: JourneyRegionId) {
      picked = region
    },
    /** 끝난 사건의 짧은 결과 */
    eventEnded(over: EventOver) {
      eventUntil = now + EVENT_OVER_SECONDS
      hud.eventOver.value = over
    },
    saved(outcome: SaveOutcome) {
      saveUntil = now + (outcome === 'saved' ? SAVED_SECONDS : SAVE_FAILED_SECONDS)
      hud.save.value = outcome
    },
    publish(view: SimView, { level, xp, progress, use, useLocked }: PondNow) {
      now = view.time.tick / TICKS_PER_SEC
      const { boss = null } = view
      const elite = boss ? null : eliteOf(view)
      batch(() => {
        hud.level.value = level
        const mastery = view.run?.growth?.mastery ?? null
        hud.mastery.value = mastery && level >= LEVEL_MAX ? mastery.rank : null
        // 레벨이 다 올랐으면 같은 막대가 다음 단까지를 보인다
        hud.xp01.value =
          mastery && level >= LEVEL_MAX
            ? Math.floor(mastery.xp01 * 100) / 100
            : levelShare(level, xp)
        hud.echo.value = progress.echo?.tier ?? 0
        hud.echoCleared.value = progress.echo?.cleared ?? false
        hud.use.value = use
        hud.useLocked.value = useLocked
        hud.useNpc.value = (use === 'npc' && view.run?.use?.npc) || null
        const aim = aimOf(progress, view.player, picked, hud.suggested.value)
        hud.goal.value = aim.goal
        hud.goalRegion.value = aim.region
        hud.suggested.value = aim.suggested
        if (!sameRegions(hud.regions.value, aim.regions)) hud.regions.value = aim.regions
        // 파도를 버티거나 도편수와 싸우는 동안에는 갈 데가 없다
        const busy = Boolean(view.run?.altar || view.run?.delve || view.run?.street || boss)
        hud.goalWay.value = busy ? '' : goalWay(aim.goal, view)
        hud.others.value = busy ? '' : othersOf(aim, view)
        const grown = view.run?.growth
        const show = grown?.lootFilter ?? 'all'
        const isShown = grown && (show !== 'all' || view.drops.some(({ alive }) => alive))
        hud.lootFilter.value = isShown ? show : null
        hud.offerAuto.value = grown?.offerAuto ?? false
        const block = view.run?.delve || view.run?.street ? null : blockOf(view)
        hud.blocked.value = block ? `${block.id}:${block.count}` : ''
        if (boss && hud.boss.value === null) {
          // 2막부터 다시 하는 종의 혀는 생명이 없는 것이지 깎인 것이 아니다
          hud.bossScar.value = isBellAct(boss) ? 0 : Math.round((1 - boss.health01) * 100)
        }
        hud.boss.value = boss?.id ?? null
        hud.bellHeat.value = boss && isBellAct(boss) ? steps(boss.bellHeat01, 200) : null
        if (boss) {
          const bells = boss.ringer?.bells
          hud.ringer.value = !bells
            ? null
            : bells.some(({ ready01 }) => ready01 >= 1)
              ? 'ready'
              : 'rest'
          hud.bellows.value = boss.bellows?.stage ?? null
          hud.bellows01.value = steps(boss.bellows?.stage01 ?? 0, 60)
          hud.bossHealth.value = steps(boss.health01, 200)
          hud.bossPlates.value = boss.plates
          hud.bossPlatesMax.value = boss.platesMax
          hud.bossPhase.value = boss.phase
          hud.bossWind.value = steps(boss.wind01, 30)
          hud.bossGroggy.value = steps(boss.groggy01, 60)
          hud.bossGuard.value = steps(boss.guard01, 60)
        }
        const delve = view.run?.delve ?? null
        settle(hud.delve, delve && delveNow(delve))
        const street = view.run?.street ?? null
        settle(hud.street, street && streetNow(street))
        const at = delve ? delveSpot(delve, view.player) : street && streetSpot(street)
        hud.delveWay.value = straightWay(at, view.player)
        settle(hud.quests, questNow(view))
        const event = eventNow(view)
        settle(hud.event, event)
        if (now >= eventUntil || event) hud.eventOver.value = null
        if (now >= passageUntil) hud.passage.value = null
        if (now >= enteredUntil) hud.entered.value = null
        // 도편수의 계기나 고비의 줄이 떠 있으면 그것이 걷힌 뒤에 알린다
        if (view.run && !delve && !boss && hud.passage.value === null) {
          const region = street ? STREET_REGION : regionAt(view.player)
          if (region && !seen.has(region)) {
            seen.add(region)
            hud.entered.value = region
            enteredUntil = now + ENTERED_SECONDS
          }
        }
        hud.elite.value = elite
          ? `${elite.mod}|${elite.enemy}${elite.mod2 ? `|${elite.mod2}` : ''}`
          : ''
        if (elite) hud.eliteHealth.value = elite.health01
        hud.notices.value = notices.update(now)
        if (now >= levelUpUntil) hud.levelUp.value = 0
        if (now >= saveUntil) hud.save.value = 'none'
      })
    },
  }
}
export type PondBridge = ReturnType<typeof createPondBridge>
export type PondHud = PondBridge['hud']
