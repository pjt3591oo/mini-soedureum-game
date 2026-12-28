// 칠한 아이콘의 붓. 256×256의 SVG 조각을 만든다. 형태를 겹쳐 칠하면 필터가 빛, 그늘, 질감, 테두리 빛을 입힌다.
// 빛은 어디서나 같다. 왼쪽 위의 찬 흰빛이 주광이고, 오른쪽 아래에서 화덕의 주황빛이 받친다.

export type Icon = () => string
export type Icons = Readonly<Record<string, Icon>>

interface Skin {
  /** 밝은 쪽에서 어두운 쪽으로 */
  tones: readonly [string, string, string]
  /** 번들거림 0~2와 그 날카로움 */
  shine: number
  sharp: number
  /** 질감의 잦기와 세기 */
  grain: string
  rough: number
}
const skin = (
  tones: Skin['tones'],
  shine: number,
  sharp: number,
  grain: string,
  rough: number,
): Skin => ({ tones, shine, sharp, grain, rough })

export const SKINS = {
  iron: skin(['#9aa3b0', '#4d545f', '#191c22'], 1, 22, '.05', 1.6),
  darkIron: skin(['#666d79', '#30353d', '#0f1115'], 0.8, 18, '.06', 2),
  steel: skin(['#eef4fa', '#8797a8', '#28313c'], 1.5, 34, '.02 .12', 0.9),
  blueSteel: skin(['#d5ecff', '#5f8db4', '#152a40'], 1.6, 34, '.02 .12', 0.9),
  copper: skin(['#ffc49a', '#b0603a', '#3a170c'], 1.3, 26, '.045', 1.3),
  brass: skin(['#ffe9a8', '#b98a35', '#3e270a'], 1.4, 28, '.045', 1.1),
  rust: skin(['#a5674a', '#5c3324', '#1d0f0b'], 0.4, 10, '.08', 3),
  leather: skin(['#b37a4e', '#64381f', '#1f0f08'], 0.45, 12, '.09', 1.8),
  darkLeather: skin(['#7d5b43', '#38261c', '#110b08'], 0.4, 12, '.09', 1.8),
  wood: skin(['#c08c55', '#6b4424', '#22120a'], 0.35, 12, '.012 .16', 2.2),
  cloth: skin(['#8d8983', '#4a4744', '#161516'], 0.12, 6, '.2', 1.8),
  linen: skin(['#e0cfab', '#93805f', '#352a1c'], 0.12, 6, '.2', 1.8),
  bone: skin(['#f7ecd0', '#b19d77', '#40321f'], 0.6, 16, '.05', 1.2),
  stone: skin(['#a19d97', '#57544f', '#1a1918'], 0.25, 8, '.07', 3.2),
  coal: skin(['#4a4441', '#1d1a19', '#070606'], 0.7, 16, '.08', 3.6),
  water: skin(['#d8fbff', '#3f97b5', '#0a2f45'], 1.8, 40, '.03', 0.6),
  glass: skin(['#eafcff', '#7fa9b0', '#1c3a42'], 2, 44, '.02', 0.3),
  salt: skin(['#ffffff', '#b8c9d6', '#44596b'], 1.5, 34, '.09', 2.6),
  blueLeather: skin(['#86a6c6', '#33496a', '#0c141f'], 0.55, 14, '.09', 1.7),
  hide: skin(['#e2b27a', '#94603a', '#2f190d'], 0.5, 12, '.09', 1.7),
  redLeather: skin(['#cf6a4e', '#74281a', '#220a07'], 0.5, 12, '.09', 1.8),
  ashCloth: skin(['#c9c2b8', '#77716a', '#25221f'], 0.12, 6, '.2', 1.9),
  gold: skin(['#fff4c4', '#dba23a', '#51300a'], 1.6, 30, '.045', 0.9),
  resin: skin(['#ffd067', '#b8560f', '#3a1003'], 1.9, 38, '.02', 0.4),
  slagGlass: skin(['#d6ffe2', '#3f8f76', '#0a2c2a'], 2, 42, '.02', 0.3),
  slime: skin(['#e2f2a0', '#7f9a3c', '#26330f'], 1.5, 30, '.03', 0.8),
  coldCloth: skin(['#dcefff', '#6f97bd', '#1d334d'], 0.3, 10, '.16', 1.5),
  // 사람의 초상(icons/npc.ts)
  flesh: skin(['#efbd94', '#ad7050', '#472419'], 0.22, 9, '.03', 0.5),
  paleFlesh: skin(['#f3d3bb', '#b08672', '#45302b'], 0.2, 9, '.03', 0.4),
  tanFlesh: skin(['#d79a68', '#8a5233', '#331a10'], 0.3, 10, '.035', 0.6),
  whiteHair: skin(['#fbf7ec', '#bdb5a6', '#524b41'], 0.2, 8, '.02 .1', 1.6),
  darkHair: skin(['#6a5748', '#2f2520', '#0d0a09'], 0.4, 12, '.02 .1', 1.6),
  ashHair: skin(['#cfd6de', '#7d8794', '#2b323c'], 0.35, 12, '.02 .1', 1.4),
  madder: skin(['#f08a5c', '#a83a24', '#3b0f0b'], 0.15, 7, '.18', 1.3),
  moss: skin(['#b4c088', '#5f7044', '#1d2616'], 0.12, 6, '.2', 1.6),
  dusk: skin(['#b59ac8', '#5f4a76', '#1d1528'], 0.14, 6, '.2', 1.6),
  // 직업 넷의 옷(icons/jobs.ts). 색은 body의 옷과 맞춘다
  paleLinen: skin(['#f3e6cf', '#ad9a80', '#3f3426'], 0.12, 6, '.03 .09', 0.8),
  brick: skin(['#cf7c66', '#8a4639', '#2b110d'], 0.16, 7, '.03 .09', 0.8),
  quilt: skin(['#a3b28f', '#5f6c53', '#1c2218'], 0.12, 6, '.03 .09', 0.9),
  indigo: skin(['#8b9bb8', '#465268', '#141923'], 0.16, 7, '.03 .09', 0.7),
  ochre: skin(['#edc588', '#ab8449', '#3c2910'], 0.14, 6, '.03 .09', 0.7),
  oilcloth: skin(['#8cc4c0', '#2f6468', '#0b2124'], 0.7, 18, '.06', 1.2),
} as const satisfies Record<string, Skin>
export type SkinId = keyof typeof SKINS

