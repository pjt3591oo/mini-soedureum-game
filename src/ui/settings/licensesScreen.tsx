// 라이선스 화면(01의 17.2절). 배포물에 함께 넣은 고지 파일을 그대로 읽어 보인다. 바깥으로 연결하지 않는다.
import { useEffect, useRef, useState } from 'preact/hooks'
import './settings.css'
import { saySetting } from './settingsStrings.ko.ts'
import type { OptionsUi } from './settingsTypes.ts'
import { useScreenFit } from './useScreenFit.ts'

const FILES = [
  { path: 'licenses/song-myung.txt', name: 'Song Myung', font: true },
  { path: 'licenses/gowun-batang.txt', name: 'Gowun Batang', font: true },
  { path: 'licenses/cinzel.txt', name: 'Cinzel', font: true },
  { path: 'licenses/art-kits.txt', name: saySetting('licenses.art'), font: false },
  // Vite의 build.license가 번들에 든 패키지의 고지를 여기에 모은다
  { path: '.vite/license.md', name: saySetting('licenses.programs'), font: false },
] as const

const SCROLL: Readonly<Record<string, number>> = {
  ArrowUp: -80,
  ArrowDown: 80,
  KeyW: -80,
  KeyS: 80,
  PageUp: -400,
  PageDown: 400,
}

export function LicensesScreen({ options }: { options: OptionsUi }) {
  const [at, choose] = useState(0)
  /** 읽는 중이면 undefined, 없으면 null이다 */
  const [text, setText] = useState<string | null | undefined>(undefined)
  const frame = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLPreElement>(null)
  const zoom = useScreenFit(frame)
  const latest = useRef(options)
  latest.current = options

  useEffect(() => {
    let alive = true
    setText(undefined)
    fetch(FILES[at].path)
      .then(async (answer) => {
        // 없는 파일에 첫 화면을 돌려주는 서버가 있다
        const isPage = answer.headers.get('content-type')?.includes('text/html')
        return answer.ok && !isPage ? await answer.text() : null
      })
      .catch(() => null)
      .then((found) => {
        if (!alive) return
        setText(found)
        page.current?.scrollTo(0, 0)
      })
    return () => {
      alive = false
    }
  }, [at])

  useEffect(() => {
    frame.current?.querySelector('button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const { code } = event
      const buttons = [...(frame.current?.querySelectorAll('button') ?? [])]
      const now = buttons.indexOf(document.activeElement as HTMLButtonElement)
      const side = ['ArrowRight', 'KeyD'].includes(code) || (code === 'Tab' && !event.shiftKey)
      const back = ['ArrowLeft', 'KeyA'].includes(code) || (code === 'Tab' && event.shiftKey)
      if (SCROLL[code]) page.current?.scrollBy({ top: SCROLL[code] })
      else if (side || back) {
        const step = side ? 1 : -1
        const to = (Math.max(now, 0) + step + buttons.length) % buttons.length
        buttons[to]?.focus()
        // 옮겨 가면 바로 그 고지를 보인다. 마지막 단추는 닫기다
        if (to < FILES.length) choose(to)
      } else if (code === 'Escape') {
        if (!event.repeat) latest.current.close()
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <main class="screen settings-screen">
      <div class="settings licenses" ref={frame} style={{ zoom }}>
        <header>
          <h2>{saySetting('licenses.title')}</h2>
          <nav>
            {FILES.map(({ path, name }, i) => (
              <button
                type="button"
                key={path}
                aria-current={i === at ? 'page' : undefined}
                onClick={() => choose(i)}
              >
                {name}
              </button>
            ))}
          </nav>
        </header>
        <pre ref={page}>
          {text === undefined
            ? saySetting('licenses.loading')
            : (text ?? saySetting('licenses.missing'))}
        </pre>
        <footer>
          <p />
          <button type="button" data-tap="back" onClick={options.close}>
            {saySetting('licenses.back')}
            <kbd>Esc</kbd>
          </button>
        </footer>
      </div>
    </main>
  )
}
