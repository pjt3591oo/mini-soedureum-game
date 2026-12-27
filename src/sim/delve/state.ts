import { DELVE_HARD } from '../../data/delve.ts'
import type { DelveEnd, DelveGateId, DelvePick } from '../../shared/delve.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { EndlessState } from '../endless/state.ts'

export interface DelveChestState {
  x: number
  z: number
  open: boolean
  extra: boolean
}

/** 굴 한 판. 방의 배치는 `seed`와 `end`에서 다시 나오므로 여기 없다(delve/world.ts) */
export interface DelveState {
  gate: DelveGateId
  seed: number
  /** 0은 이야기, 1부터 되울림의 단계 */
  depth: number
  level: number
  pick: DelvePick
  end: DelveEnd
  room: number
  rooms: ('shut' | 'open' | 'fight' | 'done')[]
  /** 문의 차례는 `map.doors`다 */
  doors: boolean[]
  /** 싸우는(또는 다음) 방에서 이미 나온 물결의 수와, 물결을 모두 더한 그 방의 수 */
  wave: number
  total: number
  ticks: number
  parTicks: number
  won: boolean
  chests: DelveChestState[]
  /** 쇳물 줄이 다음에 흐르기까지 */
  lineIn: number
  /** 못물병이 차지 않는 조건에서 지난 틱의 칸 */
  flask: number
  /** 들어설 때의 셈. 결과는 그 차이다 */
  from: { kills: number; items: number; scrap: number }
  /** 굴에서 얻은 이름쇠 */
  named: UniqueId[]
  /** 바닥 없는 거푸집의 층이다 */
  endless?: EndlessState
}

/** 아직 방을 세지 않은 판. 깊이와 레벨과 들어설 때의 셈은 부르는 쪽이 정한다 */
export const newDelve = (gate: DelveGateId, seed: number, end: DelveEnd, pick: DelvePick) => ({
  ...{ gate, seed, pick, end, room: 0, rooms: [], doors: [], wave: 0, total: 0, ticks: 0 },
  ...{ parTicks: 0, won: false, chests: [], lineIn: DELVE_HARD.meltLines.every },
})

/** 들어간 횟수와 깬 횟수. 카드의 시드이고 저장한다 */
export interface DelveLog {
  /** 굴 안에서 저장한 것을 열었다. 입구를 떠날 때까지 남아, 다시 닫아도 여기서 연다 */
  at?: DelveGateId
  entered: number
  won: number
}
