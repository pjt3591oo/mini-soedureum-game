// 0.5초 누르고 있어야 듣는 단추(01의 12.4절 분해, 17.2절 선택). 되돌릴 수 없는 일에만 쓴다.
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { type TapSound, tapSound } from './tapSound.ts'

const HOLD_MS = 500
const PRESS_CODES = ['Enter', 'NumpadEnter', 'Space']

export function HoldButton({
  class: name,
  locked = false,
  ms = HOLD_MS,
  code,
  tap,
  onHold,
  children,
}: {
  class?: string
  /** 지금은 할 수 없다. 까닭을 읽을 수 있게 포커스는 받는다 */
  locked?: boolean
  /** 누르고 있어야 하는 시간 */
  ms?: number
  /** 포커스가 없어도 이 키를 누르고 있으면 듣는다 */
  code?: string
  /** 다 눌렀을 때 낼 소리. 주면 떼는 소리는 내지 않는다 */
  tap?: TapSound
  onHold(): void
  children: ComponentChildren
}) {
  const [holding, setHolding] = useState(false)
  const timer = useRef(0)
  /** 누른 쪽. 키로 누르는 동안 마우스가 스쳐 지나가도 끊기지 않는다 */
  const by = useRef<'pointer' | 'key' | null>(null)
  const latest = useRef(onHold)
  latest.current = onHold

  const release = () => {
    by.current = null
    clearTimeout(timer.current)
    setHolding(false)
  }
  const releaseBy = (from: 'pointer' | 'key') => () => {
    if (by.current === from) release()
  }
  const press = (from: 'pointer' | 'key') => {
    if (locked) return
    by.current = from
    clearTimeout(timer.current)
    setHolding(true)
    timer.current = window.setTimeout(() => {
      setHolding(false)
      latest.current()
      if (tap) tapSound(tap)
    }, ms)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const keys = useRef({ press, release })
  keys.current = { press, release }
  useEffect(() => {
    if (!code) return
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== code || event.ctrlKey || event.altKey || event.metaKey) return
      if (event.type === 'keyup') keys.current.release()
      else if (!event.repeat) keys.current.press('key')
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [code])
  // 누르고 있는 사이에 잠기면 멈춘다
  useEffect(() => {
    if (!locked) return
    clearTimeout(timer.current)
    setHolding(false)
  }, [locked])

  return (
    <button
      type="button"
      class={['hold', name, holding && 'holding'].filter(Boolean).join(' ')}
      style={{ '--hold': `${ms}ms` }}
      aria-disabled={locked}
      data-tap={tap && 'none'}
      onPointerDown={(event) => event.button === 0 && press('pointer')}
      onPointerUp={releaseBy('pointer')}
      onPointerLeave={releaseBy('pointer')}
      onPointerCancel={releaseBy('pointer')}
      onKeyDown={(event) => !event.repeat && PRESS_CODES.includes(event.code) && press('key')}
      onKeyUp={releaseBy('key')}
      onBlur={release}
    >
      {children}
      <i class="hold-fill" />
    </button>
  )
}
