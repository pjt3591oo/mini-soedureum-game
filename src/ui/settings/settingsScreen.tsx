// 설정 화면(01의 17.5절). 쇠판 한 장에 묶음 여섯을 두고, 바꾼 것은 바로 적용된다.
import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { STRINGS_KO, type StringKey } from '../../data/strings.ko.ts'
import { CAMERA_DISTANCES } from '../../shared/camera.ts'
import { HoldButton } from '../holdButton.tsx'
import type { SoundLevel } from '../soundControl.tsx'
import { KeyedText, type KeyLabels } from '../text.tsx'
import { useNearFocus } from '../useNearFocus.ts'
import { keyName } from './keyNames.ts'
import './settings.css'
import { type SettingsKey, saySetting, settingIfAny } from './settingsStrings.ko.ts'
import type { OptionsUi } from './settingsTypes.ts'
import { useScreenFit } from './useScreenFit.ts'

const TABS = ['display', 'motion', 'controls', 'view', 'sound', 'about'] as const
type Tab = (typeof TABS)[number]

export function SettingsScreen({ options, labels }: { options: OptionsUi; labels: KeyLabels }) {
  const root = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<Tab>('display')
  const zoom = useScreenFit(root)
  useNearFocus(root, { backCodes: ['Escape'], onBack: options.close })

  /** 묶음을 넘기는 키. 정비 화면과 같고 키 바꾸기를 따른다 */
  const { previousTab = 'KeyQ', nextTab = 'KeyE' } = options.values.value.controls.bindings

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const step = event.code === previousTab ? -1 : event.code === nextTab ? 1 : 0
      if (!step) return
      event.preventDefault()
      setTab((now) => TABS[(TABS.indexOf(now) + step + TABS.length) % TABS.length])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [previousTab, nextTab])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 묶음이 바뀔 때만 첫 줄로 옮긴다
  useLayoutEffect(() => {
    root.current?.querySelector<HTMLElement>('.settings-body button')?.focus()
  }, [tab])

  return (
    <main class="screen settings-screen">
      <div class="settings" ref={root} style={{ zoom }}>
        <header>
          <h2>{saySetting('settings.title')}</h2>
          <nav>
            <kbd>{keyName(previousTab)}</kbd>
            {TABS.map((each) => (
              <button
                type="button"
                key={each}
                aria-current={each === tab ? 'page' : undefined}
                onClick={() => setTab(each)}
              >
                {saySetting(`tab.${each}`)}
              </button>
            ))}
            <kbd>{keyName(nextTab)}</kbd>
          </nav>
        </header>
        <div class={`settings-body on-${tab}`} key={tab}>
          {tab === 'display' && <DisplayRows options={options} />}
          {tab === 'motion' && <MotionRows options={options} />}
          {tab === 'controls' && <ControlRows options={options} />}
          {tab === 'view' && <ViewRows options={options} />}
          {tab === 'sound' && <SoundRows options={options} />}
          {tab === 'about' && <AboutRows options={options} labels={labels} />}
        </div>
        <footer>
          <p>
            {options.unsaved.value
              ? saySetting('settings.unsaved')
              : saySetting(
                  tab === 'controls' ? 'settings.keysBind' : 'settings.keys',
                  keyName(previousTab),
                  keyName(nextTab),
                )}
          </p>
          <button type="button" data-tap="back" onClick={options.close}>
            {saySetting('settings.close')}
            <kbd>Esc</kbd>
          </button>
        </footer>
      </div>
    </main>
  )
}

// ── 묶음 ──

const percent = (value: number) => `${Math.round(value * 100)}%`

function DisplayRows({ options }: { options: OptionsUi }) {
  const { display } = options.values.value
  return (
    <>
      <Slide
        id="display.gamma"
        value={display.gamma}
        from={0.8}
        to={1.4}
        step={0.05}
        shown={display.gamma.toFixed(2)}
        onChange={(gamma) => options.set('display', { gamma })}
      />
      <Go id="display.tune" onGo={() => options.open('brightness')} />
      <Switch
        id="display.readable"
        on={display.readable}
        onChange={(readable) => options.set('display', { readable })}
      />
      <Choice
        id="display.colorAid"
        value={display.colorAid}
        all={['off', 'redGreen', 'blueYellow']}
        onChange={(colorAid) => options.set('display', { colorAid })}
      />
      <Choice
        id="display.quality"
        value={display.quality}
        all={['low', 'medium', 'high']}
        onChange={(quality) => options.set('display', { quality })}
      />
      <Switch
        id="display.fullscreen"
        on={options.fullscreen.value}
        onChange={options.toggleFullscreen}
      />
      <Choice
        id="display.cameraDistance"
        value={display.cameraDistance}
        all={CAMERA_DISTANCES}
        name={(each) => `${each} m`}
        onChange={(cameraDistance) => options.set('display', { cameraDistance })}
      />
    </>
  )
}

