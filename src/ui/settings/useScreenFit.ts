// 배율을 키운 화면이 창을 넘으면 넘치지 않는 데까지 줄인다. 정비 화면의 틀과 같은 규칙이다.
import type { RefObject } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

const MARGIN = 12

/** 틀의 제 크기(px)를 재어 걸 zoom을 돌려준다. 크기가 그대로면 1이다 */
export function useScreenFit(frame: RefObject<HTMLElement | null>): number {
  const [zoom, set] = useState(1)
  useLayoutEffect(() => {
    const measure = () => {
      const target = frame.current
      if (!target) return
      let scale = 1
      for (let each = target.parentElement; each; each = each.parentElement) {
        scale *= Number.parseFloat(getComputedStyle(each).zoom) || 1
      }
      const wide = (window.innerWidth - 2 * MARGIN) / (target.offsetWidth * scale)
      const high = (window.innerHeight - 2 * MARGIN) / (target.offsetHeight * scale)
      set(Math.min(1, wide, high))
    }
    measure()
    window.addEventListener('resize', measure)
    // 화면을 연 채 배율을 바꾸면 뿌리의 변수가 바뀐다
    const watch = new MutationObserver(measure)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    return () => {
      window.removeEventListener('resize', measure)
      watch.disconnect()
    }
  }, [frame])
  return zoom
}

/** 이보다 작게 줄이면 읽기 어렵다. 그래도 넘치면 굴려서 본다 */
const SMALLEST = 0.6

/** 창을 채우는 `.screen`의 내용이 넘치면 `--fit`을 걸어 한눈에 들게 줄인다 */
export function useContentFit(): RefObject<HTMLElement | null> {
  const screen = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const target = screen.current
      if (!target) return
      let fit = 1
      target.style.setProperty('--fit', '1')
      // 줄이면 글이 덜 접혀 높이가 또 달라진다. 몇 번이면 맞는다
      for (let i = 0; i < 4 && target.scrollHeight > target.clientHeight; i++) {
        fit = Math.max(fit * (target.clientHeight / target.scrollHeight) * 0.995, SMALLEST)
        target.style.setProperty('--fit', String(fit))
      }
    }
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })
  return screen
}
