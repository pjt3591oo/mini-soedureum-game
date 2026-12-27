// 단추의 click이 아닌 일(끌어 놓기, 길게 누르기, 두 번 누르기)의 소리를 app에 알린다. app/soundStage.ts가 듣는다.
export const TAP_EVENT = 'soedureum:tap'
export type TapSound = 'wear' | 'engrave'

export const tapSound = (kind: TapSound): void => {
  window.dispatchEvent(new CustomEvent(TAP_EVENT, { detail: kind }))
}
