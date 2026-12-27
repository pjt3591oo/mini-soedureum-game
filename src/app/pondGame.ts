// 못골의 회차를 화면과 저장에 잇는다. sim의 사건을 보고 화면을 열고, 알리고, 저장한다.
import { type ReadonlySignal, signal } from '@preact/signals'
import { FOREMAN, isSideBoss } from '../data/bosses.ts'
import { FIRST_RACK } from '../data/chimes.ts'
import { GOALS } from '../data/goals.ts'
import { JOURNEY } from '../data/journey.ts'
import { pieceOf } from '../data/sets.ts'
import { DEFAULT_BINDINGS, FIXED_PAUSE } from '../input/bindings.ts'
import type { RenderView } from '../render/types.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { BossId, ForemanId, NpcId, PoiId } from '../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../shared/jobs.ts'
import type { MenuCommand, SimEvent, Vec2 } from '../shared/types.ts'
import { POND_END } from '../sim/pond/use.ts'
import { HINT_IDS } from '../sim/save/catalog.ts'
import type { SaveData } from '../sim/save/schema.ts'
import type { RunView } from '../sim/view.ts'
import { clock, delveSpot, endName } from '../ui/delve/delveNow.ts'
import { eventOver } from '../ui/delve/fieldHud.tsx'
import type { Screen } from '../ui/gameUi.tsx'
import type { GearItem } from '../ui/gear.ts'
import { type GoalId, goalSpot } from '../ui/goals.ts'
import { createGrowthBridge } from '../ui/growthBridge.ts'
import { jobNow, jobOf } from '../ui/jobs.tsx'
import { streetSpot } from '../ui/map/streetMap.tsx'
import { createPondBridge } from '../ui/pondBridge.ts'
import type { PondSummary } from '../ui/pondResult.ts'
import { say } from '../ui/pondStrings.ko.ts'
import type { PondUi, SaveNote } from '../ui/pondUi.tsx'
import { titleOf } from '../ui/quests/questText.ts'
import { wornSets } from '../ui/sets.tsx'
import { featName } from '../ui/tidy/featsTab.tsx'
import type { TidyTab } from '../ui/tidyTypes.ts'
import { createAutosave, type OpenedSave } from './autosave.ts'
import { endingPlan, recordEnding, ritualPlan } from './endingFlow.ts'
import { loadRunNotes, orderOf, saveRunNotes } from './runNotes.ts'
import type { Stage } from './session.ts'
import type { Store } from './storage.ts'
import { createTidy } from './tidy.ts'

/** 둑이 다 걷히고(4초) 백열이 식어 주위가 밝아진 것이 보인 뒤에 마무리 화면을 연다. 8초 */
const CLEAR_TICKS = 480
/** 빠른 이동을 정하면 이만큼에 걸쳐 덮은 뒤에 옮긴다(20틱). 멈춘 화면이라 벽시계로 잰다. `.cover.closing`의 시간과 같다 */
const DEPART_MS = 333
/** 옮긴 뒤에 덮어 두는 틱. 새 자리의 첫 그림이 준비되면 30틱에 걸쳐 걷힌다(`.cover.lift`) */
const ARRIVE_TICKS = 2
/** 그을음이 걷히는 것(4초)을 본 뒤에 도면으로 물러난다. 적이 가까우면 이만큼까지 기다리고, 넘으면 그만둔다 */
const RITUAL_TICKS = { from: 260, until: 3600 }
/** 굴 밖의 땅이 보인 뒤에 결과를 연다. 0.5초 */
const DELVE_RESULT_TICKS = 30
/** 층을 깬 뒤 떨어진 것이 보이고 나서 덕을 고른다. 1.2초 */
const PICK_TICKS = 72
/** 종의 혀가 무너지고 떨어진 것이 보인 뒤에 되울림의 결과를 연다. 5초 */
const ECHO_RESULT_TICKS = 300
/** 마무리 화면을 보기 전에 닫은 회차를 이으면 땅이 보인 뒤에 연다 */
const LATE_CLEAR_TICKS = 120

