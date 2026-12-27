import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'

import { moveFocus } from './focus.ts'

export interface MenuItem {
  label: string
  onSelect(): void
}

interface MenuProps {
  items: readonly MenuItem[]
  /** 한 단계 뒤로. 없으면 닫을 수 없는 화면이다 */
  onBack?: () => void
  backCodes?: readonly string[]
  /** 싸우다가 저절로 열린 화면이다. 처음 잠깐은 고르는 키를 듣지 않는다 */
  guarded?: boolean
  children?: ComponentChildren
  /** 단추들보다 먼저 놓을 것. 가로로 놓인 묶음은 `data-row`를 단다 */
  above?: ComponentChildren
  /** 처음 포커스를 둘 단추 */
  first?: number
}

const STEPS: Readonly<Record<string, number>> = {
  ArrowUp: -1,
  ArrowLeft: -1,
  KeyW: -1,
  KeyA: -1,
  ArrowDown: 1,
  ArrowRight: 1,
  KeyS: 1,
  KeyD: 1,
}

/** 화면이 열린 뒤 이만큼은 고르는 키를 듣지 않는다. 구르던 Space가 단추를 누르지 않게 한다 */
const GUARD_MS = 400

/**
 * 세로로 놓인 단추들(06의 13.3절). 첫 항목에 포커스를 두고 밖으로 새지 않게 한다.
 * 빈 곳을 눌러 포커스를 잃어도 듣도록 창에서 키를 받는다.
 */
export function Menu({
  items,
  onBack,
  backCodes = [],
  guarded = false,
  children,
  above,
  first = 0,
}: MenuProps) {
  const list = useRef<HTMLDivElement>(null)
  const latest = useRef({ onBack, backCodes })
  latest.current = { onBack, backCodes }

  useEffect(() => {
    const buttons = () => [...(list.current?.querySelectorAll('button') ?? [])]
    buttons()[first]?.focus()
    const opened = performance.now()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const { code } = event
      const all = buttons()
      const at = all.indexOf(document.activeElement as HTMLButtonElement)
      const step = code === 'Tab' ? (event.shiftKey ? -1 : 1) : STEPS[code]
      if (step !== undefined) {
        event.preventDefault()
        moveFocus(all, at, code, step)?.focus()
      } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
        // 브라우저에 맡기면 누르고 있는 동안 되풀이해 눌린다
        event.preventDefault()
        const early = guarded && performance.now() - opened < GUARD_MS
        if (!event.repeat && !early) (all[at] ?? all[0])?.click()
      } else if (latest.current.backCodes.includes(code) && !event.repeat) {
        event.preventDefault()
        latest.current.onBack?.()
      }
    }
    // Space는 뗄 때 단추를 누른다. 위에서 이미 눌렀다
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [guarded, first])

  return (
    <div class="menu" ref={list}>
      {above}
      {items.map(({ label, onSelect }) => (
        <button type="button" key={label} onClick={onSelect}>
          {label}
        </button>
      ))}
      {children}
    </div>
  )
}
