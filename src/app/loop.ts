// 60 Hz 고정 스텝 루프(06의 4.1절). 화면 주사율과 무관하게 sim을 1/60초씩 진행한다.
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { Command, MenuCommand, SimEvent } from '../shared/types.ts'
import type { Sim } from '../sim/sim.ts'
import type { SimView } from '../sim/view.ts'

/** 한 프레임에 따라잡는 틱의 상한. 넘친 시간은 버린다 */
const MAX_STEPS_PER_FRAME = 5
/** 이보다 긴 프레임은 창이 멈춰 있던 것으로 본다(T-36) */
const FRAME_GAP_MS = 250

export interface LoopParts {
  sim: Pick<Sim, 'step' | 'applyPaused' | 'drainEvents' | 'view'>
  input: {
    /** 이번 프레임의 입력을 모은다 */
    collect(): void
    /** 다음 틱의 명령. 순간 입력은 한 번만 내준다 */
    takeForTick(): readonly Command[]
  }
  /** 멈춘 동안 ui와 app이 쌓은 메뉴 명령을 비우며 돌려준다 */
  takeMenuCommands(): readonly MenuCommand[]
  /** 프레임마다 한 번. 이벤트가 없어도 부른다 */
  consume(view: SimView, events: readonly SimEvent[]): void
  draw(view: SimView, alpha: number): void
  /** 프레임 간격이 250 ms를 넘었다. 멈출지는 받는 쪽이 `pause`로 정한다 */
  onFrameGap(elapsedMs: number): void
  /** 둘레의 땅이 준비되지 않아 틱을 흘리지 않는다. 그리기는 계속한다 */
  isHeld?(): boolean
}

export interface Loop {
  readonly running: boolean
  resume(): void
  /** 누적기를 비우고 멈춘다. `alpha`는 남겨 화면이 튀지 않게 한다 */
  pause(): void
  /** rAF 콜백에서 부른다. `now`는 rAF가 준 시각(ms) */
  frame(now: number): void
  /** 멈춘 채 n틱을 진행하고 마지막 틱의 상태를 한 번 그린다. 디버그 API의 `step(n)` */
  advance(ticks: number): void
}

/** 멈춘 상태로 만든다 */
export function createLoop({
  sim,
  input,
  takeMenuCommands,
  consume,
  draw,
  onFrameGap,
  isHeld,
}: LoopParts): Loop {
  let running = false
  let last: number | null = null
  /** 아직 진행하지 않은 시간. 단위는 틱 */
  let accumulator = 0
  let alpha = 0

  const present = () => {
    consume(sim.view, sim.drainEvents())
    draw(sim.view, alpha)
  }

  return {
    get running() {
      return running
    },
    resume() {
      running = true
    },
    pause() {
      running = false
      accumulator = 0
    },
    frame(now) {
      const elapsed = last === null ? 0 : now - last
      last = now
      if (elapsed > FRAME_GAP_MS) {
        onFrameGap(elapsed)
        return
      }

      input.collect()
      if (running && isHeld?.()) {
        // 기다린 시간은 버린다. 틱을 건너뛰지 않으므로 결과는 그대로다
        accumulator = 0
      } else if (running) {
        accumulator = Math.min(accumulator + (elapsed * TICKS_PER_SEC) / 1000, MAX_STEPS_PER_FRAME)
        while (accumulator >= 1) {
          sim.step(input.takeForTick())
          accumulator -= 1
        }
        alpha = accumulator
      } else {
        const commands = takeMenuCommands()
        if (commands.length > 0) sim.applyPaused(commands)
      }
      present()
    },
    advance(ticks) {
      if (running) throw new Error('advance는 멈춘 상태에서만 쓴다')
      for (let i = 0; i < ticks; i++) sim.step(input.takeForTick())
      alpha = 1
      present()
    },
  }
}
