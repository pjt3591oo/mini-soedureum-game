// 계기에만 쓰는 그림. 막대의 결이다.
import type { Icons } from '../paint.ts'

/** 이어 붙일 수 있는 얼룩. 비치는 바탕에 어두운 데만 남는다 */
const blotch = (freq: string, seed: number, color: string, gain: number, cut: number) =>
  `<defs><filter id="blotch" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${gain} ${gain * 0.6} 0 0 ${cut}" result="a"/><feFlood flood-color="${color}"/><feComposite in2="a" operator="in"/></filter></defs><rect width="256" height="256" filter="url(#blotch)"/>`

export const icons: Icons = {
  /** 달군 쇳물 위에 뜬 식은 딱지 */
  'hud.crust': () => blotch('.0234375 .0390625', 6, '#6a1602', 2.4, -1.75),
  /** 닳은 쇠와 뿔의 잔결 */
  'hud.wear': () => blotch('.0078125 .0625', 14, '#4a3115', 1.1, -0.72),
}