export const HEATS = {
  ember: ['#fff1c2', '#ff8a2a', '#b3260a'],
  white: ['#ffffff', '#ffe3a6', '#ff8f2e'],
  frost: ['#f4fdff', '#7fc8f2', '#1d5f9c'],
  spirit: ['#f3fff4', '#8fdcb8', '#1f7a63'],
  ash: ['#f0e9dc', '#9b938a', '#3b3735'],
  /** 뜨임색. 짚빛에서 보라로 물든 쇠 */
  violet: ['#fff0ff', '#b98ae0', '#4b2f86'],
  straw: ['#fffbe0', '#e8c25a', '#8a5a14'],
  red: ['#ffb27a', '#e8401c', '#6d0c06'],
  /** 생명. 열의 주황과 갈리게 차고 깊다 */
  blood: ['#d98a90', '#9c1a2c', '#2b060d'],
  // 벼림빛(icons/goals.ts)
  verdigris: ['#dcfff4', '#4fa58c', '#17564a'],
  moonSilver: ['#ffffff', '#c3ccd8', '#5b6677'],
  ink: ['#d3c2f2', '#5b4a78', '#1a1129'],
  moss: ['#eef8cc', '#7f9a4c', '#35491a'],
  bone: ['#fffdf4', '#d8cdb4', '#76684c'],
  dusk: ['#ffe6ec', '#a86f7e', '#552534'],
  strawfire: ['#fff8dc', '#d9b85a', '#7d5a18'],
  paleFrost: ['#f7fdff', '#8fbfd6', '#35677f'],
} as const
export type HeatId = keyof typeof HEATS

