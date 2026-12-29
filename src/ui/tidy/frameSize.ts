// 정비 화면이 창을 통째로 채우는 셈(04의 14.4절). 1280×720을 기준으로 키우고, 남는 쪽은 틀을 넓혀 채운다.
import { createContext } from 'preact'
import { useContext, useLayoutEffect, useState } from 'preact/hooks'

export interface FrameSize {
  /** 틀 안의 좌표로 잰 창의 크기(CSS px) */
  width: number
  height: number
}
/** 이만한 창에서 글이 제 크기다 */
export const BASE: FrameSize = { width: 1280, height: 720 }
/** 위의 탭 줄과 아래의 발 줄. whole.css의 줄 높이와 같다 */
const EDGES = 58 + 42
/** 지도 옆 패널의 너비. whole.css의 `--map-side`와 같다 */
const MAP_SIDE = 320

export const Frame = createContext<FrameSize>(BASE)

/**
 * 창에 맞춘 배율과, 그 배율로 본 창의 크기. 설정의 배율은 줄일 때만 듣는다. 키우면 창을 넘는다
 */
export function frameFor(wide: number, high: number, uiScale: number): FrameSize & { all: number } {
  const all = Math.min(wide / BASE.width, high / BASE.height) * Math.min(uiScale, 1)
  return { all, width: wide / all, height: high / all }
}

/** 지도 탭에서 지도가 차지하는 크기 */
export function useSheetSize(): FrameSize {
  const { width, height } = useContext(Frame)
  return { width: Math.round(width - MAP_SIDE), height: Math.round(height - EDGES) }
}

/** `zoom`은 `.screen`에 이미 걸린 배율을 뺀 나머지다 */
export function useWhole(): FrameSize & { zoom: number } {
  const [now, set] = useState({ ...BASE, zoom: 1 })
  useLayoutEffect(() => {
    const measure = () => {
      const screen = document.querySelector('.tidy-screen')
      if (!screen) return
      const root = getComputedStyle(document.documentElement)
      const uiScale = Number.parseFloat(root.getPropertyValue('--ui-scale')) || 1
      const { all, width, height } = frameFor(window.innerWidth, window.innerHeight, uiScale)
      set({ width, height, zoom: all / zoomOf(screen) })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  return now
}

/** 이 요소에 걸린 zoom을 모두 곱한 것 */
export function zoomOf(element: Element): number {
  let all = 1
  for (let each: Element | null = element; each; each = each.parentElement) {
    all *= Number.parseFloat(getComputedStyle(each).zoom) || 1
  }
  return all
}
