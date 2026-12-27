// 끌려 다니는 그림의 자리. 화면이 `zoom`으로 커져 있어도 포인터를 따라간다.
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'

export function CarriedAt({
  x,
  y,
  children,
}: {
  x: number
  y: number
  children: ComponentChildren
}) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const target = root.current
    const frame = target?.closest('.tidy')
    if (!target || !frame) return
    const box = frame.getBoundingClientRect()
    const scale = box.width / (frame as HTMLElement).offsetWidth || 1
    target.style.left = `${(x - box.left) / scale}px`
    target.style.top = `${(y - box.top) / scale}px`
  })
  return (
    <div class="carried" ref={root} aria-hidden="true">
      {children}
    </div>
  )
}
