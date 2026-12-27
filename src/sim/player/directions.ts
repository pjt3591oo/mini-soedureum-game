const D = Math.SQRT1_2

/** `MoveDir`마다 월드 방향 [x, z]. 화면 위가 북동이다(01의 4.2절) */
export const DIRECTIONS = [
  [0, 0],
  [D, -D],
  [1, 0],
  [D, D],
  [0, 1],
  [-D, D],
  [-1, 0],
  [-D, -D],
  [0, -1],
] as const
