// 엔딩의 화면(01의 15.2·17.2절, 04의 15.1절): 멈춘 안뜰의 표식 하나, 도면으로 물러나는 연출, 결과.
import { useEffect, useRef, useState } from 'preact/hooks'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { EndingStep } from '../../shared/types.ts'
import { Menu } from '../menu.tsx'
import { BellGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import type { KeyLabels } from '../text.tsx'
import { createDrawing, type DrawingPlan } from './drawing.ts'
import { ALL_BELLS, ENDING_TIMES, RITUAL_TIMES } from './drawingTime.ts'
import './ending.css'

export interface EndingResult {
  /** 이번에 함께 운 곁종 */
  bells: number
  best: number
  playTicks: number
  /** off: 저장하지 않는 회차다. stopped: 다른 탭이 저장해 이 탭의 저장이 멈췄다 */
  record: 'saved' | 'failed' | 'off' | 'stopped'
}

const PROMPTS = {
  quench: { key: 'use', line: 'ending.quench' },
  strike: { key: 'light', line: 'ending.strike' },
} as const

/** 화면에 하나만 남는 표식. 바꾼 키를 보인다 */
export function EndingPrompt({ step, labels }: { step: EndingStep; labels: KeyLabels }) {
  if (step !== 'quench' && step !== 'strike') return null
  const { key, line } = PROMPTS[step]
  return (
    <p key={step} class="notice plate ending-prompt">
      <kbd>{labels[key]}</kbd>
      {say(line)}
    </p>
  )
}

/** 창이 가려졌거나 포커스를 잃었으면 소리도 멈춘다. 그림의 시계도 함께 멈춘다 */
const isAway = () => document.hidden || !document.hasFocus()
/** 창이 멈췄다 돌아온 긴 프레임은 이만큼만 흐른 것으로 본다(초). 느린 기기에서 화음보다 뒤처지지 않을 만큼 길다 */
const LONGEST = 0.5

function useDrawing(plan: DrawingPlan, end: number, onEnd: () => void) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef(onEnd)
  latest.current = onEnd
  useEffect(() => {
    const target = canvas.current
    if (!target) return
    const { clock } = plan
    const drawing = createDrawing(target, plan)
    let isStale = true
    const refit = () => {
      drawing.resize(target.clientWidth, target.clientHeight, window.devicePixelRatio)
      isStale = true
    }
    refit()
    window.addEventListener('resize', refit)
    let isOver = false
    let before = performance.now()
    let request = 0
    const onFrame = (now: number) => {
      const passed = Math.min(Math.max((now - before) / 1000, 0), LONGEST)
      before = now
      const moves = clock.seconds < end && !isAway()
      if (moves) clock.seconds = Math.min(clock.seconds + passed, end)
      // 다 물든 뒤에는 창의 크기가 바뀔 때만 다시 그린다
      if (moves || isStale) drawing.paint(clock.seconds)
      isStale = false
      if (clock.seconds >= end && !isOver) {
        isOver = true
        latest.current()
      }
      request = requestAnimationFrame(onFrame)
    }
    request = requestAnimationFrame(onFrame)
    return () => {
      cancelAnimationFrame(request)
      window.removeEventListener('resize', refit)
    }
  }, [plan, end])
  return canvas
}

export function EndingScreen({
  plan,
  result,
  onEcho,
  onAgain,
  onTitle,
}: {
  plan: DrawingPlan
  result: EndingResult
  /** 저장된 데서 되울림의 1단계를 연다 */
  onEcho(): void
  onAgain(): void
  onTitle(): void
}) {
  const [isOver, finish] = useState(plan.clock.seconds >= ENDING_TIMES.dawned)
  const canvas = useDrawing(plan, ENDING_TIMES.dawned, () => finish(true))
  return (
    <div class="drawing">
      <figure aria-hidden="true">
        <canvas ref={canvas} />
      </figure>
      {isOver && (
        <ResultPanel result={result} onEcho={onEcho} onAgain={onAgain} onTitle={onTitle} />
      )}
    </div>
  )
}

const COUNT = Array.from({ length: ALL_BELLS }, (_, i) => i)

function ResultPanel({
  result: { bells, best, playTicks, record },
  onEcho,
  onAgain,
  onTitle,
}: {
  result: EndingResult
  onEcho(): void
  onAgain(): void
  onTitle(): void
}) {
  const seconds = Math.floor(playTicks / TICKS_PER_SEC)
  const clock = say(
    'clear.minutes',
    Math.floor(seconds / 60),
    String(seconds % 60).padStart(2, '0'),
  )
  return (
    <main class="screen ending-result">
      <section class="sheet">
        <h2>{say('ending.title')}</h2>
        <div class="bells" aria-hidden="true">
          {COUNT.map((i) => (
            <i key={i} class={i < bells ? 'rung' : ''}>
              <BellGlyph />
            </i>
          ))}
        </div>
        <dl>
          <div class="grade">
            <dt>{say('ending.together')}</dt>
            <dd>{say('ending.count', bells, ALL_BELLS)}</dd>
          </div>
          <div>
            <dt>{say('clear.time')}</dt>
            <dd>{clock}</dd>
          </div>
          <div>
            <dt>{say('ending.best')}</dt>
            <dd>{say('ending.count', best, ALL_BELLS)}</dd>
          </div>
        </dl>
        {record !== 'saved' && <p class="trouble">{say(`ending.${record}`)}</p>}
        <Menu
          guarded
          items={[
            // 엔딩을 본 기록이 남아야 되울림이 열린다
            ...(record === 'saved' ? [{ label: say('ending.echo'), onSelect: onEcho }] : []),
            { label: say('ui.continue'), onSelect: onAgain },
            { label: say('ui.toTitle'), onSelect: onTitle },
          ]}
        />
        <p class="small">
          {record === 'saved' && (
            <>
              {say('ending.echoHelp')}
              <br />
            </>
          )}
          {say('ending.again')}
          {bells < ALL_BELLS && (
            <>
              <br />
              {say('ending.left')}
            </>
          )}
        </p>
      </section>
    </main>
  )
}

/** 이보다 일찍 누른 것은 문을 치던 손이다(초) */
const SKIP_FROM = RITUAL_TIMES.out

/** 쐐기를 박은 뒤. 도면으로 물러나 둑의 빗금이 지워지는 것을 보이고 돌아온다. 누르면 바로 닫는다 */
export function RitualScreen({ plan, onClose }: { plan: DrawingPlan; onClose(): void }) {
  const canvas = useDrawing(plan, RITUAL_TIMES.end, onClose)
  useEffect(() => {
    const skip = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.repeat || event.metaKey || event.ctrlKey)) return
      if (plan.clock.seconds < SKIP_FROM) return
      plan.clock.seconds = Math.max(plan.clock.seconds, RITUAL_TIMES.back)
    }
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)
    return () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [plan])
  return (
    <div class="drawing">
      <figure aria-hidden="true">
        <canvas ref={canvas} />
      </figure>
    </div>
  )
}