function MotionRows({ options }: { options: OptionsUi }) {
  const { motion } = options.values.value
  return (
    <>
      <Slide
        id="motion.hitFlash"
        value={motion.hitFlash}
        step={0.1}
        shown={percent(motion.hitFlash)}
        onChange={(hitFlash) => options.set('motion', { hitFlash })}
      />
      <Slide
        id="motion.shake"
        value={motion.shake}
        step={0.1}
        shown={percent(motion.shake)}
        onChange={(shake) => options.set('motion', { shake })}
      />
      <Switch
        id="motion.cursorLead"
        on={motion.cursorLead}
        onChange={(cursorLead) => options.set('motion', { cursorLead })}
      />
      <Switch
        id="motion.slowmoLook"
        on={motion.slowmoLook}
        onChange={(slowmoLook) => options.set('motion', { slowmoLook })}
      />
    </>
  )
}

function ViewRows({ options }: { options: OptionsUi }) {
  const { view } = options.values.value
  return (
    <>
      <Slide
        id="view.uiScale"
        value={view.uiScale}
        from={0.8}
        to={1.5}
        step={0.1}
        shown={percent(view.uiScale)}
        onChange={(uiScale) => options.set('view', { uiScale })}
      />
      <Choice
        id="view.miniMap"
        value={view.miniMap}
        all={['off', 'small', 'large']}
        onChange={(miniMap) => options.set('view', { miniMap })}
      />
      <Switch
        id="view.guideLights"
        on={view.guideLights}
        onChange={(guideLights) => options.set('view', { guideLights })}
      />
      <Switch
        id="view.hudDetail"
        on={view.hudDetail}
        onChange={(hudDetail) => options.set('view', { hudDetail })}
      />
      <Choice
        id="view.cursorSize"
        value={view.cursorSize}
        all={[1, 2, 3]}
        onChange={(cursorSize) => options.set('view', { cursorSize })}
      />
      <Switch
        id="view.cursorContrast"
        on={view.cursorContrast}
        onChange={(cursorContrast) => options.set('view', { cursorContrast })}
      />
    </>
  )
}

const LEVELS: readonly SoundLevel[] = ['master', 'sfx', 'ambience', 'music', 'ui']
function SoundRows({ options }: { options: OptionsUi }) {
  const { sound } = options.values.value
  return (
    <>
      {LEVELS.map((level) => (
        <Slide
          key={level}
          id={`sound.${level}`}
          value={sound[level]}
          step={0.1}
          shown={percent(sound[level])}
          dim={sound.muted}
          silent
          onChange={(value) => options.setSound({ ...sound, [level]: value, muted: false }, level)}
        />
      ))}
      <Switch
        id="sound.muted"
        on={sound.muted}
        onChange={(muted) => options.setSound({ ...sound, muted }, 'master')}
      />
    </>
  )
}

/** 화면에 놓는 차례. 걷고 싸우는 것이 왼쪽, 여는 것이 오른쪽이다 */
const ACTIONS = [
  ...(['moveUp', 'moveLeft', 'moveDown', 'moveRight', 'light', 'heavy'] as const),
  ...(['roll', 'use', 'flask', 'skill0', 'skill1', 'skill2', 'skill3'] as const),
  ...(['quick0', 'quick1', 'quick2', 'quick3', 'bag', 'tabGear'] as const),
  ...(['tabAttributes', 'tabSkills', 'tabEngravings', 'map', 'tabRecords', 'tabFeats'] as const),
  ...([
    'previousTab',
    'nextTab',
    'quests',
    'miniMap',
    'lootFilter',
    'autoSalvage',
    'pause',
  ] as const),
] as const
/** 어느 동작에도 줄 수 없는 키 */
const NEVER = /^(Control|Alt|Meta|Escape)/
const actionName = (action: string) => settingIfAny(`action.${action}`) ?? action

