// 칸이 가로세로로 놓인 화면의 키. 규칙은 menu.tsx와 같고 방향키만 놓인 자리를 따른다.
import type { RefObject } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { DIRECTIONS, type Direction, nearestBox } from './nearFocus.ts'

interface NearFocus {
  /** 화면을 연 키와 Esc. Tab으로 연 화면에서는 Tab도 닫는다 */
  backCodes: readonly string[]
  onBack(): void
  /** 놓인 자리와 다르게 보낼 곳. 없으면 undefined다 */
  detour?(from: HTMLElement, direction: Direction): HTMLElement | null | undefined
}

export function useNearFocus(root: RefObject<HTMLElement | null>, props: NearFocus): void {
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    const buttons = () => [...(root.current?.querySelectorAll('button') ?? [])]
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const { code } = event
      const { backCodes, onBack, detour } = latest.current
      const all = buttons()
      const at = all.indexOf(document.activeElement as HTMLButtonElement)
      const direction = DIRECTIONS[code]
      if (backCodes.includes(code)) {
        event.preventDefault()
        if (!event.repeat) onBack()
      } else if (code === 'Tab') {
        event.preventDefault()
        const step = event.shiftKey ? -1 : 1
        all[at < 0 ? 0 : (at + step + all.length) % all.length]?.focus()
      } else if (direction) {
        event.preventDefault()
        const other = at < 0 ? undefined : detour?.(all[at], direction)
        const boxes = all.map((each) => each.getBoundingClientRect())
        ;(other ?? all[nearestBox(boxes, at, direction)])?.focus()
      } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
        // 브라우저에 맡기면 누르고 있는 동안 되풀이해 눌린다
        event.preventDefault()
        if (!event.repeat) all[at]?.click()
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
  }, [root])
}
