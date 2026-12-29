// 정비 화면의 틀(spec/growth.md의 7.3절). 탭 줄, 본문, 발 줄을 놓고 키를 받는다. 탭의 내용은 제 파일에 있다.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { PointMark } from '../growthIcons.tsx'
import { JobEmblem, jobOf } from '../jobs.tsx'
import { MapTab } from '../map/mapTab.tsx'
import { pointsOn, tabsOf } from '../openTabs.ts'
import { ScrapGlyph } from '../pondIcons.tsx'
import '../pondScreens.css'
import type { Direction } from '../nearFocus.ts'
import { say } from '../pondStrings.ko.ts'
import type { TidyProps, TidyTab } from '../tidyTypes.ts'
import { useNearFocus } from '../useNearFocus.ts'
import { AttributesTab } from './attributesTab.tsx'
import { nextWorn } from './bodySpots.ts'
import { type Spot, spotText } from './dragItem.ts'
import { EchoTab } from './echoTab.tsx'
import { EngravingsTab } from './engravingsTab.tsx'
import { FeatsTab } from './featsTab.tsx'
import { Frame, useWhole, zoomOf } from './frameSize.ts'
import { GearTab } from './gearTab.tsx'
import { Kept } from './kept.ts'
import { RecordsTab } from './recordsTab.tsx'
import { SkillsTab } from './skillsTab.tsx'
import './tidy.css'
import './whole.css'
import { TipLayer } from './tips.tsx'

/** 탭을 바로 여는 동작 */
const ACTION_OF: Readonly<Record<Exclude<TidyTab, 'echo'>, string>> = {
  gear: 'tabGear',
  attributes: 'tabAttributes',
  skills: 'tabSkills',
  engravings: 'tabEngravings',
  map: 'map',
  records: 'tabRecords',
  feats: 'tabFeats',
}
/** 되울림은 엔딩 뒤에만 있어 따로 여는 키를 두지 않는다 */
const actionOf = (tab: TidyTab) => (tab === 'echo' ? '' : ACTION_OF[tab])
/** 마을 사람과 의뢰판의 틀(CSS px). 창이 작으면 비율을 지켜 줄인다. 정비 화면은 frameSize.ts가 창에 맞춘다 */
const FRAME = { width: 1200, height: 648, margin: 12 }

/** 걸친 것끼리는 몸의 위아래를 따라 옮긴다 */
function detour(from: HTMLElement, direction: Direction): HTMLElement | null | undefined {
  const spot = from.dataset.spot ? (JSON.parse(from.dataset.spot) as Spot) : null
  const next = spot?.in === 'worn' ? nextWorn(spot.slot, direction) : undefined
  if (!next) return undefined
  const text = spotText({ in: 'worn', slot: next })
  return [...document.querySelectorAll<HTMLElement>('.rail [data-spot]')].find(
    (each) => each.dataset.spot === text,
  )
}

