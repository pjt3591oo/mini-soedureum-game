// 몰아치기의 계기(01의 8.9절, 04의 14.2절). 이어진 처치의 수, 단의 이름, 끊기기까지 남은 시간을 작은 지도 곁에 둔다.
// 끊기면 이번 기록과 이 회차의 가장 긴 기록을 잠깐 남긴다. 단은 그림과 못의 수로도 알린다.
import { batch, signal } from '@preact/signals'
import { SPREE } from '../data/spree.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { Art } from './art.tsx'
import { say } from './pondStrings.ko.ts'
import './spreeHud.css'

/** 이만큼 이어져야 뜬다. 하나둘 잡을 때마다 떴다 지지 않는다 */
const SHOW_FROM = 3
/** 끊긴 뒤 기록이 남는 시간(초) */
const AFTER_SECONDS = 3
/** 막대는 이만큼 나눠 줄어든다. 매 프레임 다시 그리지 않는다 */
const NOTCHES = 48
/** 단마다 켜지는 못. 첫 단에는 없다 */
const STUDS = [1, 2, 3, 4] as const
type Step = 0 | (typeof STUDS)[number]

/** 다음 단까지 남은 처치. 끝 단이면 null이다 */
export function nextStepIn(count: number): number | null {
  const next = SPREE.steps.find(({ from }) => from > count)
  return next ? next.from - count : null
}

export function createSpreeHud() {
  const hud = {
    count: signal(0),
    step: signal<Step>(0),
    left01: signal(0),
    /** 방금 끊긴 기록. 없으면 0이다 */
    ended: signal(0),
    best: signal(0),
  }
  let endedAt = Number.NEGATIVE_INFINITY

  return {
    hud,
    /** 프레임마다 부른다 */
    update(view: SimView, events: readonly SimEvent[]) {
      const { spree } = view.run ?? {}
      if (!spree) return
      const now = view.time.tick / TICKS_PER_SEC
      batch(() => {
        for (const event of events) {
          if (event.type !== 'spreeEnded') continue
          hud.ended.value = event.count
          endedAt = now
        }
        // 다시 이어졌거나 시간이 다 됐다
        if (spree.count >= SHOW_FROM || now - endedAt > AFTER_SECONDS || now < endedAt) {
          hud.ended.value = 0
        }
        hud.count.value = spree.count
        hud.step.value = spree.step as Step
        hud.best.value = spree.best
        hud.left01.value = Math.ceil((spree.left / SPREE.keepTicks) * NOTCHES) / NOTCHES
      })
    },
    View() {
      const ended = hud.ended.value
      if (ended > 0) {
        return (
          <div class="spree over plate" key="over">
            <p>{say('spree.over')}</p>
            <strong>{ended}</strong>
            <p class="best">
              {ended >= hud.best.value ? say('spree.newBest') : say('spree.best', hud.best.value)}
            </p>
          </div>
        )
      }
      if (hud.count.value < SHOW_FROM) return null
      const step = hud.step.value
      return (
        <div class="spree plate" data-step={step} key="on">
          <Art id={`spree.${step}`} />
          <strong key={step}>{hud.count.value}</strong>
          <p>
            {say(`spree.step${step}`)}
            <span class="studs">
              {STUDS.map((each) => (
                <i key={each} class={each <= step ? 'on' : undefined} />
              ))}
            </span>
          </p>
          <Left left01={hud.left01} />
        </div>
      )
    },
  }
}
export type SpreeHud = ReturnType<typeof createSpreeHud>

/** 막대만 자주 바뀌므로 따로 읽는다 */
const Left = ({ left01 }: { left01: { value: number } }) => (
  <div class="spree-left fr-gauge">
    <i style={{ '--fill': left01.value }} />
  </div>
)
