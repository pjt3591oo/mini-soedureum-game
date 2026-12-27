// 판의 바닥. 이어 붙여 깐다.
import type { Icons } from '../paint.ts'

const iron = (tone: string, light: string, seed: number, freq: string) =>
  `<defs><filter id="cast" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 .4 0 0 -.1" result="a"/><feDiffuseLighting in="a" surfaceScale="3.2" diffuseConstant="1.25" lighting-color="${light}" result="l"><feDistantLight azimuth="232" elevation="58"/></feDiffuseLighting><feFlood flood-color="${tone}"/><feComposite in2="l" operator="arithmetic" k1="1" k2="0" k3=".02" k4="0"/></filter></defs><rect width="256" height="256" filter="url(#cast)"/>`

export const icons: Icons = {
  'ground.iron': () => iron('#23272e', '#ffffff', 5, '.0234375 .0234375'),
  'ground.leather': () => iron('#2a1d15', '#fff0df', 11, '.0625 .0625'),
}
