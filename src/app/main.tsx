import '@fontsource/gowun-batang/400.css'
import '@fontsource/song-myung/400.css'
import { render } from 'preact'
import { STRINGS_KO } from '../data/strings.ko.ts'
import './main.css'
import type { RenderSettings } from '../render/types.ts'
import { OpeningScreen } from '../ui/gameUi.tsx'
import { openSave } from './autosave.ts'
import { type Game, startGame, takeRoute } from './game.tsx'
import { takeOver } from './passing.ts'
import { createPondStage } from './pondStage.ts'
import { createArenaStage, startSession } from './session.ts'
import { loadSettings } from './settings.ts'

const uiRoot = document.getElementById('ui')
const canvas = document.getElementById('game')
if (!uiRoot || !(canvas instanceof HTMLCanvasElement)) {
  throw new Error('index.html에 #game이나 #ui 요소가 없다')
}

function showError(uiRoot: HTMLElement, title: string, lines: readonly string[]): void {
  // ui=0으로 숨긴 뒤에 난 오류도 보여야 한다
  uiRoot.hidden = false
  render(
    <main class="error">
      <h1>{title}</h1>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </main>,
    uiRoot,
  )
}

/** 32비트 정수. 새 회차마다 다르다 */
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** 여는 화면이 한 번 그려진 뒤에 무거운 일을 시작한다. 가려진 탭은 그리지 않으므로 기다리지 않는다 */
const painted = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 200)
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })

/** 사람이 하는 게임. 못골의 제목에서 시작하고, 거기서 고른 대로 새 회차나 연습장을 다시 연다 */
async function openGame(
  canvas: HTMLCanvasElement,
  ui: HTMLElement,
  seed: number,
  quality: RenderSettings['quality'] = loadSettings(localStorage).display.quality,
): Promise<Game> {
  const { route, job } = takeRoute()
  const options = { title: true, hints: true, autoPause: true }
  render(<OpeningScreen />, ui)
  await painted()
  if (route === 'practice') {
    return startGame(canvas, ui, createArenaStage(seed, quality, { guided: true }), options)
  }
  const found = await openSave()
  const opened = route === 'stage' ? takeOver(sessionStorage, found) : found
  const isNew = route === 'new'
  const stage = createPondStage(seed, quality, {
    // 저장이 없으면 제목 뒤의 무대가 곧 담금장이의 새 회차다. 다른 직업을 고르면 다시 연다
    ...(opened.save && !isNew ? { save: opened.save } : { job }),
  })
  const isAgain = (route === 'again' || route === 'stage') && opened.save !== null
  const isEcho = route === 'echo' && opened.save !== null
  return startGame(canvas, ui, stage, { ...options, opened, isNew, isAgain, isEcho })
}

/** 주소를 읽어 장면을 고르고 디버그 API를 연다. 개발 빌드와 검증용 빌드에만 있다 */
async function startWithDebug(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<void> {
  const [{ parseUrlParams, UrlParamError }, { createScenario }, { openDebugSession }] =
    await Promise.all([import('./urlParams.ts'), import('./scenarios.ts'), import('./debugApi.ts')])
  try {
    const params = parseUrlParams(location.search)
    if (!params.ui) ui.hidden = true
    const expose = (api: NonNullable<Window['__game']>) => {
      window.__game = api
    }
    if (params.scenario === 'look' || params.scenario === 'load') {
      await openDebugSession(startSession(canvas, createScenario(params)), params, expose)
      return
    }
    if (params.scenario === null) {
      const { session, play } = await openGame(
        canvas,
        ui,
        params.seed ?? randomSeed(),
        params.quality,
      )
      await openDebugSession(session, params, expose, play)
      return
    }
    const stage =
      params.scenario === 'flash' ||
      params.scenario === 'horde' ||
      params.scenario === 'world' ||
      params.scenario === 'pond' ||
      params.scenario === 'ending'
        ? createScenario(params)
        : createArenaStage(
            params.seed ?? randomSeed(),
            params.quality,
            params.scenario === 'arena'
              ? { foes: params.foes ?? undefined, head: params.head, rattle: params.rattle }
              : {},
          )
    const { session, play } = startGame(canvas, ui, stage, {
      title: false,
      hints: false,
      autoPause: false,
    })
    await openDebugSession(session, params, expose, play)
  } catch (error) {
    if (!(error instanceof UrlParamError)) throw error
    console.error(error.message)
    showError(ui, STRINGS_KO['error.address'].text, error.problems)
  }
}

async function start(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<void> {
  // 조건을 변수로 빼지 않는다. 배포 빌드에서 이 가지와 그 안의 import가 통째로 사라져야 한다
  if (import.meta.env.DEV || import.meta.env.MODE === 'verify') {
    await startWithDebug(canvas, ui)
    return
  }
  await openGame(canvas, ui, randomSeed())
}

start(canvas, uiRoot).catch((error: unknown) => {
  console.error(error)
  showError(uiRoot, STRINGS_KO['error.start'].text, [STRINGS_KO['error.startHelp'].text])
})
