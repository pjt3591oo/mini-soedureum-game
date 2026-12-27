// 처음 켰을 때의 화면 둘. 빛에 예민한 사람에게 먼저 알리고, 시작하기 전에 밝기를 맞춘다(01의 17.6절, 04의 5.5절).
import { useRef } from 'preact/hooks'
import { Menu } from '../menu.tsx'
import { useNearFocus } from '../useNearFocus.ts'
import './settings.css'
import { Slide } from './settingsScreen.tsx'
import { saySetting } from './settingsStrings.ko.ts'
import type { OptionsUi } from './settingsTypes.ts'

/** 낮춰 시작할 때의 섬광과 흔들림 */
const SOFT = { hitFlash: 0.3, shake: 0.3 } as const

export function LightScreen({ options }: { options: OptionsUi }) {
  return (
    <main class="screen solid light-notice">
      <h2>{saySetting('light.title')}</h2>
      <p>{saySetting('light.first')}</p>
      <p>{saySetting('light.second')}</p>
      <p class="dim">{saySetting('light.third')}</p>
      <Menu
        items={[
          { label: saySetting('light.go'), onSelect: options.close },
          {
            label: saySetting('light.soft'),
            onSelect() {
              options.set('motion', SOFT)
              options.close()
            },
          },
          { label: saySetting('light.settings'), onSelect: () => options.open('settings') },
        ]}
        onBack={options.close}
        backCodes={['Escape']}
      />
    </main>
  )
}

/** 04의 5.5절: 바탕의 명도 4에 8, 17, 26 */
const GROUND = 4
const BELLS = [8, 17, 26] as const
/** 게임 화면의 마지막 패스와 같은 식으로 밝힌다 */
const lit = (value: number, gamma: number) => {
  const shown = 255 * (value / 255) ** (1 / gamma)
  return `rgb(${[shown, shown, shown].map((each) => each.toFixed(2)).join(' ')})`
}

export function BrightnessScreen({ options }: { options: OptionsUi }) {
  const root = useRef<HTMLDivElement>(null)
  const { gamma } = options.values.value.display
  const put = (next: number) => options.set('display', { gamma: next })
  useNearFocus(root, { backCodes: ['Escape'], onBack: options.close })
  return (
    <main class="screen brightness" style={{ background: lit(GROUND, gamma) }}>
      <div class="bells" aria-hidden="true">
        {BELLS.map((value) => (
          <svg key={value} aria-hidden="true" viewBox="0 0 160 200">
            <path
              fill={lit(value, gamma)}
              d="M64 6 L96 6 L100 24 L122 40 L132 104 L156 150 L156 164 L4 164 L4 150 L28 104 L38 40 L60 24 Z M66 174 L94 174 L94 194 L66 194 Z"
            />
          </svg>
        ))}
      </div>
      <div class="brightness-foot" ref={root}>
        <p>{saySetting('brightness.guide')}</p>
        <Slide
          id="display.gamma"
          value={gamma}
          from={0.8}
          to={1.4}
          step={0.05}
          shown={gamma.toFixed(2)}
          autofocus
          onEnter={options.close}
          onChange={put}
        />
        <div class="brightness-go">
          <button type="button" onClick={options.close}>
            {saySetting('brightness.done')}
          </button>
          <button type="button" onClick={() => put(1)}>
            {saySetting('brightness.base')}
          </button>
          <button
            type="button"
            data-tap="back"
            onClick={() => {
              put(1)
              options.close()
            }}
          >
            {saySetting('brightness.skip')}
          </button>
        </div>
        <p class="dim">{saySetting('brightness.keys')}</p>
      </div>
    </main>
  )
}
