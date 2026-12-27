// 일시 정지 화면의 음소거와 전체, 갈래별 음량(01의 17.5절). Menu의 자식으로 넣으면 다른 단추처럼 키로 옮겨 다닌다.
import type { ReadonlySignal } from '@preact/signals'
import { STRINGS_KO } from '../data/strings.ko.ts'
import './soundControl.css'
import { format } from './text.tsx'

const LEVELS = ['master', 'sfx', 'ambience', 'music', 'ui'] as const
export type SoundLevel = (typeof LEVELS)[number]
/** 음량은 모두 0~1 */
export type SoundLevels = Readonly<Record<SoundLevel, number>> & { readonly muted: boolean }

export interface SoundControlProps {
  sound: ReadonlySignal<SoundLevels>
  /** `changed`는 방금 고친 음량이다. 음소거면 전체다 */
  onChange(next: SoundLevels, changed: SoundLevel): void
  /** 전체와 음소거만 보인다. 갈래는 설정에 있다 */
  brief?: boolean
}

const NAMES = {
  master: 'ui.sound',
  sfx: 'ui.sound.sfx',
  ambience: 'ui.sound.ambience',
  music: 'ui.sound.music',
  ui: 'ui.sound.ui',
} as const

/** 0부터 10까지의 칸 */
const STEPS = 10

export function SoundControl({ sound, onChange, brief = false }: SoundControlProps) {
  const now = sound.value
  const { muted } = now
  return (
    <div class="sounds">
      {(brief ? LEVELS.slice(0, 1) : LEVELS).map((level) => {
        const step = Math.round(now[level] * STEPS)
        const name = STRINGS_KO[NAMES[level]].text
        const move = (by: number) => () => {
          const next = Math.min(STEPS, Math.max(0, step + by)) / STEPS
          onChange({ ...now, [level]: next, muted: false }, level)
        }
        return (
          // biome-ignore lint/a11y/useSemanticElements: fieldset은 flex 배치와 테두리를 되돌려야 한다
          <div class="sound" role="group" aria-label={name} data-row={`sound.${level}`} key={level}>
            <button
              type="button"
              aria-label={`${name}: ${STRINGS_KO['ui.soundDown'].text}`}
              onClick={move(-1)}
            >
              −
            </button>
            <output class={muted ? 'muted' : undefined}>
              {muted && level === 'master'
                ? STRINGS_KO['ui.muted'].text
                : format('ui.level', name, step * STEPS)}
            </output>
            <button
              type="button"
              aria-label={`${name}: ${STRINGS_KO['ui.soundUp'].text}`}
              onClick={move(1)}
            >
              +
            </button>
            {level === 'master' && (
              <button
                type="button"
                class="mute"
                onClick={() => onChange({ ...now, muted: !muted }, level)}
              >
                {STRINGS_KO[muted ? 'ui.unmute' : 'ui.mute'].text}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
