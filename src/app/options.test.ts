import { signal } from '@preact/signals'
import { expect, test, vi } from 'vitest'
import type { RenderSettings } from '../render/types.ts'
import { createOptions } from './options.ts'
import { loadSettings, SETTINGS_KEY } from './settings.ts'

function open({ saved = null, isPlay = true }: { saved?: object | null; isPlay?: boolean } = {}) {
  const kept = new Map<string, string>(saved ? [[SETTINGS_KEY, JSON.stringify(saved)]] : [])
  const store = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, text: string) => void kept.set(key, text),
  }
  const element = () => ({ style: { setProperty: vi.fn() }, dataset: {} }) as unknown as HTMLElement
  const look = { gamma: 1, readable: false } as RenderSettings
  const parts = {
    ...{ store, isPlay, look, canvas: element(), root: element(), command: vi.fn() },
    ...{ seenHints: () => [], fullscreen: signal(false), toggleFullscreen: vi.fn() },
  }
  const listeners = {
    renderer: { setQuality: vi.fn(async () => {}), applySettings: vi.fn() },
    input: { configure: vi.fn() },
    audio: { setVolume: vi.fn(), preview: vi.fn() },
  }
  const options = createOptions(parts)
  options.attach(listeners)
  return { ...parts, ...listeners, options, ui: options.ui }
}

test('바꾸면 바로 적용하고 저장한다', () => {
  const { ui, look, store, renderer, root, command, input } = open()
  ui.set('display', { gamma: 1.2, quality: 'low', colorAid: 'redGreen' })
  expect(look).toMatchObject({ gamma: 1.2, colorAid: 'redGreen' })
  expect(renderer.setQuality).toHaveBeenCalledExactlyOnceWith('low')
  ui.set('view', { uiScale: 1.5, hudDetail: true })
  expect(root.style.setProperty).toHaveBeenLastCalledWith('--ui-scale', '1.5')
  expect(root.dataset.hudDetail).toBe('on')
  ui.set('controls', { assist: true, chargeToggle: true })
  expect(command).toHaveBeenCalledExactlyOnceWith({ type: 'setAssist', on: true })
  expect(input.configure).toHaveBeenLastCalledWith(expect.objectContaining({ chargeToggle: true }))
  expect(loadSettings(store)).toEqual(ui.values.value)
})

test('키를 바꾸면 화면의 이름도 바뀐다', () => {
  const { ui, options } = open()
  expect(ui.bind('roll', 'KeyF')).toEqual({ swapped: 'use' })
  expect(options.labels.value).toMatchObject({ roll: 'F', use: 'Space' })
  expect(ui.bind('roll', 'Escape')).toBe(false)
  ui.bind('pause', 'KeyO')
  expect(options.pauseCodes()).toEqual(['Escape', 'KeyO'])
})

test('첫 실행은 빛 안내, 첫 시작은 밝기 맞춤을 한 번씩만 거친다', () => {
  const { ui, options, store } = open()
  expect(ui.panel.value).toBe('light')
  ui.open('settings')
  ui.close()
  expect(ui.panel.value).toBe('light')
  ui.close()
  expect(ui.panel.value).toBe('none')
  const go = vi.fn()
  options.afterBrightness(go)
  expect(ui.panel.value).toBe('brightness')
  expect(go).not.toHaveBeenCalled()
  ui.close()
  expect(go).toHaveBeenCalledOnce()
  options.afterBrightness(go)
  expect(go).toHaveBeenCalledTimes(2)
  expect(open({ saved: loadSettings(store) }).ui.panel.value).toBe('none')
})

test('기본값으로 되돌려도 본 안내는 다시 뜨지 않는다', () => {
  const { ui } = open({
    saved: { display: { gamma: 1.3 }, seen: { light: true, brightness: true } },
  })
  ui.reset()
  expect(ui.values.value.display).toMatchObject({ gamma: 1 })
  expect(loadSettings({ getItem: () => null, setItem() {} }).display).toEqual(
    ui.values.value.display,
  )
  expect(ui.values.value).toMatchObject({ seen: { light: true, brightness: true } })
})

test('시험 장면은 저장된 화면 설정을 따르지 않고 안내도 띄우지 않는다', () => {
  const { ui, look, command } = open({
    isPlay: false,
    saved: { display: { gamma: 1.3 }, controls: { assist: true } },
  })
  expect(look.gamma).toBe(1)
  expect(command).not.toHaveBeenCalled()
  expect(ui.panel.value).toBe('none')
})
