// Worker에 맡길 일의 줄. 조금씩만 보내 두어, 급한 것이 새로 생기면 앞세울 수 있다.

/** 맡겨 두고 답을 기다리는 일의 상한. 화면이 바빠 답을 늦게 읽어도 Worker가 쉬지 않을 만큼이다 */
const MOST_PENDING = 12

export interface Orders<T> {
  /** 기다리던 줄을 이것으로 바꾼다. 이미 맡긴 이름은 다시 맡기지 않는다 */
  want(items: readonly T[]): void
  /** 답이 하나 왔다 */
  answered(): void
}

export function createOrders<T>(nameOf: (item: T) => string, send: (item: T) => void): Orders<T> {
  const sent = new Set<string>()
  let line: T[] = []
  let pending = 0
  const feed = () => {
    while (pending < MOST_PENDING) {
      const next = line.shift()
      if (next === undefined) return
      sent.add(nameOf(next))
      pending += 1
      send(next)
    }
  }
  return {
    want(items) {
      line = items.filter((item) => !sent.has(nameOf(item)))
      feed()
    },
    answered() {
      pending -= 1
      feed()
    },
  }
}