function ControlRows({ options }: { options: OptionsUi }) {
  const { controls } = options.values.value
  const [waiting, wait] = useState<string | null>(null)
  const [note, tell] = useState('')
  const latest = useRef(options)
  latest.current = options

  useEffect(() => {
    if (!waiting) return
    const give = (code: string) => {
      const given = latest.current.bind(waiting, code)
      if (!given) {
        tell(saySetting(NEVER.test(code) ? 'bind.refused' : 'bind.refusedScreen'))
        return
      }
      wait(null)
      const { swapped } = given
      tell(
        swapped
          ? saySetting('bind.swapped', keyName(code), actionName(waiting), actionName(swapped))
          : saySetting('bind.done', keyName(code), actionName(waiting)),
      )
    }
    // 화면의 다른 키 처리보다 먼저 받고 더 보내지 않는다
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) return
      if (event.code === 'Escape') {
        wait(null)
        tell('')
      } else give(event.code)
    }
    const onPointer = (event: PointerEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      give(`Mouse${event.button}`)
      // 키를 주려고 누른 것이 단추를 누르거나 차림표를 열지 않게 한 번 삼킨다
      const swallow = (next: Event) => {
        next.preventDefault()
        next.stopImmediatePropagation()
      }
      const kinds = ['click', 'auxclick', 'contextmenu'] as const
      for (const kind of kinds) window.addEventListener(kind, swallow, true)
      setTimeout(() => {
        for (const kind of kinds) window.removeEventListener(kind, swallow, true)
      }, 400)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onPointer, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onPointer, true)
    }
  }, [waiting])

  return (
    <>
      <Switch
        id="controls.assist"
        on={controls.assist}
        onChange={(assist) => options.set('controls', { assist })}
      />
      <Switch
        id="controls.chargeToggle"
        on={controls.chargeToggle}
        onChange={(chargeToggle) => options.set('controls', { chargeToggle })}
      />
      <h3>
        {saySetting('controls.bindings')}
        <span aria-live="polite">{note || (waiting && saySetting('bind.waiting'))}</span>
      </h3>
      <div class="bindings">
        {ACTIONS.map((action) => (
          <button
            type="button"
            key={action}
            class={waiting === action ? 'waiting' : undefined}
            onClick={() => {
              tell('')
              wait(action)
            }}
          >
            <span>{actionName(action)}</span>
            <kbd>{waiting === action ? '…' : keyName(controls.bindings[action] ?? '')}</kbd>
          </button>
        ))}
      </div>
    </>
  )
}

