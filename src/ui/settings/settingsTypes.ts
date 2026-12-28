// 설정 화면이 읽고 바꾸는 값. 모양은 app/settings.ts의 `Settings`와 같고 저장은 app이 한다.
import type { ReadonlySignal } from '@preact/signals'
import type { CameraDistance } from '../../shared/camera.ts'
import type { SoundLevel, SoundLevels } from '../soundControl.tsx'

export interface SettingsValues {
  display: {
    gamma: number
    readable: boolean
    quality: 'low' | 'medium' | 'high'
    fullscreen: boolean
    cameraDistance: CameraDistance
    colorAid: 'off' | 'redGreen' | 'blueYellow'
  }
  motion: { shake: number; cursorLead: boolean; hitFlash: number; slowmoLook: boolean }
  controls: {
    bindings: Readonly<Record<string, string>>
    chargeToggle: boolean
    assist: boolean
  }
  view: {
    uiScale: number
    cursorSize: 1 | 2 | 3
    cursorContrast: boolean
    hudDetail: boolean
    miniMap: 'off' | 'small' | 'large'
    guideLights: boolean
  }
  sound: SoundLevels
}
export type SettingsGroup = keyof SettingsValues

/** 위에 덮는 화면. `light`는 첫 실행의 안내, `brightness`는 밝기 맞춤이다 */
export type Panel = 'none' | 'light' | 'settings' | 'brightness' | 'licenses'

/** app이 만들어 준다. 바꾸면 바로 적용하고 저장한다 */
export interface OptionsUi {
  values: ReadonlySignal<SettingsValues>
  panel: ReadonlySignal<Panel>
  fullscreen: ReadonlySignal<boolean>
  /** 저장하지 못했다. 이번에만 듣는다 */
  unsaved: ReadonlySignal<boolean>
  set<Group extends SettingsGroup>(group: Group, patch: Partial<SettingsValues[Group]>): void
  /** 그 음량을 고치고 짧은 소리를 들려준다 */
  setSound(next: SoundLevels, changed: SoundLevel): void
  /** 줄 수 없는 키면 false, 맞바꿨으면 키를 내준 동작이다 */
  bind(action: string, code: string): false | { swapped: string | null }
  reset(): void
  toggleFullscreen(): void
  /** 본 안내의 이름 */
  seenHints(): readonly string[]
  open(panel: Exclude<Panel, 'none'>): void
  /** 지금 화면을 닫고 온 데로 돌아간다 */
  close(): void
}
