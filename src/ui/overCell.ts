// 계기는 포인터를 받지 않는다(조준을 막지 않는다). 그래서 포인터의 자리만 보고 어느 칸 위인지 정한다.
import type { RefObject } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'

/** 포인터가 올라간 칸의 차례. 없으면 -1이다. `cell`은 `row` 안에서 칸을 찾는 선택자다 */
export function useOverCell(cell: string): [RefObject<HTMLDivElement | null>, number] {
  const row = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(-1)
  useEffect(() => {
    const look = ({ clientX, clientY }: PointerEvent) => {
      const cells = [...(row.current?.querySelectorAll(cell) ?? [])]
      setOver(
        cells.findIndex((each) => {
          const { left, right, top, bottom } = each.getBoundingClientRect()
          return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
        }),
      )
    }
    window.addEventListener('pointermove', look, { passive: true })
    return () => window.removeEventListener('pointermove', look)
  }, [cell])
  return [row, over]
}