function AboutRows({ options, labels }: { options: OptionsUi; labels: KeyLabels }) {
  const hints = options.seenHints().filter((id) => Object.hasOwn(STRINGS_KO, id))
  return (
    <>
      <Go id="about.licenses" onGo={() => options.open('licenses')} />
      <Go id="about.light" onGo={() => options.open('light')} />
      <div class="setting">
        <Name id="about.reset" />
        <HoldButton class="value" ms={600} onHold={options.reset}>
          {saySetting('about.reset.hold')}
        </HoldButton>
      </div>
      <h3>{saySetting('about.hints')}</h3>
      {hints.length === 0 ? (
        <p class="dim">{saySetting('about.noHints')}</p>
      ) : (
        <ul class="hints">
          {hints.map((id) => (
            <li key={id}>
              <KeyedText id={id as StringKey} labels={labels} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// ── 줄 ──

function Name({ id }: { id: SettingsKey }) {
  const about = settingIfAny(`${id}.about`)
  return (
    <span class="setting-name">
      {saySetting(id)}
      {about && <small>{about}</small>}
    </span>
  )
}

const BACK = ['ArrowLeft', 'KeyA']
const FORTH = ['ArrowRight', 'KeyD']
/** 좌우 키는 포커스를 옮기지 않고 값을 바꾼다 */
const sideways = (onStep: (by: 1 | -1) => void) => (event: KeyboardEvent) => {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const by = BACK.includes(event.code) ? -1 : FORTH.includes(event.code) ? 1 : 0
  if (!by) return
  event.preventDefault()
  event.stopPropagation()
  onStep(by)
}

function Go({ id, onGo }: { id: 'display.tune' | 'about.licenses' | 'about.light'; onGo(): void }) {
  return (
    <button type="button" class="setting" onClick={onGo}>
      <Name id={id} />
      <span class="value go">{settingIfAny(`${id}.go`) ?? saySetting('about.licenses.go')}</span>
    </button>
  )
}

function Switch({
  id,
  on,
  onChange,
}: {
  id: SettingsKey
  on: boolean
  onChange(on: boolean): void
}) {
  return (
    <button
      type="button"
      class="setting"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      onKeyDown={sideways((by) => by > 0 !== on && onChange(by > 0))}
    >
      <Name id={id} />
      <span class="value switch">
        <i class={on ? 'on' : undefined} />
        {saySetting(on ? 'settings.on' : 'settings.off')}
      </span>
    </button>
  )
}

function Choice<T extends string | number>({
  id,
  value,
  all,
  name = (each) => settingIfAny(`${id}.${each}`) ?? String(each),
  onChange,
}: {
  id: SettingsKey
  value: T
  all: readonly T[]
  name?(each: T): string
  onChange(next: T): void
}) {
  const at = all.indexOf(value)
  const step = (by: 1 | -1) => {
    const next = all[at + by]
    if (next !== undefined) onChange(next)
  }
  return (
    <button
      type="button"
      class="setting"
      aria-label={`${saySetting(id)}: ${name(value)}`}
      onClick={(event) => {
        const spot = (event.target as HTMLElement).closest<HTMLElement>('[data-at]')?.dataset.at
        onChange(spot === undefined ? all[(at + 1) % all.length] : all[Number(spot)])
      }}
      onKeyDown={sideways(step)}
    >
      <Name id={id} />
      <span class="value choice">
        {all.map((each, i) => (
          <span key={each} data-at={i} class={each === value ? 'chosen' : undefined}>
            {name(each)}
          </span>
        ))}
      </span>
    </button>
  )
}

export function Slide({
  id,
  value,
  from = 0,
  to = 1,
  step,
  shown,
  dim = false,
  silent = false,
  autofocus = false,
  onEnter,
  onChange,
}: {
  id: SettingsKey
  value: number
  from?: number
  to?: number
  step: number
  shown: ComponentChildren
  dim?: boolean
  /** 바꾸면 따로 소리가 난다 */
  silent?: boolean
  autofocus?: boolean
  /** 이 줄에서 Enter를 눌렀다 */
  onEnter?(): void
  onChange(next: number): void
}) {
  const own = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (autofocus) own.current?.focus()
  }, [autofocus])
  const track = useRef<HTMLSpanElement>(null)
  const dragging = useRef(false)
  const put = (next: number) => {
    // 0.1씩 더하며 생기는 끝자리를 지운다
    const rounded = Math.round(Math.min(Math.max(next, from), to) / step) * step
    const clean = Number(rounded.toFixed(3))
    if (clean !== value) onChange(clean)
  }
  const drag = (event: PointerEvent) => {
    const box = track.current?.getBoundingClientRect()
    if (box) put(from + ((event.clientX - box.left) / box.width) * (to - from))
  }
  return (
    <button
      type="button"
      ref={own}
      class={dim ? 'setting dimmed' : 'setting'}
      role="slider"
      aria-label={saySetting(id)}
      aria-valuemin={from}
      aria-valuemax={to}
      aria-valuenow={value}
      aria-valuetext={typeof shown === 'string' ? shown : undefined}
      data-tap={silent ? 'none' : undefined}
      onClick={(event) => event.detail === 0 && onEnter?.()}
      onKeyDown={sideways((by) => put(value + by * step))}
    >
      <Name id={id} />
      <span class="value slide" style={{ '--at': (value - from) / (to - from) }}>
        <span
          class="track"
          ref={track}
          onPointerDown={(event) => {
            if (event.button !== 0) return
            dragging.current = true
            if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId)
            drag(event)
          }}
          onPointerMove={(event) => dragging.current && drag(event)}
          onPointerUp={() => {
            dragging.current = false
          }}
          onPointerCancel={() => {
            dragging.current = false
          }}
        >
          <i class="line" />
          <i class="filled" />
          <i class="wedge" />
        </span>
        <output>{shown}</output>
      </span>
    </button>
  )
}
