// 단추 사이의 포커스 이동. 가로로 놓인 묶음은 `data-row`로 알아본다.

/** 가로 묶음 안에서는 좌우로 옮기고, 위아래는 묶음을 건넌다 */
const ACROSS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  KeyA: -1,
  ArrowRight: 1,
  KeyD: 1,
}
/** 다음에 포커스를 둘 단추. 묶음에 들어갈 때는 이미 고른 것부터다 */
export function moveFocus(
  all: readonly HTMLButtonElement[],
  at: number,
  code: string,
  step: number,
): HTMLButtonElement | undefined {
  if (at < 0) return all[0]
  const rowOf = (button: HTMLButtonElement) => button.closest('[data-row]')
  const row = rowOf(all[at])
  const count = all.length
  if (code === 'Tab') return all[(at + step + count) % count]
  const mates = row ? all.filter((each) => rowOf(each) === row) : []
  if (row && ACROSS[code]) {
    return mates[(mates.indexOf(all[at]) + step + mates.length) % mates.length]
  }
  let next = (at + step + count) % count
  while (row && rowOf(all[next]) === row) next = (next + step + count) % count
  const entered = rowOf(all[next])
  if (!entered) return all[next]
  const inside = all.filter((each) => rowOf(each) === entered)
  return inside.find((each) => each.getAttribute('aria-pressed') === 'true') ?? inside[0]
}
