// 적의 겉에 함께 쓰는 재질. 적은 모두 층층이 흘러내려 굳은 검은 주물이다(04의 11.4절)
import type { Finish } from './partBuilder.ts'

type Rgb = readonly [r: number, g: number, b: number]
interface Colors {
  shell: Rgb
  iron: Rgb
}

export const times = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k]

/** 색을 인스턴스에서 받는 면. 적의 다리는 매질 몸색, 팔은 쇠허물색이 된다 */
export const TINTED: Finish = { color: null, rough: 0.6, smooth: 0.8 }
/** 맨 위에 굳은 주물 껍데기. 닳은 살이 드러나 빛을 되비치고 군데군데 녹이 앉았다 */
export const crust = ({ shell: color }: Colors): Finish => ({
  color,
  rough: 0.5,
  edge: 1.2,
  smooth: 0.8,
  rust: {
    color: [color[0] * 0.34, color[1] * 0.25, color[2] * 0.19],
    share: 0,
    clean: [0.8, 1.2],
  },
})
/** 색만 인스턴스에서 받는 껍데기. 지역마다 다른 색이 된다(actors/regionLooks.ts) */
export const tintedCrust = (colors: Colors): Finish => ({ ...crust(colors), color: null })
/** 층 밑에 남은 속살. 불에 그을려 검다 */
export const scorched = ({ shell: color }: Colors): Finish => ({
  color: times(color, 0.12),
  rough: 0.58,
  smooth: 0.8,
})
/** 톱으로 끊거나 부러진 자리. 가장 매끈하고 밝다 */
export const cut = ({ shell: color }: Colors): Finish => ({ color: times(color, 0.8), rough: 0.5 })
/** 다치면 열려 붉게 비치는 틈 */
export const crackOf = ({ iron: color }: Colors): Finish => ({ color, rough: 0.8, glow: 1 })
/** 균열의 폭(m). 04의 10.5절 */
export const CRACK_WIDTH = 0.11
/** 외피판. 겉에 재와 녹이 굳어 몸보다 밝고 빛을 고르게 받는다. 몇 장이 남았는지 멀리서도 보인다 */
export const plateFace = ({ shell }: Colors): Finish => ({
  color: times(shell, 0.36),
  rough: 0.82,
  smooth: 0.3,
})
/** 외피판의 옆과 뒤 */
export const plateRim = ({ shell }: Colors): Finish => ({ color: times(shell, 0.16), rough: 0.6 })