export function TidyScreen(props: TidyProps) {
  const { run, labels, codes, rejected, onTab, onClose } = props
  const root = useRef<HTMLDivElement>(null)
  const [kept] = useState(() => new Map<string, unknown>())
  const { tab } = props
  const { zoom, width, height } = useWhole()
  const tabs = tabsOf(run)

  useNearFocus(root, { backCodes: ['Escape', codes.bag ?? 'Tab'], onBack: onClose, detour })

  const latest = useRef({ tab, tabs, codes, onTab, onClose })
  latest.current = { tab, tabs, codes, onTab, onClose }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const { tab, tabs, codes, onTab, onClose } = latest.current
      const { previousTab = 'KeyQ', nextTab = 'KeyE' } = codes
      const step = event.code === previousTab ? -1 : event.code === nextTab ? 1 : 0
      const at = tabs.indexOf(tab)
      const to = step
        ? tabs[(at + step + tabs.length) % tabs.length]
        : tabs.find((each) => codes[actionOf(each)] === event.code)
      if (!to) return
      event.preventDefault()
      if (to === tab) onClose()
      else onTab(to)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // 탭을 바꾸면 그 탭에서 고른 것에, 없으면 첫 단추에 포커스를 둔다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 탭이 바뀔 때만 옮긴다
  useLayoutEffect(() => {
    const body = root.current?.querySelector('.tidy-body')
    const first =
      body?.querySelector<HTMLElement>('[aria-pressed="true"]') ??
      body?.querySelector<HTMLElement>('button')
    first?.focus()
  }, [tab])
  // 누른 단추가 사라졌으면 고른 것으로 돌아간다
  useLayoutEffect(() => {
    if (root.current?.contains(document.activeElement)) return
    root.current?.querySelector<HTMLElement>('.tidy-body [aria-pressed="true"]')?.focus()
  })

  return (
    <main class="screen tidy-screen">
      <div
        class="tidy whole"
        ref={root}
        style={{ zoom, width: `${width}px`, height: `${height}px` }}
        data-tab={tab}
      >
        <nav class={`tidy-tabs${tabs.length > 6 ? ' many' : ''}`} aria-label={say('tidy.title')}>
          <kbd>{labels.previousTab ?? 'Q'}</kbd>
          {tabs.map((each) => {
            const points = pointsOn(each, run)
            return (
              <button
                type="button"
                key={each}
                aria-current={each === tab ? 'page' : undefined}
                onClick={() => onTab(each)}
              >
                {say(`tidy.${each}`)}
                {each !== 'echo' && <small>{labels[ACTION_OF[each]]}</small>}
                {points > 0 && (
                  <em>
                    <PointMark />
                    <span class="spoken">{say('tidy.points', points)}</span>
                    {each !== 'engravings' && points}
                  </em>
                )}
              </button>
            )
          })}
          <kbd>{labels.nextTab ?? 'E'}</kbd>
          <p class="purse">
            <JobEmblem job={jobOf(run)} />
            {tabs.length < 8 && <span>{say(jobOf(run))}</span>}
            <ScrapGlyph />
            <span title={say('tidy.scrap', run.scrap)}>{run.scrap.toLocaleString('ko-KR')}</span>
          </p>
        </nav>
        <Kept.Provider value={kept}>
          <div class={`tidy-body on-${tab}`}>
            {tab === 'gear' && (
              <Frame.Provider value={{ width, height }}>
                <GearTab {...props} />
              </Frame.Provider>
            )}
            {tab === 'attributes' && <AttributesTab {...props} />}
            {tab === 'skills' && <SkillsTab {...props} />}
            {tab === 'engravings' && <EngravingsTab {...props} />}
            {tab === 'map' && (
              <Frame.Provider value={{ width, height }}>
                <MapTab {...props} />
              </Frame.Provider>
            )}
            {tab === 'records' && <RecordsTab {...props} />}
            {tab === 'feats' && <FeatsTab {...props} />}
            {tab === 'echo' && <EchoTab {...props} />}
          </div>
        </Kept.Provider>
        <TipLayer root={root} {...props} />
        <footer class="tidy-foot">
          <p>{say(tab === 'gear' || tab === 'skills' ? 'tidy.keys' : 'tidy.keysPlain')}</p>
          <p class="rejected" aria-live="polite">
            {rejected}
          </p>
          <button type="button" class="tidy-close" onClick={onClose}>
            {say('tidy.close')}
            <kbd>{labels.bag}</kbd>
          </button>
        </footer>
      </div>
    </main>
  )
}

/** 화면의 배율(ui.css와 설정)까지 먹인 틀이 창보다 크면 줄일 비율 */
export function useFit() {
  const [zoom, set] = useState(1)
  useLayoutEffect(() => {
    const measure = () => {
      const screen = document.querySelector('.tidy-screen')
      if (!screen) return
      const scale = zoomOf(screen)
      const wide = (window.innerWidth - 2 * FRAME.margin) / (FRAME.width * scale)
      const high = (window.innerHeight - 2 * FRAME.margin) / (FRAME.height * scale)
      set(Math.min(1, wide, high))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  return { zoom }
}
