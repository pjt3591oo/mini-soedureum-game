// 사람이 하는 게임의 흐름(06의 4.3·13.2·21.1절): 제목, 싸움, 일시 정지, 죽음, 오류.
// 어느 화면이 떠 있는지를 여기 한 곳에서만 바꾸고, sim과 입력은 '싸움'일 때만 돈다.
import { computed, signal } from '@preact/signals'
import { render } from 'preact'
import { createAudio, type SoundMode } from '../audio/audio.ts'
import type { Loadout } from '../data/loadout.ts'
import { createInput } from '../input/input.ts'
import { DEFAULT_JOB, JOB_IDS, type JobId } from '../shared/jobs.ts'
import { createBridge } from '../ui/bridge.ts'
import { CrashScreen } from '../ui/crash.tsx'
import { GameUi, type Screen } from '../ui/gameUi.tsx'
import { createGuideLights } from '../ui/guideLights.tsx'
import { createHitNumbers } from '../ui/hudDetail.tsx'
import { createLootTags } from '../ui/lootTags.tsx'
import { createMiniMap, nextMiniMap } from '../ui/map/miniMap.tsx'
import { createNpcTags } from '../ui/npcTags.tsx'
import { createSpreeHud } from '../ui/spreeHud.tsx'
import type { OpenedSave } from './autosave.ts'
import { endingCommands } from './endingFlow.ts'
import { loadLoadout, loadoutCommands, saveLoadout } from './loadout.ts'
import { createOptions } from './options.ts'
import { handOver } from './passing.ts'
import { createPondGame, type PondGame } from './pondGame.ts'
import { loadRunNotes } from './runNotes.ts'
import { type Session, type Stage, startSession } from './session.ts'
import { listenTaps, soundPlacesOf } from './soundStage.ts'
import { openBrowserStore } from './storage.ts'

/** 쓰러지는 동작을 보여 주고 결과 화면을 연다 */
const DEATH_TICKS = 80
/** 이보다 늦으면 다시 불러오기를 권한다 */
const CONTEXT_WAIT_MS = 10_000
const IME_NOTICE_MS = 4000
/** 막 시작했을 때의 긴 프레임은 첫 그리기의 준비다. 창이 멈춘 것으로 보지 않는다 */
const GAP_GRACE_MS = 1000

/** 화면마다의 소리(06의 15.3절). 없는 화면은 `menu`다 */
const SOUND_MODES: Partial<Record<Screen, SoundMode>> = {
  title: 'title',
  none: 'play',
  waiting: 'play',
  // 화음은 도면이 떠 있는 동안 이어진다
  ending: 'play',
  ritual: 'play',
  pause: 'silent',
  lost: 'silent',
}

export interface GameOptions {
  /** 제목 화면에서 시작한다. 아니면 `play`를 부를 때까지 멈춰 있다 */
  title: boolean
  /** 첫 판의 안내를 띄운다 */
  hints: boolean
  /**
   * 창이 포커스를 잃거나 가려지거나, 전체 화면이 풀리거나, 프레임이 오래 끊기면 멈춘다(06의 4.3절).
   * 검사 장면에서는 모두 끈다. 메뉴가 장면을 덮으면 검사가 어두운 화면을 재고 통과한다
   */
  autoPause: boolean
  /** 못골의 저장. 전투장과 저장하지 않는 시험 장면에는 없다 */
  opened?: OpenedSave
  /** 제목에서 '새로 시작'을 고르고 다시 연 것이다. 묻지 않고 바로 시작한다 */
  isNew?: boolean
  /** 엔딩 뒤에 '이어 하기'를 고르거나 다른 스테이지로 건너가며 다시 연 것이다. 저장된 데서 바로 잇는다 */
  isAgain?: boolean
  /** 엔딩 뒤에 '골짜기를 다시 울린다'를 고르고 다시 연 것이다. 저장된 데서 잇고 되울림 1단계를 울린다 */
  isEcho?: boolean
}

const shortOf = (job: JobId) => job.slice('job.'.length)

