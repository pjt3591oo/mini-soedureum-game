// 탭을 오가도 화면이 닫힐 때까지 남는 값. 탭마다 마지막에 고른 것을 기억한다.
import { createContext } from 'preact'
import { useContext, useState } from 'preact/hooks'

export const Kept = createContext<Map<string, unknown>>(new Map())

export function useKept<T>(key: string, initial: T): [T, (next: T) => void] {
  const kept = useContext(Kept)
  const [value, set] = useState(() => (kept.has(key) ? (kept.get(key) as T) : initial))
  return [
    value,
    (next) => {
      kept.set(key, next)
      set(() => next)
    },
  ]
}
