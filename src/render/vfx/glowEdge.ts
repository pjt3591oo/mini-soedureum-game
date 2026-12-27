// 입힌 벼림빛이 물들이는 휘두름 자국의 색(04의 8.6절). 세 재질이 유니폼 하나를 나눠 쓴다. 드로우콜은 늘지 않는다.
import { Uniform } from 'three'
import type { GlowId } from '../../shared/goals.ts'
import { EMISSIVE, GLOWS } from '../materials/palette.ts'
import type { Rgb } from '../post/toneMap.ts'

/** 셰이더의 `uEdge`. 흑열, 적열, 황열에서의 빛과, 식은 날의 옅은 빛 */
const COLORS = 4
/** 식은 자국에 빛깔이 스미는 정도. 식은 쇠까지 칠한 것처럼 보이지 않게 한다 */
const PALE_TINT = 0.55
const lumaOf = ([r, g, b]: Readonly<Rgb>) => 0.2126 * r + 0.7152 * g + 0.0722 * b

export type HeatColor = (
  heat: number,
  out: { set(...rgb: number[]): void },
  glow: GlowId | null,
) => void

export interface GlowEdge {
  readonly uniform: Uniform<Float32Array>
  /** 빛이 바뀐 때만 다시 셈한다 */
  wear(glow: GlowId | null, heatColor: HeatColor): void
}

export function createGlowEdge(): GlowEdge {
  const colors = new Float32Array(COLORS * 3)
  const { black, red, yellow, ash } = EMISSIVE
  const plain = () => {
    for (const [i, color] of [black, red, yellow, ash].entries()) colors.set(color, 3 * i)
  }
  plain()
  let worn: GlowId | null = null
  return {
    uniform: new Uniform(colors),
    wear(glow, heatColor) {
      if (glow === worn) return
      worn = glow
      plain()
      if (!glow) return
      // 열 단계의 가운데에서 제 색이 된다(actors.ts의 heatColor)
      for (const [i, heat] of [12, 37, 62].entries()) {
        heatColor(heat, { set: (r, g, b) => colors.set([r, g, b], 3 * i) }, glow)
      }
      const scale = lumaOf(ash) / lumaOf(GLOWS[glow])
      const tint = ash.map((c, i) => c + (GLOWS[glow][i] * scale - c) * PALE_TINT)
      colors.set(tint, 9)
    },
  }
}