const DEPTHS = [2, 5, 9] as const
const filterOf = (id: string, { shine, sharp, grain, rough }: Skin, depth: number, at: number) => `
<filter id="${id}-${at}" filterUnits="userSpaceOnUse" x="-20" y="-20" width="296" height="296" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="4" seed="7" result="noise"/>
  <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 .5 0 0 -.2" result="grainA"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${depth}" result="round"/>
  <feComposite in="round" in2="grainA" operator="arithmetic" k1="${rough * 0.09}" k2="1" k3="0" k4="0" result="height"/>
  <feDiffuseLighting in="height" surfaceScale="${depth * 1.9}" diffuseConstant="1" lighting-color="#fff6e8" result="lit"><feDistantLight azimuth="232" elevation="46"/></feDiffuseLighting>
  <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="1.12" k2=".05" k3="0" k4="0" result="shaded"/>
  <feSpecularLighting in="height" surfaceScale="${depth * 1.7}" specularConstant="${shine}" specularExponent="${sharp}" lighting-color="#f3f7ff" result="spark"><feDistantLight azimuth="228" elevation="50"/></feSpecularLighting>
  <feSpecularLighting in="height" surfaceScale="${depth * 1.9}" specularConstant="${0.55 + shine * 0.35}" specularExponent="9" lighting-color="#ff7a26" result="forge"><feDistantLight azimuth="42" elevation="14"/></feSpecularLighting>
  <feComposite in="shaded" in2="spark" operator="arithmetic" k1="0" k2="1" k3=".62" k4="0" result="s1"/>
  <feComposite in="s1" in2="forge" operator="arithmetic" k1="0" k2="1" k3=".6" k4="0" result="s2"/>
  <feComposite in="s2" in2="SourceAlpha" operator="in" result="body"/>
  <feMorphology in="SourceAlpha" operator="dilate" radius="1.6" result="fat"/>
  <feFlood flood-color="#07080b" flood-opacity=".92"/><feComposite in2="fat" operator="in" result="line"/>
  <feMerge><feMergeNode in="line"/><feMergeNode in="body"/></feMerge>
</filter>`

