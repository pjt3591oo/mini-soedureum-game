// 오른쪽 상세의 틀. 다 보이지 않으면 아래 끝에 화살촉을 띄우고, 휠이나 Page Up·Down으로 굴린다.
import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

/** 이만큼은 남아도 다 보인 것으로 친다(px) */
const SLACK = 4

export function Card({ children }: { children: ComponentChildren }) {
  const root = useRef<HTMLDivElement>(null)
  const [more, tell] = useState(false)
  const measure = () => {
    const card = root.current
    if (card) tell(card.scrollHeight - card.clientHeight - card.scrollTop > SLACK)
  }
  // 고른 것이 바뀌면 높이도 바뀐다
  useLayoutEffect(measure)
  useEffect(() => {
    const onKey = ({ code }: KeyboardEvent) => {
      const step = code === 'PageDown' ? 1 : code === 'PageUp' ? -1 : 0
      const card = root.current
      if (step && card) card.scrollBy({ top: step * card.clientHeight * 0.8 })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div class={more ? 'card has-more' : 'card'} ref={root} onScroll={measure}>
      {children}
      <i class="card-more" aria-hidden="true">
        <svg viewBox="0 0 24 10" aria-hidden="true">
          <path d="M3 1 L12 8 L21 1" fill="none" stroke="currentColor" stroke-width="2" />
        </svg>
      </i>
    </div>
  )
}
