// 등급의 색. 가방의 등급 표식(ui/tidy/tierMark.css)과 같은 hex다. 바닥의 빛기둥과 몸에 낀 장비가 함께 쓴다.
import type { Tier } from '../../shared/ids.ts'
import { hexToLinear, type Rgb } from '../post/toneMap.ts'

export const TIER_COLORS: Readonly<Record<Tier, Rgb>> = {
  blackIron: hexToLinear('#8e949e'),
  redCopper: hexToLinear('#c08a6a'),
  brass: hexToLinear('#cdb06a'),
  silver: hexToLinear('#cdb06a'),
  quenchSteel: hexToLinear('#8fb0c4'),
  named: hexToLinear('#c9a0b8'),
}
/** 벌의 색. 담금강이지만 이 색이 앞선다. 예고의 청록과 황동 사이를 비켜 이끼빛이다 */
export const SET_COLOR: Rgb = hexToLinear('#a3bf72')
