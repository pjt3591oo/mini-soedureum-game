// 몰아치기와 생명 방울을 화면에 주는 모양.
export interface SpreeView {
  /** 이어진 처치 수. 0이면 끊겼다 */
  count: number
  /** `SPREE.steps`의 번호 0~4 */
  step: number
  /** 끊길 때까지 남은 틱 */
  left: number
  /** 이 회차의 가장 긴 기록 */
  best: number
}
export interface OrbData {
  alive: boolean
  gen: number
  x: number
  y: number
  z: number
  px: number
  py: number
  pz: number
}
export type SpreeEventBody =
  /** 단이 올랐다 */
  | { type: 'spreeRaised'; step: number; count: number; x: number; z: number }
  /** 25마다 터지는 쇳울림 */
  | { type: 'spreeBurst'; count: number; radius: number; x: number; z: number }
  /** 10 이상에서 끊겼다 */
  | { type: 'spreeEnded'; count: number; x: number; z: number }
  | { type: 'orbTaken'; heal: number; x: number; z: number }
