// 문양의 석판과 종메. 창과 칸과 단추의 테는 tools/art/kit.ts가 굽는다.
import { beam, carve, cord, form, type Icons } from '../paint.ts'

const box = (at: number, cut: number) => {
  const far = 256 - at
  return `M${at + cut} ${at}H${far - cut}L${far} ${at + cut}V${far - cut}L${far - cut} ${far}H${at + cut}L${at} ${far - cut}V${at + cut}Z`
}
const band = (out: number, wide: number, cut = 0) =>
  box(out, cut) + box(out + wide, Math.max(cut - wide * 0.4, 0))
const dot = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
const tile = (tone: string, light: string, seed: number, freq: string, high: number) =>
  `<defs><filter id="cut" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 .5 0 0 -.1" result="a"/><feDiffuseLighting in="a" surfaceScale="${high}" diffuseConstant="1.25" lighting-color="${light}" result="l"><feDistantLight azimuth="232" elevation="56"/></feDiffuseLighting><feFlood flood-color="${tone}"/><feComposite in2="l" operator="arithmetic" k1="1" k2="0" k3=".02" k4="0"/></filter></defs><rect width="256" height="256" filter="url(#cut)"/>`

/** 모가 깨진 석판의 테 */
const SLAB =
  'M14 6L58 9L70 4L196 6L240 5L251 18L248 60L252 190L249 240L238 251L180 248L170 252L60 249L16 252L5 238L8 180L4 170L7 60L4 18ZM22 22V234H234V22Z'

export const icons: Icons = {
  // ── 문양을 새기는 석판. 깨진 모가 있다 ──
  'menu.slab': () =>
    `${form(SLAB, 'stone', 1)}<path d="${band(22, 14, 0)}" fill="#000" fill-opacity=".45" fill-rule="evenodd"/>`,
  'menu.slabHot': () => form(SLAB, 'stone', 1) + beam(box(25, 2), 5, 'ember'),
  'menu.stone': () => tile('#35332f', '#fff6e8', 8, '.03125 .0390625', 5),
  // ── 종메. 머리와 자루를 같은 크기로 겹쳐 놓는다. 자루의 높이는 둘 다 y 88이다 ──
  'menu.hammerHead': () =>
    // 머리 위로 솟은 자루 끝의 쐐기
    form('M10 44L30 22L148 18L170 40V136L150 158L32 156L12 134Z', 'iron', 2) +
    // 때리는 낯. 닳아 번들거린다
    form('M4 50L22 34L28 40V140L22 146L4 130Z', 'steel', 1) +
    form('M34 18H58L60 160H36Z', 'copper', 1) +
    form('M126 14H152L154 162H128Z', 'copper', 1) +
    [32, 62, 114, 146].map((y) => form(dot(47, y, 5) + dot(140, y, 5), 'brass', 0)).join('') +
    // 종 무늬의 새김과 식지 않은 금
    carve('M76 62C80 50 108 50 112 62L116 104H72ZM68 112H120M94 112V122', 5) +
    beam('M80 70L92 82L87 94L102 106', 2.4, 'ember') +
    carve('M66 30L82 28M108 146L120 148M66 140L74 148', 3) +
    form('M152 64H178V112H152Z', 'darkIron', 1) +
    form(dot(165, 88, 6), 'brass', 0),
  'menu.hammerHaft': () =>
    form('M-10 76L216 74V102L-10 100Z', 'wood', 1) +
    carve('M10 84C60 80 90 90 150 83M30 94C70 90 120 96 190 91', 1.6) +
    // 손잡이의 가죽 감개
    form('M196 71L244 70V106L196 105Z', 'leather', 1) +
    carve('M204 71L212 105M216 71L224 105M228 71L236 105', 3) +
    form('M240 64L252 72V104L240 112L236 104V72Z', 'brass', 1) +
    // 고리를 꿴 쇠테 셋
    [72, 126, 180]
      .map(
        (x) =>
          form(`M${x - 11} 68H${x + 11}V108H${x - 11}Z`, 'iron', 1) +
          form(dot(x, 88, 4.5), 'brass', 0),
      )
      .join(''),
  /** 열린 고리. 방울을 단다 */
  'menu.hook': () =>
    cord('M128 40V84', 26, 'iron', 1) +
    cord(
      'M128 84C176 84 190 122 184 152C176 196 84 202 72 152C64 122 82 84 128 84',
      26,
      'brass',
      1,
    ),
  /** 아직 없는 고리. 못 끝으로 막혀 있다 */
  'menu.hookShut': () =>
    form('M96 34H160V78L148 92H108L96 78Z', 'rust', 1) +
    cord('M128 92V116', 20, 'rust', 1) +
    carve('M110 52L146 74M146 52L110 74', 7),
}