/** 저장된 안내에 이번에 안 것을 더한다. 저장이 모르는 이름은 넣지 않는다 */
export const withHints = (save: SaveData, known: readonly string[]): SaveData => ({
  ...save,
  tutorial: {
    ...save.tutorial,
    seen: HINT_IDS.filter((id) => save.tutorial.seen.includes(id) || known.includes(id)),
  },
})

const regionOf = (boss: ForemanId) => JOURNEY.find((each) => each.boss === boss)?.region

/** 지금 쓰러진 싸움까지 세었을 때, 다음 싸움에서 깎인 채 시작할 생명(%). 규칙은 sim의 `scarOf`와 같다 */
export function nextScar(save: Pick<SaveData, 'yardFalls' | 'otherFalls'>, boss: BossId) {
  // 되울림의 새 보스와 옛 종지기는 쓰러진 수를 세지 않는다
  if (isSideBoss(boss)) return 0
  const falls =
    (boss === 'boss.charMother'
      ? save.yardFalls
      : save.otherFalls?.[boss as 'boss.greatBellows']) ?? 0
  const { after, step, most } = FOREMAN.scar
  return Math.round(Math.min(Math.max(falls + 1 - after + 1, 0) * step, most) * 100)
}

/** 이번 프레임에 처음 만난 적. 나를 알아챈 것만 센다 */
export function meet({ enemies, boss }: RenderView, met: readonly string[]): string[] {
  const fresh = new Set<string>()
  for (const { alive, aware, id } of enemies) if (alive && aware && !met.includes(id)) fresh.add(id)
  if (boss && !met.includes(boss.id)) fresh.add(boss.id)
  return [...fresh]
}

export interface PondGameParts {
  stage: Stage
  run: RunView
  /** null이면 저장하지 않는 시험 장면이다 */
  opened: OpenedSave | null
  /** 있던 저장을 잇지 않는다 */
  isNew: boolean
  screen: ReadonlySignal<Screen>
  show(next: Screen): void
  knownHints(): readonly string[]
  /** 저장 곁에 적는 것의 자리. 저장하지 않는 회차에서는 쓰지 않는다 */
  notes: Store
  /** 가방을 열어 보았다 */
  onBagOpened(): void
  /** 지도를 열어 보았다 */
  onMapOpened?(): void
  /** 스킬을 바꿔 들었다 */
  onSkillWorn(): void
  /** 지금의 키 배정. 정비 화면의 단축키가 따른다 */
  codes?(): Readonly<Record<string, string>>
  onNew(job: JobId): void
  onPractice(): void
  /** 엔딩 뒤에 저장된 데서 다시 연다 */
  onAgain?(): void
  /** 엔딩 뒤에 저장된 데서 다시 열고 되울림 1단계를 울린다 */
  onEcho?(): void
}

export interface PondGame {
  ui: PondUi
  /** 저장하는 회차다 */
  readonly saving: boolean
  present(view: RenderView, events: readonly SimEvent[]): void
  /** 정비 화면을 연다. null은 마지막에 본 탭이다 */
  openTidy(tab: TidyTab | null): void
  /** 맡은 일을 연다. 바닥 없는 거푸집에서 덕을 고를 때면 그것을 연다 */
  openQuests(): void
  /** 덮개로 가려 자리를 옮기는 중이다 */
  readonly covering: boolean
  /** 덮개를 바로 덮고, 되살아나 새 땅이 준비되면 걷는다 */
  coverRevival(): void
  /** 지금 할 일의 자리. 작은 지도가 찍는다 */
  goalAt(): Readonly<Vec2> | null
  updateCover(waiting: boolean, events: readonly SimEvent[]): void
}