/** 모든 그림에 들어가는 정의 */
export const DEFS = `<defs>${Object.entries(SKINS)
  .map(
    ([id, each]) =>
      `<linearGradient id="${id}" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${each.tones[0]}"/><stop offset=".5" stop-color="${each.tones[1]}"/><stop offset="1" stop-color="${each.tones[2]}"/></linearGradient><linearGradient id="${id}-line" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="216" y2="236"><stop offset="0" stop-color="${each.tones[0]}"/><stop offset=".5" stop-color="${each.tones[1]}"/><stop offset="1" stop-color="${each.tones[2]}"/></linearGradient>${DEPTHS.map((depth, at) => filterOf(id, each, depth, at)).join('')}`,
  )
  .join('')}${Object.entries(HEATS)
  .map(
    ([id, [a, b, c]]) =>
      `<radialGradient id="${id}"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>
<radialGradient id="${id}-halo"><stop offset="0" stop-color="${b}" stop-opacity=".95"/><stop offset=".35" stop-color="${b}" stop-opacity=".42"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
<filter id="${id}-glow" filterUnits="userSpaceOnUse" x="-40" y="-40" width="336" height="336" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3" result="near"/><feGaussianBlur in="SourceGraphic" stdDeviation="11" result="far"/><feFlood flood-color="${b}"/><feComposite in2="far" operator="in" result="tint"/><feMerge><feMergeNode in="tint"/><feMergeNode in="tint"/><feMergeNode in="near"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
  )
  .join('')}
<filter id="flame" filterUnits="userSpaceOnUse" x="-40" y="-40" width="336" height="336"><feTurbulence type="fractalNoise" baseFrequency=".022 .035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="20" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.1"/></filter>
<filter id="smoke" filterUnits="userSpaceOnUse" x="-40" y="-40" width="336" height="336"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="9"/><feDisplacementMap in="SourceGraphic" scale="46" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="5"/></filter>
<filter id="paint" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".03 .07" numOctaves="4" seed="3"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.1 .6 0 0 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="drop" filterUnits="userSpaceOnUse" x="-40" y="-40" width="336" height="336"><feDropShadow dx="5" dy="9" stdDeviation="6" flood-color="#000" flood-opacity=".7"/></filter>
<radialGradient id="shade" cx=".5" cy=".45" r=".72"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".82"/></radialGradient>
</defs>`

type Point = readonly [number, number]
/** 옮기고 돌리고 키운다. 겹쳐 불러도 된다. 낱낱의 획에 새겨, 돌려도 빛의 방향은 그대로다 */
export function move(body: string, { x = 0, y = 0, turn = 0, scale = 1, flip = false } = {}) {
  const how = `translate(${x} ${y}) translate(128 128) rotate(${turn}) scale(${flip ? -scale : scale} ${scale}) translate(-128 -128)`
  return body.replace(/<(path|circle|ellipse|rect)\b[^>]*\/>/g, (each) =>
    each.includes(' transform="')
      ? each.replace(' transform="', ` transform="${how} `)
      : each.replace(/^<\w+/, (head) => `${head} transform="${how}"`),
  )
}

/** 한 덩어리를 칠한다. `depth`는 두께의 느낌 0 얇은 판, 1 보통, 2 두꺼운 덩어리 */
export const form = (path: string, id: SkinId, depth: 0 | 1 | 2 = 1, more = '') =>
  `<g filter="url(#${id}-${depth})"><path d="${path}" fill="url(#${id})" fill-rule="evenodd" ${more}/></g>`
/** 굵은 줄. 끈, 자루, 사슬 고리 */
export const cord = (path: string, width: number, id: SkinId, depth: 0 | 1 | 2 = 0) =>
  `<g filter="url(#${id}-${depth})"><path d="${path}" fill="none" stroke="url(#${id}-line)" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/></g>`
/** 이미 칠한 덩어리 안의 어두운 새김. 문양, 이음매, 구멍 */
export const carve = (path: string, width = 4) =>
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${path}" stroke="#ffe6c4" stroke-opacity=".4" stroke-width="${width}" transform="translate(1.6 1.8)"/><path d="${path}" stroke="#08080a" stroke-opacity=".86" stroke-width="${width}"/></g>`
/** 빛나는 덩어리와 빛나는 줄 */
export const burn = (path: string, id: HeatId) =>
  `<g filter="url(#${id}-glow)"><path d="${path}" fill="url(#${id})"/></g>`
export const beam = (path: string, width: number, id: HeatId) =>
  `<g filter="url(#${id}-glow)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${path}" stroke="${HEATS[id][1]}" stroke-width="${width}"/><path d="${path}" stroke="${HEATS[id][0]}" stroke-width="${width * 0.42}"/></g>`
/** 번진 빛 */
export const halo = ([x, y]: Point, radius: number, id: HeatId, power = 1) =>
  `<circle cx="${x}" cy="${y}" r="${radius}" fill="url(#${id}-halo)" opacity="${power}"/>`
/** 일렁이는 불길. 겹칠수록 안쪽이 밝다 */
export const flame = (path: string, id: HeatId, power = 1) =>
  `<g filter="url(#flame)" opacity="${power}"><path d="${path}" fill="url(#${id}-halo)"/><path d="${path}" fill="url(#${id})"/></g>`
export const smoke = (path: string, color = '#8b8f98', power = 0.6) =>
  `<g filter="url(#smoke)" opacity="${power}"><path d="${path}" fill="${color}"/></g>`
/** 흩어지는 불티. 자리는 `seed`로 정해져 늘 같다 */
export function sparks([x, y]: Point, reach: number, count: number, id: HeatId, seed = 1): string {
  let out = ''
  for (let i = 0; i < count; i++) {
    const roll = (n: number) => {
      const v = Math.sin((i + 1) * 12.9898 * n + seed * 78.233) * 43758.5453
      return v - Math.floor(v)
    }
    const angle = roll(1) * Math.PI * 2
    const far = reach * (0.35 + 0.65 * roll(2))
    const long = 3 + 9 * roll(3)
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    out += `M${x + cos * far} ${y + sin * far}l${cos * long} ${sin * long}`
  }
  return beam(out, 3, id)
}
/** 물건의 그림. 바탕은 투명하고 그늘만 진다 */
export const thing = (body: string) => `<g filter="url(#drop)">${body}</g>`
/** 스킬처럼 칸을 가득 채우는 그림. 어두운 붓질의 바탕 위에 장면을 놓고 가장자리를 눌러 둔다 */
export const scene = (deep: string, bright: string, body: string, [x, y]: Point = [128, 120]) =>
  `<defs><radialGradient id="back" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="170"><stop offset="0" stop-color="${bright}"/><stop offset=".55" stop-color="${deep}"/><stop offset="1" stop-color="#06070a"/></radialGradient></defs><rect width="256" height="256" fill="url(#back)"/><rect width="256" height="256" filter="url(#paint)" opacity=".55"/>${body}<rect width="256" height="256" fill="url(#shade)"/>`
export const svgOf = (icon: Icon, size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${size}" height="${size}">${DEFS}${icon()}</svg>`