/** 주소의 해시로 넘기는 말. 다시 여는 것이 무대를 바꾸는 가장 확실한 길이다 */
const ROUTES = ['new', 'practice', 'again', 'echo', 'stage'] as const
export type Route = (typeof ROUTES)[number] | null
/** 새 회차는 고른 직업을 함께 넘긴다: `#new-chain` */
const reopen = (route: Exclude<Route, null>, job?: JobId) => {
  history.replaceState(null, '', `#${route}${job ? `-${shortOf(job)}` : ''}`)
  location.reload()
}
/** 읽고 지운다. 그 뒤에 새로 고치면 제목으로 간다. 모르는 직업이면 담금장이다 */
export function takeRoute(): { route: Route; job: JobId } {
  const { hash, pathname, search } = location
  if (hash) history.replaceState(null, '', pathname + search)
  const [name, short] = hash.slice(1).split('-')
  return {
    route: ROUTES.find((route) => name === route) ?? null,
    job: JOB_IDS.find((job) => shortOf(job) === short) ?? DEFAULT_JOB,
  }
}

export interface Game {
  session: Session
  play(): void
}

export function startGame(
  canvas: HTMLCanvasElement,
  ui: HTMLElement,
  stage: Stage,
  { title, hints, autoPause, opened, isNew = false, isAgain = false, isEcho = false }: GameOptions,
): Game {
  const screen = signal<Screen>(title ? 'title' : 'none')
  const imeNotice = signal(false)
  const contextLate = signal(false)
  const fullscreen = signal(document.fullscreenElement !== null)
  const run = stage.sim.view.run ?? null
  const notes = openBrowserStore()
  const seen =
    opened?.save && !isNew
      ? [...opened.save.tutorial.seen, ...loadRunNotes(notes, opened.save.runSeed).hints]
      : true
  const { hud, publish, knownHints, learnHint } = createBridge({ hints: hints && seen })
  const toggleFullscreen = () => {
    // 거절돼도 창 그대로 할 수 있다
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    change.catch(() => {})
  }
  const options = createOptions({
    ...{ store: localStorage, isPlay: title, look: stage.settings, canvas },
    ...{ root: document.documentElement, fullscreen, toggleFullscreen },
    command: (command) => stage.sim.applyPaused([command]),
    seenHints: knownHints,
  })
  const view = () => options.settings.value.view
  const miniMap = createMiniMap(computed(() => view().miniMap))
  const guideLights = createGuideLights(computed(() => view().guideLights))
  const hitNumbers = createHitNumbers(() => view().hudDetail)
  const npcTags = createNpcTags()
  const lootTags = createLootTags()
  const spreeHud = createSpreeHud()
  const loadout = signal(loadLoadout(localStorage))
  // 시험 장면은 주소로 고른 것을 그대로 쓴다
  if (title && !run) stage.sim.applyPaused(loadoutCommands(loadout.value))
  const audio = createAudio(
    crypto.getRandomValues(new Uint32Array(1))[0],
    options.settings.value.sound,
    soundPlacesOf(stage.world.structures),
  )
  if (title) audio.setMode('title')
  let crashed = false
  let deadAt: number | null = null
  let playedAt = Number.NEGATIVE_INFINITY
  let imeTimer = 0
  let contextTimer = 0
  /** 컨텍스트를 되찾으면 돌아갈 화면 */
  let beforeLoss: Screen = 'pause'

  const show = (next: Screen) => {
    if (crashed) return
    if (next === 'lost' || next === 'none') options.dismiss()
    // 가방은 여닫는 키가 단추가 아니라 여기서 낸다
    if (screen.value === 'inventory' && next === 'none') audio.tap('back')
    if (next === 'inventory' || next === 'npc' || next === 'quests') audio.tap('pick')
    screen.value = next
    const playing = next === 'none'
    input.setActive(playing)
    audio.setMode(SOUND_MODES[next] ?? 'menu')
    if (playing) {
      playedAt = performance.now()
      session.loop.resume()
      canvas.focus()
    } else session.loop.pause()
  }
  const play = () => show('none')
  /** 땅을 기다리는 동안에도 멈출 수 있다. 루프는 스스로 멈춰 있다 */
  const isPlaying = () => screen.value === 'none' || screen.value === 'waiting'
  const pause = () => {
    if (isPlaying()) show('pause')
  }

  const input = createInput({
    window,
    canvas,
    pickGround(x, y) {
      session.setCursor(x, y)
      return session.pickGround(x, y)
    },
    onPause: pause,
    onTidy(tab) {
      if (screen.value === 'none' && !hasFallen() && !stage.sim.view.ending) pond?.openTidy(tab)
    },
    onQuests() {
      if (screen.value === 'none' && !hasFallen() && !stage.sim.view.ending) pond?.openQuests()
    },
    onMiniMap() {
      options.ui.set('view', { miniMap: nextMiniMap(view().miniMap) })
    },
    onAutoSalvage() {
      // 가방이 막혀 권하는 동안에만 듣는다
      if (stage.sim.view.run?.growth?.offerAuto) {
        session.queue({ type: 'setAutoSalvage', upTo: 'redCopper' })
      }
    },
    isCharging: () => stage.sim.view.player.motion === 'charge',
    onImeBlocked() {
      imeNotice.value = true
      clearTimeout(imeTimer)
      imeTimer = window.setTimeout(() => {
        imeNotice.value = false
      }, IME_NOTICE_MS)
    },
  })

  /** 저장이 없고 담금장이를 골랐으면 제목 뒤의 무대가 바로 그 회차다. 아니면 고른 직업으로 다시 연다 */
  const onNew = (job: JobId) => {
    if (!opened?.save && job === run?.job) start()
    else options.afterBrightness(() => reopen('new', job))
  }
  const hasFallen = () => stage.sim.view.player.motion === 'dead'
  const pond: PondGame | null =
    run &&
    createPondGame({
      ...{ stage, run, opened: opened ?? null, isNew, screen, show, knownHints },
      notes,
      codes: () => options.settings.value.controls.bindings,
      onBagOpened: () => learnHint('hint.inventory'),
      onMapOpened: () => learnHint('hint.map'),
      onSkillWorn: () => learnHint('hint.equipSkill'),
      onNew,
      onPractice: () => reopen('practice'),
      // 저장하지 않는 시험 장면은 같은 주소를 다시 연다
      onEcho: () => (opened ? reopen('echo') : location.reload()),
      onAgain: () => (opened ? reopen('again') : location.reload()),
      onStage(held) {
        if (held) handOver(sessionStorage, held)
        reopen('stage')
      },
    })

  const session = startSession(canvas, stage, {
    input: {
      collect: input.collect,
      takeForTick: () => endingCommands(stage.sim.view.ending?.step, input.takeForTick()),
    },
    present(view, events) {
      const { waiting = false } = session.renderer
      if (isPlaying()) {
        pond?.updateCover(waiting, events)
        screen.value = waiting ? 'waiting' : 'none'
        // 덮은 채 장면을 짓는 긴 프레임도 창이 멈춘 것으로 보지 않는다
        if (pond?.covering) playedAt = performance.now()
      }
      audio.consume(view, events)
      publish(
        ...([view, events, innerWidth / innerHeight, stage.settings.cameraDistance] as const),
        guideLights.shown(),
      )
      pond?.present(view, events)
      const now = performance.now()
      miniMap.update(view, pond?.goalAt() ?? null, now)
      guideLights.update(view, innerWidth / innerHeight, stage.settings.cameraDistance)
      const focus = session.renderer.focus ?? view.player
      const { cameraDistance: distance } = stage.settings
      const frame = { focus, distance, aspect: innerWidth / innerHeight }
      hitNumbers.update(events, frame, now)
      npcTags.update(view, frame)
      const scale = (innerHeight >= 1000 ? 1.25 : 1) * options.settings.value.view.uiScale
      lootTags.update(view, { ...frame, height: innerHeight, scale })
      ui.style.setProperty('--tag-scale', String(scale))
      spreeHud.update(view, events)
      if (view.player.motion !== 'dead') deadAt = null
      else {
        deadAt ??= view.time.tick
        if (view.time.tick - deadAt >= DEATH_TICKS && screen.value === 'none') show('dead')
      }
    },
    onFrameGap() {
      if (autoPause && performance.now() - playedAt > GAP_GRACE_MS) pause()
    },
  })

  options.attach({ renderer: session.renderer, input, audio })

  const begin = () => {
    if (screen.value !== 'title') return
    screen.value = 'loading'
    session.renderer.ready().then(() => {
      if (screen.value !== 'loading') return
      show(document.hidden ? 'pause' : 'none')
      if (isEcho) stage.sim.applyPaused([{ type: 'startEcho', tier: 1 }])
    }, crash)
  }
  /** 처음이면 밝기부터 맞춘다. 지난번에 전체 화면으로 했으면 그대로 연다 */
  const start = () => {
    if (options.settings.value.display.fullscreen && !fullscreen.value) toggleFullscreen()
    options.afterBrightness(begin)
  }
  const revive = () => {
    session.queue({ type: 'revive' })
    // 되살아나는 틱이 돌기 전의 프레임에서 결과 화면이 다시 열리지 않게 새로 센다
    deadAt = null
    pond?.coverRevival()
    play()
  }
  /** sim이 멈춘 화면에서만 부른다 */
  const changeLoadout = (next: Loadout) => {
    loadout.value = next
    saveLoadout(localStorage, next)
    stage.sim.applyPaused(loadoutCommands(next))
  }

  function crash(error: unknown): void {
    if (crashed) return
    show('pause')
    crashed = true
    console.error(error)
    // ui=0으로 숨긴 뒤에 난 오류도 보여야 한다
    ui.hidden = false
    render(
      <CrashScreen
        saved={pond?.saving ?? false}
        detail={error instanceof Error ? error.message : String(error)}
        onReload={() => location.reload()}
        onExport={() => downloadReplay(stage)}
      />,
      ui,
    )
  }

  window.addEventListener('error', (event) => crash(event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => crash(event.reason))
  document.addEventListener('visibilitychange', () => {
    if (autoPause && document.hidden) pause()
  })
  document.addEventListener('fullscreenchange', () => {
    fullscreen.value = document.fullscreenElement !== null
    if (autoPause && !fullscreen.value) pause()
  })
  if (autoPause) window.addEventListener('blur', pause)
  // 브라우저는 사용자가 누른 뒤에만 소리를 허락한다. 막혔으면 다음에 누를 때 다시 켠다
  const unlock = () => audio.unlock(stage.sim.view.player.head)
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
  listenTaps(ui, () => !isPlaying(), audio.tap, options.pauseCodes)
  // 열려 있던 메뉴는 그대로 두고 소리만 멈춘다(01의 17.4절)
  const noticeAway = () => audio.setAway(document.hidden || (autoPause && !document.hasFocus()))
  document.addEventListener('visibilitychange', noticeAway)
  window.addEventListener('blur', noticeAway)
  window.addEventListener('focus', noticeAway)

  session.renderer.onContextChange((lost) => {
    clearTimeout(contextTimer)
    contextLate.value = false
    if (lost) {
      const now = screen.value
      if (now !== 'lost')
        beforeLoss =
          now === 'none' || now === 'waiting' ? 'pause' : now === 'loading' ? 'title' : now
      show('lost')
      contextTimer = window.setTimeout(() => {
        contextLate.value = true
      }, CONTEXT_WAIT_MS)
    } else if (screen.value === 'lost') show(beforeLoss)
  })

  // 키 배정이 바뀌면 이름을 새로 읽어 다시 그린다
  // biome-ignore lint/correctness/noComponentHookFactories: 게임마다 한 번만 만들고 그대로 쓴다
  const App = () => (
    <GameUi
      hud={hud}
      screen={screen}
      imeNotice={imeNotice}
      contextLate={contextLate}
      fullscreen={fullscreen}
      options={options.ui}
      sound={sound}
      MiniMap={miniMap.View}
      GuideLights={guideLights.View}
      HitNumbers={hitNumbers.View}
      NpcTags={npcTags.View}
      LootTags={lootTags.View}
      Spree={spreeHud.View}
      openJobs={session.renderer.openJobs}
      loadout={loadout}
      pond={pond?.ui ?? null}
      keyLabels={options.labels.value}
      backCodes={options.pauseCodes()}
      onStart={start}
      onResume={play}
      onRevive={revive}
      onFullscreen={options.ui.toggleFullscreen}
      onSound={options.ui.setSound}
      onLoadout={changeLoadout}
      onTitle={() => location.assign(location.pathname)}
      onReload={() => location.reload()}
    />
  )
  const sound = computed(() => options.settings.value.sound)
  render(<App />, ui)

  if (isNew || isAgain || isEcho) begin()
  return { session, play }
}

function downloadReplay({ recording }: Stage): void {
  if (!recording) return
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(recording.exportReplay())], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'soedureum-replay.json'
  link.click()
  URL.revokeObjectURL(url)
}
