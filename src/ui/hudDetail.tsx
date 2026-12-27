// 'HUD 상세 표시'(01의 17.5절, 04의 14.2절)의 피해 숫자와, 계기에 거는 색각 보정.
import { type ReadonlySignal, signal } from '@preact/signals'
import { COLOR_AIDS } from '../data/colorAid.ts'
import type { SimEvent, Vec2 } from '../shared/types.ts'
import { CAMERA } from './bridge.ts'
import './hudDetail.css'
import type { SettingsValues } from './settings/settingsTypes.ts'

/** 숫자가 떠 있는 시간(ms)과 한꺼번에 띄울 수 */
const SHOW_MS = 600
const MAX = 12
/** 머리 위(m) */
const HEAD = 2

interface HitNumber {
  key: number
  text: string
  critical: boolean
  /** 화면의 백분율 */
  x: number
  y: number
  until: number
}

/** 주시점에서 (dx, dz) 떨어지고 `up`만큼 높은 점이 화면의 어디인가. 백분율이다 */
export function spotOf(dx: number, dz: number, up: number, distance: number, aspect: number) {
  const right = (dx + dz) * Math.SQRT1_2
  const away = (dx - dz) * Math.SQRT1_2
  const [cos, sin] = [Math.cos(CAMERA.pitch), Math.sin(CAMERA.pitch)]
  const reach = CAMERA.slope * Math.max(distance + away * cos - up * sin, 1)
  return {
    x: 50 + (50 * right) / reach / aspect,
    y: 50 - (50 * (away * sin + up * cos)) / reach,
  }
}

export function createHitNumbers(isOn: () => boolean) {
  const shown = signal<readonly HitNumber[]>([])
  let count = 0
  return {
    /** 프레임마다 부른다. `focus`는 카메라가 보는 땅이다 */
    update(
      events: readonly SimEvent[],
      { focus, distance, aspect }: { focus: Readonly<Vec2>; distance: number; aspect: number },
      now: number,
    ) {
      const old = shown.value
      if (!isOn()) {
        if (old.length > 0) shown.value = []
        return
      }
      const fresh: HitNumber[] = []
      for (const event of events) {
        if (event.type !== 'hitLanded' || event.damage < 0.5) continue
        count += 1
        // 한자리에 겹치지 않게 차례로 조금씩 비켜 놓는다
        const { x, y } = spotOf(event.x - focus.x, event.z - focus.z, HEAD, distance, aspect)
        fresh.push({
          ...{ key: count, critical: event.critical, until: now + SHOW_MS },
          ...{ x: x + ((count % 3) - 1) * 1.6, y: y - (count % 2) * 1.8 },
          text: String(Math.round(event.damage)),
        })
      }
      if (fresh.length === 0 && !old.some(({ until }) => until <= now)) return
      shown.value = [...old.filter(({ until }) => until > now), ...fresh].slice(-MAX)
    },
    View() {
      if (shown.value.length === 0) return null
      return (
        <div class="hit-numbers" aria-hidden="true">
          {shown.value.map(({ key, text, critical, x, y }) => (
            <b
              key={key}
              class={critical ? 'critical' : undefined}
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              {text}
            </b>
          ))}
        </div>
      )
    },
  }
}

/** `hudDetail.css`가 켜졌을 때만 계기에 건다. 게임 화면은 마지막 패스가 따로 보정한다 */
export function ColorAidFilter({ values }: { values: ReadonlySignal<SettingsValues> }) {
  const aid = values.value.display.colorAid
  if (aid === 'off') return null
  const m = COLOR_AIDS[aid]
  const rows = [0, 3, 6].map((at) => `${m[at]} ${m[at + 1]} ${m[at + 2]} 0 0`)
  return (
    <svg aria-hidden="true" class="color-aid">
      <filter id="color-aid" color-interpolation-filters="sRGB">
        <feColorMatrix type="matrix" values={`${rows.join(' ')} 0 0 0 1 0`} />
      </filter>
    </svg>
  )
}