export function createPondGame(parts: PondGameParts): PondGame {
  const { stage, run, opened, isNew, screen, show } = parts
  const { exportSave } = stage
  jobNow.value = jobOf(run)
  const bridge = createPondBridge()
  const slot = opened?.slot
  let autosave =
    slot && exportSave
      ? createAutosave(slot, () => withHints(exportSave(), parts.knownHints()), { isNew })
      : null
  /** 이 회차가 마지막으로 저장된 때의 플레이 시간 */
  let savedAt: number | null = opened?.save && !isNew ? run.playTicks : null
  /** 마지막 저장이 실패했다 */
  let failed = false
  /** 다른 탭이나 새 판이 칸을 써서 이 탭은 더 저장하지 않는다 */
  let stopped = false
  const keepsNotes = autosave !== null
  let notes = loadRunNotes(isNew || !keepsNotes ? NO_NOTES : parts.notes, run.runSeed)
  const keep = (next: Partial<typeof notes>) => {
    notes = { ...notes, ...next }
    if (keepsNotes) saveRunNotes(parts.notes, run.runSeed, notes)
  }
  let clearAt: number | null =
    keepsNotes && run.wedgesDriven === 3 && !notes.cleared && !run.echo
      ? stage.sim.view.time.tick + LATE_CLEAR_TICKS
      : null
  let reviving = false
  /** 빠른 이동으로 옮겨 와 덮개를 걷을 틱 */
  let arriveAt: number | null = null
  /** 이어 하는 회차에 남은 점수가 있으면 한 번 알린다. 옛 저장은 점수를 나눈 적이 없다 */
  const isResumed = Boolean(opened?.save) && !isNew
  let toldPoints = false
  /** 도편수와 싸우다 쓰러져 있다 */
  let wasDown = false
  /** 방금 박은 쐐기의 순번과 박은 틱. 도면으로 물러날 때를 기다린다 */
  let ritual: { index: number; tick: number } | null = null

  const offer = signal(run.rackOffer)
  /** 고르는 시렁 */
  let rack: PoiId = FIRST_RACK
  const plate = signal<PoiId | null>(null)
  const npc = signal<NpcId | null>(null)
  const gift = signal<PondUi['gift']['value']>([])
  const fallen = signal<PondUi['fallen']['value']>({
    ...{ bell: null, boss: null, second: false, scar: 0, head: 'head.pick', delve: false },
  })
  const summary = signal<PondSummary | null>(null)
  const ending = signal<PondUi['ending']['value']>(null)
  const drawing = signal<PondUi['drawing']['value']>(null)
  const result = signal<PondUi['result']['value']>(null)
  const echoResult = signal<PondUi['echoResult']['value']>(null)
  const delveOffer = signal<PondUi['delveOffer']['value']>(null)
  const delveRefused = signal<string | null>(null)
  const delveResult = signal<PondUi['delveResult']['value']>(null)
  /** 굴에서 나와 결과를 열 틱 */
  let delveAt: number | null = null
  /** 층을 깨고 덕을 고르는 화면을 열 층과 틱 */
  let pickAt: { floor: number; tick: number } | null = null
  /** 방금 마친 되울림과 결과를 열 틱 */
  let echoDone: { at: number; tier: number; opened: number | null } | null = null
  /** 엔딩을 보았지만 아직 되울림을 모른다. 이어 하면 한 번 알린다 */
  let toldEcho = false
  const saveNote = signal<SaveNote>('never')
  const cover = signal<PondUi['cover']['value']>('off')

  const command = (menu: MenuCommand) => {
    stage.sim.applyPaused([menu])
    // 멈춘 화면에서 직업을 바꾸면 무기의 이름과 그림이 바로 따라야 한다
    jobNow.value = jobOf(run)
    wornSets.value = run.growth?.sets ?? []
  }
  const codes = parts.codes ?? (() => DEFAULT_BINDINGS)
  const growth = createGrowthBridge()
  const goalAt = () => {
    // 굴의 좌표는 골짜기와 겹친다. 안에서는 다음 문이나 상자가 갈 데다
    if (run.delve) return delveSpot(run.delve, stage.sim.view.player)
    if (run.street) return streetSpot(run.street)
    const goal = bridge.hud.goal.value
    return goal && goalSpot(goal, run.wedgesDriven)
  }
  const tidy = createTidy({
    ...{ view: stage.sim.view, run, apply: command, onSkillWorn: parts.onSkillWorn },
    codes,
    goal() {
      const at = run.delve || run.street ? null : goalAt()
      return at ? { at, text: say(`goal.${bridge.hud.goal.value as GoalId}`) } : null
    },
    // 이 칸이 생기기 전에 식힌 도편수도 안다
    met: () => [
      ...notes.foes,
      ...JOURNEY.filter(({ steps }) => run.done.includes(steps[steps.length - 1].poi)).map(
        ({ boss }) => boss,
      ),
      ...(run.echo ? ['boss.bellTongue'] : []),
    ],
    onSeen: (tab) => {
      if (tab === 'map') parts.onMapOpened?.()
    },
    // 덮는 동안 화면을 닫으면 그만둔다
    travel: (go) => depart('inventory', go),
  })
  /** 다 덮은 뒤에 옮긴다. 그사이 화면을 닫았거나 거절되면 다시 걷는다 */
  const depart = (from: Screen, go: () => boolean) => {
    if (cover.value === 'closing') return
    cover.value = 'closing'
    setTimeout(() => {
      if (cover.value !== 'closing') return
      if (screen.value === from && go()) {
        coverArrival()
        show('none')
      } else cover.value = 'lift'
    }, DEPART_MS)
  }
  const coverArrival = () => {
    cover.value = 'now'
    arriveAt = stage.sim.view.time.tick + ARRIVE_TICKS
  }
  const noteOf = (): SaveNote => {
    if (stopped) return 'stopped'
    if (!autosave) return 'off'
    if (failed) return 'failed'
    return savedAt === null ? 'never' : Math.floor((run.playTicks - savedAt) / TICKS_PER_SEC)
  }

  const tell = (art: string, text: string) => bridge.notify({ kind: 'told', art, text })
  const announce = (event: SimEvent, events: readonly SimEvent[]) => {
    switch (event.type) {
      case 'lootTaken':
        bridge.notify({
          ...{ kind: 'item', item: event.item },
          ...(event.better && { better: true }),
          ...(isFirst(event.item, events) && { first: true }),
        })
        break
      case 'setCompleted':
        bridge.notify({ kind: 'set', id: event.set, pieces: event.pieces })
        break
      case 'lootFilterSet':
        bridge.notify({ kind: 'filter', show: event.show })
        break
      case 'scrapGained':
        bridge.notify({ kind: 'scrap', amount: event.amount })
        break
      case 'skillGained':
        bridge.notify({ kind: 'skill', id: event.id })
        break
      case 'rattleGained':
        bridge.notify({ kind: 'rattle', id: event.id })
        break
      case 'goodGained':
        bridge.notify({ kind: 'good', id: event.good, amount: event.amount })
        break
      case 'jobChanged':
        bridge.notify({ kind: 'job', id: event.job })
        break
      case 'bagFull':
        bridge.notify({ kind: 'bagFull' })
        break
      case 'levelUp':
        bridge.levelUp(event.level, run.growth?.nextEngraving?.level === event.level)
        break
      case 'masteryGained':
        bridge.notify({ kind: 'mastery', rank: event.rank, scrap: event.point ? 0 : event.scrap })
        break
      case 'echoStarted':
        bridge.pass('echo', event.tier)
        break
      case 'bossSlain': {
        const { echo } = run
        // 굴의 끝 보스는 굴이 따로 알린다
        if (run.delve) break
        if (isSideBoss(event.boss)) {
          bridge.pass(echo?.tier ? 'echoDeep' : 'sideBoss', say(event.boss))
          break
        }
        if (!echo || echo.tier === 0 || event.boss === 'boss.bellTongue') break
        if (echo.tongueOpen) bridge.pass('echoTongue', say(event.boss))
        else {
          const left = JOURNEY.filter(({ boss }) => !echo.beaten.includes(boss)).length
          bridge.pass('echoBeaten', say(event.boss), left)
        }
        break
      }
      case 'giftTaken':
        bridge.notify({ kind: 'gift' })
        break
      case 'delveEntered':
        // 바닥 없는 거푸집은 층마다 `floorEntered`가 알린다
        if (!run.delve?.endless) bridge.pass('delve')
        break
      case 'floorEntered':
        bridge.pass(event.boss ? 'bossFloor' : 'floor', event.floor)
        break
      case 'floorCleared':
        bridge.pass('floorCleared', event.floor)
        pickAt = { floor: event.floor, tick: stage.sim.view.time.tick + PICK_TICKS }
        break
      case 'streetOpened':
        bridge.pass('streetOpen')
        break
      case 'streetEntered':
        if (event.first) bridge.pass('street')
        break
      case 'questTaken':
        tell('quest.board', say('hud.questTaken'))
        break
      case 'questReady': {
        const cell = run.quests?.cells.find(({ no }) => no === event.no)
        if (cell) bridge.pass('questReady', titleOf(cell))
        break
      }
      case 'favorReady': {
        const favor = run.quests?.favors.find(({ npc }) => npc === event.npc)
        if (favor) bridge.pass('favorReady', titleOf(favor), say(event.npc))
        break
      }
      case 'bountyStood':
        bridge.pass('bounty', say(event.bounty))
        break
      case 'ticketsGained':
        bridge.notify({ kind: 'tickets', amount: event.count })
        break
      case 'helpGained':
        tell(
          `favor.${event.npc.slice('npc.'.length)}`,
          say('hud.help', say(event.npc), say(`help.${event.npc}`)),
        )
        break
      case 'goalDone': {
        const { goal, step, last, title, glow } = event
        const name = say('hud.goal', featName(goal))
        tell(`goal.${GOALS[goal].group}`, last ? name : `${name} ${say('hud.goalStep', step)}`)
        if (title) tell('goal.title', say('hud.goalTitle', say(title)))
        if (glow) tell(glow, say('hud.goalGlow', say(glow)))
        break
      }
      case 'goalsFilled':
        if (event.count > 0) tell('goal.record', say('hud.goalsFilled', event.count))
        break
      case 'recordSet': {
        const isTime = event.record === 'echo' || event.record === 'delve'
        const value = isTime ? clock(event.value / TICKS_PER_SEC) : event.value
        tell('goal.record', say(`hud.record.${event.record}`, value))
        break
      }
      case 'delveRoomStarted':
        // 보스면 그의 계기가 같은 자리에서 이름을 알린다
        if (event.last && run.delve?.end === 'elites') {
          bridge.pass('delveLast', say(endName('elites')))
        }
        break
      case 'delveWon':
        if (!run.delve?.endless) bridge.pass(event.fast ? 'delveFast' : 'delveWon')
        break
      case 'pondFinished':
        bridge.pass('pond')
        break
      case 'wedgeTaken':
        bridge.pass('taken', say(event.boss as ForemanId))
        break
      case 'regionFinished': {
        keep({ order: [...notes.order.filter((id) => id !== event.boss), event.boss] })
        if (event.index === 2) bridge.pass('last')
        else bridge.pass('driven', say(regionOf(event.boss) ?? event.boss), 2 - event.index)
        break
      }
    }
  }

  const openDelve = () => {
    delveOffer.value = run.delveOffer ?? null
    delveRefused.value = null
    if (delveOffer.value) show('delve')
  }

  const openQuests = () => {
    if (run.delve?.endless?.offer) {
      pickAt = null
      tidy.refresh()
      show('blessing')
    } else if (!run.delve) {
      tidy.refresh()
      show('quests')
    }
  }
  const openTidy = (tab: TidyTab | null) => {
    tidy.open(tab)
    parts.onBagOpened()
    show('inventory')
  }

  return {
    get saving() {
      return autosave !== null
    },
    present(view, events) {
      for (const [i, event] of events.entries()) {
        // 줍자마자 분해한 장비는 이름을 부르지 않는다. 뒤따르는 쇳조각의 줄에 더해진다
        const isMelted = event.type === 'lootTaken' && events[i + 1]?.type === 'scrapGained'
        if (!isMelted) announce(event, events)
        if (event.type === 'rackOpened' && run.rackOffer.length > 0 && screen.value === 'none') {
          offer.value = run.rackOffer
          rack = event.rack
          show('choice')
        } else if (event.type === 'plateRead' && screen.value === 'none') {
          plate.value = event.plate
          show('plate')
        } else if (event.type === 'npcMet' && screen.value === 'none') {
          npc.value = event.npc
          gift.value = giftIn(events)
          tidy.refresh()
          show('npc')
        } else if (event.type === 'delveOpened' && run.delveOffer && screen.value === 'none') {
          openDelve()
        } else if (event.type === 'boardOpened' && screen.value === 'none') {
          openQuests()
        } else if (event.type === 'streetEntered' || event.type === 'streetLeft') {
          coverArrival()
          if (screen.value === 'inventory') show('none')
        } else if (event.type === 'delveLeft') {
          pickAt = null
          delveResult.value = event.result
          delveAt = view.time.tick + DELVE_RESULT_TICKS
          // 쓰러져 나왔으면 되살아나는 덮개가 이미 덮고 있다
          if (event.result.outcome !== 'fell') coverArrival()
          if (screen.value === 'inventory') show('none')
        } else if (event.type === 'commandRejected' && screen.value === 'delve') {
          delveRefused.value = say(`reject.${event.reason}`)
        } else if (event.type === 'echoStarted') {
          // 단계를 여는 순간을 보게 정비 화면을 닫는다
          echoDone = null
          if (screen.value === 'inventory') show('none')
        } else if (event.type === 'echoCleared') {
          const { tier, opened } = event
          echoDone = { at: view.time.tick + ECHO_RESULT_TICKS, tier, opened }
        } else if (event.type === 'regionFinished') {
          ritual = { index: event.index, tick: view.time.tick }
        } else if (event.type === 'allWedgesDriven') clearAt = view.time.tick + CLEAR_TICKS
        // 끝낸 뒤에는 쐐기문 종에서 언제든 다시 본다
        else if (
          event.type === 'bellServiceOpened' &&
          event.bell === POND_END &&
          run.wedgesDriven === 3
        ) {
          clearAt ??= view.time.tick
        }
      }
      const over = eventOver(events)
      if (over) bridge.eventEnded(over)
      const saved = autosave?.consume(events)
      if (saved === 'saved') {
        // 브라우저가 저장 공간을 비울 때 이 저장을 남겨 달라고 한 번 부탁한다. 거절돼도 그대로 한다
        if (savedAt === null) navigator.storage?.persist?.().catch(() => {})
        savedAt = run.playTicks
      }
      if (saved) failed = saved === 'failed'
      if (saved === 'stopped') {
        autosave = null
        stopped = true
      }
      if (saved) bridge.saved(saved)

      ending.value = view.ending?.step ?? null
      if (events.some((event) => event.type === 'endingStep' && event.step === 'done')) {
        const { bells = 0, best = 0 } = view.ending ?? {}
        const none = stopped ? 'stopped' : 'off'
        const record = autosave && slot ? recordEnding(slot, run.runSeed, bells) : none
        drawing.value = endingPlan(run, view)
        result.value = { bells, best, record, playTicks: run.playTicks }
        show('ending')
      }
      if (ritual !== null && view.time.tick >= ritual.tick + RITUAL_TICKS.from) {
        const isCalm = run.safe && !view.boss && view.player.motion !== 'dead'
        if (isCalm && screen.value === 'none') {
          drawing.value = ritualPlan(run, view, ritual.index)
          ritual = null
          show('ritual')
        } else if (view.time.tick > ritual.tick + RITUAL_TICKS.until) ritual = null
      }

      // 의식의 도면이 남았으면 그 뒤다. 떼에 쫓기면 도면이 늦어진다
      const isClearDue = clearAt !== null && ritual === null && view.time.tick >= clearAt
      if (isClearDue && view.player.motion !== 'dead') {
        if (screen.value === 'none') {
          clearAt = null
          const { playTicks, kills, level, bells, itemsTaken, scrap, skills, rattles } = run
          const beaten = JOURNEY.filter(({ steps }) =>
            run.done.includes(steps[steps.length - 1].poi),
          )
          summary.value = {
            ...{ playTicks, kills, level, scrap, skills, rattles },
            ...{ bells: bells.length, items: itemsTaken },
            ...orderOf(
              notes.order,
              beaten.map(({ boss }) => boss),
            ),
          }
          keep({ cleared: true })
          show('clear')
        }
      }
      const isEchoDue = echoDone !== null && view.time.tick >= echoDone.at
      if (isEchoDue && screen.value === 'none' && view.player.motion !== 'dead' && run.echo) {
        const { tier, opened } = echoDone as NonNullable<typeof echoDone>
        const { open, most, ticks, kills, named, lock } = run.echo
        echoDone = null
        echoResult.value = {
          ...{ tier, opened, open, most, ticks, kills, named: [...named], job: jobOf(run) },
          rank: run.growth?.mastery?.rank ?? null,
          next: lock === null && tier < open ? tier + 1 : null,
        }
        show('echoClear')
      }
      const isDelveDue = delveAt !== null && view.time.tick >= delveAt
      if (isDelveDue && screen.value === 'none' && view.player.motion !== 'dead') {
        delveAt = null
        show('delveResult')
      }
      // 층을 깼으면 떨어진 것이 보인 뒤에 덕을 고르게 한다. 상자가 남았으면 연 뒤다
      if (pickAt !== null && view.time.tick >= pickAt.tick) {
        const { delve } = run
        if (delve?.endless?.floor !== pickAt.floor || !delve.endless.offer) pickAt = null
        else if (delve.chests.some(({ open }) => !open)) pickAt.tick = view.time.tick + PICK_TICKS
        else if (screen.value === 'none' && view.player.motion !== 'dead') openQuests()
      }
      if (['inventory', 'npc', 'quests'].includes(screen.value)) tidy.present(events)
      if (screen.value !== 'none') saveNote.value = noteOf()
      const { lastTouched: bell } = run
      const { head, motion } = view.player
      const boss = view.boss?.id ?? null
      const second = boss === 'boss.bellTongue' && view.boss?.phase === 1
      const last = fallen.value
      const isDown = motion === 'dead' && boss !== null
      const delve = Boolean(run.delve)
      const isSame =
        last.boss === boss && last.second === second && last.delve === delve && isDown === wasDown
      if (last.bell !== bell || last.head !== head || !isSame) {
        // 종의 혀의 2막에는 깎일 생명이 없다
        const scar = isDown && !second && !delve && exportSave ? nextScar(exportSave(), boss) : 0
        fallen.value = { bell, boss, second, scar, head, delve }
      }
      wasDown = isDown
      const use = run.use?.kind ?? null
      const recorded = use === 'bellService' && run.use?.poi === POND_END && run.wedgesDriven === 3
      bridge.publish(view, {
        ...{ level: run.level, xp: run.xp, progress: run },
        ...{ use: recorded ? 'bellRecord' : use, useLocked: run.use?.locked ?? null },
      })
      wornSets.value = run.growth?.sets ?? []
      growth.publish(view, events)
      if (!toldEcho && screen.value === 'none') {
        toldEcho = true
        if (isResumed && run.echo?.tier === 0) bridge.pass('echoOpen')
      }
      if (!toldPoints && screen.value === 'none') {
        toldPoints = true
        if (isResumed && (run.growth?.points.attribute ?? 0) > 0) bridge.notify({ kind: 'points' })
      }
      const fresh = meet(view, notes.foes)
      if (fresh.length > 0) keep({ foes: [...notes.foes, ...fresh] })
      const known = parts.knownHints().filter((id) => !HINT_IDS.includes(id))
      if (known.some((id) => !notes.hints.includes(id))) {
        keep({ hints: [...new Set([...notes.hints, ...known])] })
      }
    },
    openTidy,
    openQuests,
    goalAt,
    get covering() {
      return cover.value !== 'off' && cover.value !== 'lift'
    },
    coverRevival() {
      reviving = true
      cover.value = 'now'
    },
    updateCover(waiting, events) {
      // 돌아가는 끈은 싸우는 화면에서 바로 옮긴다. 미리 덮을 새가 없어 덮은 채로 도착한다
      if (events.some((event) => event.type === 'travelled' && event.by === 'cord')) coverArrival()
      if (reviving) {
        // 되살아난 자리의 땅을 묻는 것은 이 프레임을 그릴 때다. 답은 다음 프레임부터 맞다
        if (events.some(({ type }) => type === 'revived')) reviving = false
      } else if (arriveAt !== null) {
        // 새 자리의 땅이 준비되기 전에는 틱이 흐르지 않는다
        if (stage.sim.view.time.tick < arriveAt) return
        arriveAt = null
        cover.value = 'lift'
      } else if (!waiting) {
        if (cover.value !== 'lift') cover.value = 'off'
      } else if (cover.value === 'off' || cover.value === 'lift') cover.value = 'late'
    },
    ui: {
      hud: bridge.hud,
      growth: growth.hud,
      tidy: tidy.now,
      save: opened?.save && !isNew ? briefOf(opened.save) : null,
      trouble: opened?.trouble ?? null,
      ...{ saveNote, offer, plate, npc, gift, fallen, summary, cover, ending, drawing, result },
      ...{ echoResult, delveOffer, delveRefused, delveResult },
      onDelve(pick, depth) {
        // 굴의 장면은 덮은 동안 짓는다
        depart('delve', () => {
          command({ type: 'enterDelve', pick: pick as 0 | 1 | 2, depth })
          return Boolean(run.delve)
        })
      },
      onDelveAgain: openDelve,
      onEndless() {
        depart('delve', () => {
          command({ type: 'enterEndless' })
          return Boolean(run.delve)
        })
      },
      onBlessing(index) {
        depart('blessing', () => {
          const from = run.delve?.endless?.floor
          command({ type: 'takeBlessing', index })
          return run.delve?.endless?.floor !== from
        })
      },
      onLeaveDelve() {
        command({ type: 'leaveDelve' })
        show('none')
      },
      endless: () => run.delve?.endless ?? null,
      canDelveAgain: () => Boolean(run.delveOffer && !run.delveOffer.lock),
      get backCodes() {
        return [FIXED_PAUSE, codes().pause]
      },
      onNew: parts.onNew,
      onPractice: parts.onPractice,
      onAgain: () => parts.onAgain?.(),
      onEcho: () => parts.onEcho?.(),
      onEchoNext(tier) {
        command({ type: 'startEcho', tier })
        show('none')
      },
      onPick(region) {
        bridge.pick(region)
      },
      onGear: () => openTidy('gear'),
      onTake(rattle) {
        command({ type: 'takeRattle', rack, rattle })
        show('none')
      },
    },
  }
}

