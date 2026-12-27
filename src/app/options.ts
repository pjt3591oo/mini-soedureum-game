// 설정을 들고 있으면서 바뀌는 대로 화면, 입력, 소리, sim에 적용하고 저장한다(01의 17.5절).
import { computed, type ReadonlySignal, signal } from '@preact/signals'
import type { GameAudio } from '../audio/audio.ts'
import { type ActionId, DEFAULT_BINDINGS, FIXED_PAUSE } from '../input/bindings.ts'
import type { Input } from '../input/input.ts'
import type { Renderer, RenderSettings } from '../render/types.ts'
import type { MenuCommand } from '../shared/types.ts'
import { keyName } from '../ui/settings/keyNames.ts'
import type { OptionsUi, Panel } from '../ui/settings/settingsTypes.ts'
import type { KeyLabels } from '../ui/text.tsx'
import { cursorOf } from './cursor.ts'
import { loadSettings, parseSettings, rebind, type Settings, saveSettings } from './settings.ts'
import type { Store } from './storage.ts'

export interface OptionParts {
  store: Store
  /** 사람이 하는 게임이다. 시험 장면은 주소로 고른 것만 쓰고 저장된 화면 설정을 따르지 않는다 */
  isPlay: boolean
  look: RenderSettings
  canvas: HTMLElement
  /** `--ui-scale` 같은 것을 적을 뿌리 */
  root: HTMLElement
  command(command: MenuCommand): void
  seenHints(): readonly string[]
  fullscreen: ReadonlySignal<boolean>
  toggleFullscreen(): void
}

/** 설정을 듣는 것들. 만들어진 뒤에 잇는다 */
export interface OptionListeners {
  renderer: Pick<Renderer, 'setQuality' | 'applySettings'>
  input: Pick<Input, 'configure'>
  audio: Pick<GameAudio, 'setVolume' | 'preview'>
}

export interface Options {
  ui: OptionsUi
  settings: ReadonlySignal<Settings>
  /** 동작마다의 키 이름 */
  labels: ReadonlySignal<KeyLabels>
  /** 일시 정지로 여닫는 키 */
  pauseCodes(): readonly string[]
  attach(listeners: OptionListeners): void
  /** 덮은 화면을 모두 걷는다. 그래픽 연결이 끊기는 것처럼 급한 때에 쓴다 */
  dismiss(): void
  /** 밝기를 맞춘 적이 없으면 맞춘 뒤에, 있으면 바로 부른다 */
  afterBrightness(go: () => void): void
}

export function createOptions(parts: OptionParts): Options {
  const { store, isPlay, look, canvas, root } = parts
  const settings = signal(loadSettings(store))
  /** 맨 뒤가 지금 보이는 화면이다 */
  const panels = signal<readonly Panel[]>(isPlay && !settings.value.seen.light ? ['light'] : [])
  const unsaved = signal(false)
  let listeners: OptionListeners | null = null
  let waiting: (() => void) | null = null

  const applyLook = () => {
    const { display, motion } = settings.value
    look.gamma = display.gamma
    look.readable = display.readable
    look.colorAid = display.colorAid
    look.cameraDistance = display.cameraDistance
    look.shake = motion.shake
    look.cursorLead = motion.cursorLead
    look.hitFlash = motion.hitFlash
    look.slowmoLook = motion.slowmoLook
    listeners?.renderer.applySettings?.()
  }
  const applyView = () => {
    const { view, display } = settings.value
    root.style.setProperty('--ui-scale', String(view.uiScale))
    root.dataset.hudDetail = view.hudDetail ? 'on' : 'off'
    root.dataset.colorAid = display.colorAid
    canvas.style.cursor = cursorOf(view.cursorSize, view.cursorContrast)
  }
  const applyInput = () => {
    const { bindings, chargeToggle } = settings.value.controls
    listeners?.input.configure({ bindings, chargeToggle })
  }
  const keep = (next: Settings) => {
    settings.value = next
    const { status } = saveSettings(store, next)
    unsaved.value = status !== 'saved'
  }
  const see = (name: keyof Settings['seen']) => {
    const { seen } = settings.value
    if (!seen[name]) keep({ ...settings.value, seen: { ...seen, [name]: true } })
  }
  /** 달라진 것만 다시 적용한다. 품질을 바꾸면 셰이더를 새로 준비하고, 보조는 명령으로 기록에 남는다 */
  const change = (next: Settings) => {
    const was = settings.value
    keep(next)
    if (!isPlay) return
    applyLook()
    applyView()
    if (was.controls !== next.controls) applyInput()
    if (was.controls.assist !== next.controls.assist) {
      parts.command({ type: 'setAssist', on: next.controls.assist })
    }
    if (was.display.quality !== next.display.quality) {
      listeners?.renderer.setQuality(next.display.quality).catch(console.error)
    }
  }

  if (isPlay) {
    applyLook()
    applyView()
    if (settings.value.controls.assist) parts.command({ type: 'setAssist', on: true })
  }

  return {
    settings,
    labels: computed(() => {
      const codes = { ...settings.value.controls.bindings, aim: 'Mouse', escape: FIXED_PAUSE }
      return Object.fromEntries(Object.entries(codes).map(([id, code]) => [id, keyName(code)]))
    }),
    pauseCodes: () => [FIXED_PAUSE, settings.value.controls.bindings.pause],
    attach(next) {
      listeners = next
      if (!isPlay) return
      applyLook()
      applyInput()
    },
    dismiss() {
      panels.value = []
      waiting = null
    },
    afterBrightness(go) {
      if (settings.value.seen.brightness) return go()
      waiting = go
      panels.value = [...panels.value, 'brightness']
    },
    ui: {
      values: settings,
      panel: computed(() => panels.value[panels.value.length - 1] ?? 'none'),
      fullscreen: parts.fullscreen,
      unsaved,
      set(group, patch) {
        change({ ...settings.value, [group]: { ...settings.value[group], ...patch } })
      },
      setSound(next, changed) {
        keep({ ...settings.value, sound: { ...next } })
        listeners?.audio.setVolume(next)
        listeners?.audio.preview(changed)
      },
      bind(action, code) {
        const { controls } = settings.value
        if (!Object.hasOwn(DEFAULT_BINDINGS, action)) return false
        const given = rebind(controls.bindings, action as ActionId, code)
        if (!given) return false
        change({ ...settings.value, controls: { ...controls, bindings: given.bindings } })
        return { swapped: given.swapped }
      },
      reset() {
        const { seen } = settings.value
        change({ ...parseSettings(null), seen })
        listeners?.audio.setVolume(settings.value.sound)
      },
      toggleFullscreen() {
        const { display } = settings.value
        const fullscreen = !parts.fullscreen.value
        keep({ ...settings.value, display: { ...display, fullscreen } })
        parts.toggleFullscreen()
      },
      seenHints: parts.seenHints,
      open(panel) {
        panels.value = [...panels.value, panel]
      },
      close() {
        const closed = panels.value[panels.value.length - 1]
        panels.value = panels.value.slice(0, -1)
        if (closed === 'light') see('light')
        if (closed !== 'brightness') return
        see('brightness')
        const go = waiting
        waiting = null
        go?.()
      },
    },
  }
}