/** 지킨 수레의 덤으로 받은 것. 받은 물건은 바로 뒤따르는 이벤트가 알린다 */
const giftIn = (events: readonly SimEvent[]) => {
  const from = events.findIndex(({ type }) => type === 'giftTaken')
  if (from < 0) return []
  return events
    .slice(from)
    .flatMap((event) =>
      event.type === 'goodGained' ? [{ good: event.good, amount: event.amount }] : [],
    )
}

/** 아무것도 적혀 있지 않은 자리 */
const NO_NOTES: Store = { getItem: () => null, setItem() {} }

const briefOf = ({ job, bells, level, playTicks, foremen, ending, echo }: SaveData) => ({
  job: job ?? DEFAULT_JOB,
  bell: bells.lastTouched,
  ...{ level, wedges: foremen.wedgesDriven },
  minutes: Math.floor(playTicks / TICKS_PER_SEC / 60),
  ending: ending.seen ? (ending.bestBells ?? 0) : null,
  echo: echo ? { tier: echo.tier, open: echo.open } : null,
})

/** 주운 것이 모음집에 처음 적혔는가 */
const isFirst = ({ unique, set, slot }: GearItem, events: readonly SimEvent[]): boolean =>
  events.some(
    (event) =>
      event.type === 'foundFirst' &&
      (unique ? event.unique === unique : set !== undefined && event.piece === pieceOf(set, slot)),
  )
